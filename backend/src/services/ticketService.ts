import { Ticket } from '../models/Ticket';
import { TicketColumn } from '../models/TicketColumn';
import { Project } from '../models/Project';
import { Board } from '../models/Board';
import { User } from '../models/User';
import { ActivityLog } from '../models/ActivityLog';
import { Notification } from '../models/Notification';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS, TICKET_TRANSITIONS } from '../constants';
import { checkTicketEditAccess } from '../utils/permissions';
import { io } from '../socket';

// --- Internal Helpers ---

const logActivity = (orgId: string, projectId: string, ticketId: string, userId: string, action: string, type: string, meta: any) => {
  ActivityLog.create({ 
    organizationId: orgId, 
    projectId, 
    ticketId, 
    userId, 
    action, 
    entityType: type as any, 
    metadata: meta 
  }).catch(console.error);
};

const notifyUser = (recipientId: string, orgId: string, type: any, message: string, ticketId: string, title: string) => {
  Notification.create({ 
    recipientId, 
    organizationId: orgId, 
    type, 
    message, 
    ticketId, 
    title,
    isRead: false 
  }).then(notif => {
     io.to(orgId).emit('notification', notif);
  }).catch(console.error);
};

const emitTicketLifecycleEvent = (orgId: string, payload: Record<string, unknown>) => {
  if (!io) return;
  io.to(orgId).emit('ticket:lifecycle', payload);
  io.to(orgId).emit('project:board-updated', payload);
};

const normalizeWorkflowName = (value?: string | null) =>
  (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

const findMatchingColumnForStatus = async (params: {
  projectId: string;
  boardId: string;
  organizationId: string;
  status?: string | null;
}) => {
  if (!params.status) return null;
  const normalizedStatus = normalizeWorkflowName(params.status);
  const columns = await TicketColumn.find({
    projectId: params.projectId,
    boardId: params.boardId,
    organizationId: params.organizationId,
  }).sort({ order: 1 }).lean();

  return (
    columns.find((column) => normalizeWorkflowName(column.name) === normalizedStatus) ||
    columns.find((column) => normalizeWorkflowName(column.name).includes(normalizedStatus)) ||
    columns.find((column) => normalizedStatus.includes(normalizeWorkflowName(column.name))) ||
    null
  );
};

/**
 * AI-Driven Priority Suggestion Engine
 */
const suggestPriority = (title: string, description: string = '', dueDate?: string): string => {
  const content = (title + ' ' + description).toLowerCase();
  
  if (/urgent|critical|broken|blocker|outage|crash|security|exploit/i.test(content)) return 'CRITICAL';
  if (/bug|fix|error|performance|regression|missing|leak/i.test(content)) return 'HIGH';

  if (dueDate) {
    const hoursRemaining = (new Date(dueDate).getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursRemaining < 24 && hoursRemaining > 0) return 'CRITICAL';
    if (hoursRemaining < 72 && hoursRemaining > 0) return 'HIGH';
  }

  return 'MEDIUM';
};

// --- Services ---

export const getTicketByIdService = async (ticketId: string, orgId: string) => {
  const ticket = await Ticket.findOne({ _id: ticketId, organizationId: orgId, isDeleted: false })
    .populate('assignedUsers', 'firstName lastName email')
    .populate('columnId', 'name order')
    .lean();

  if (!ticket) throw new CustomError('Ticket not found in your organization', HTTP_STATUS.NOT_FOUND);
  return ticket;
};

export const createTicketService = async (data: any, userId: string, orgId: string) => {
  const project = await Project.findById(data.projectId);
  if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);
  const board = await Board.findOne({ _id: data.boardId, projectId: data.projectId, organizationId: orgId });
  if (!board) throw new CustomError('Board not found', HTTP_STATUS.NOT_FOUND);
  
  if (project.organizationId !== orgId) {
    throw new CustomError('Project does not belong to this organization', HTTP_STATUS.FORBIDDEN);
  }

  // Auto-assign column if not provided
  let columnId = data.columnId;
  if (!columnId) {
    // If status is provided, try to find matching column
    if (data.status) {
      const matchingCol = await findMatchingColumnForStatus({
        projectId: data.projectId,
        boardId: data.boardId,
        organizationId: orgId,
        status: data.status
      });
      if (matchingCol) {
        columnId = matchingCol._id;
      }
    }

    if (!columnId) {
      // Find the first column (usually "To Do") for THIS PROJECT
      let defaultColumn = await TicketColumn.findOne({ 
        projectId: data.projectId,
        boardId: data.boardId,
        organizationId: orgId, 
        name: { $regex: /^to\s*do$/i }
      });
      
      if (!defaultColumn) {
        defaultColumn = await TicketColumn.findOne({ 
          projectId: data.projectId,
          boardId: data.boardId,
          organizationId: orgId 
        }).sort({ order: 1 });
      }
      
      if (!defaultColumn) {
        // Create default columns for the PROJECT if somehow missing
        defaultColumn = await TicketColumn.create({ 
          name: 'To Do', 
          projectId: data.projectId,
          boardId: data.boardId,
          organizationId: orgId, 
          order: 0 
        });
        await TicketColumn.create({ name: 'In Progress', projectId: data.projectId, boardId: data.boardId, organizationId: orgId, order: 1 });
        await TicketColumn.create({ name: 'QA', projectId: data.projectId, boardId: data.boardId, organizationId: orgId, order: 2 });
        await TicketColumn.create({ name: 'Done', projectId: data.projectId, boardId: data.boardId, organizationId: orgId, order: 3 });
      }
      
      columnId = defaultColumn._id;
    }
  } else {
    const column = await TicketColumn.findOne({ _id: columnId, projectId: data.projectId, boardId: data.boardId });
    if (!column) throw new CustomError('Target column not found or does not belong to this project', HTTP_STATUS.NOT_FOUND);
  }

  if (!data.priority) {
    data.priority = suggestPriority(data.title, data.description, data.dueDate);
  }

  const newTicket = await Ticket.create({
    ...data,
    columnId,
    projectId: data.projectId,
    boardId: data.boardId,
    organizationId: orgId,
    createdBy: userId,
    assignmentHistory: (data.assignedUsers || []).map((uid: string) => ({
      userId: uid,
      assignedAt: new Date()
    }))
  });

  logActivity(orgId, data.projectId, newTicket._id, userId, 'TICKET_CREATED', 'TICKET', { title: newTicket.title });
  
  if (data.assignedUsers?.length > 0) {
    data.assignedUsers.forEach((uid: string) => {
      notifyUser(uid, orgId, 'ASSIGNMENT', `You were assigned to: ${newTicket.title}`, newTicket._id, 'New Assignment');
    });
  }

  return newTicket;
};

export const getTicketsService = async (filters: any) => {
  const query: any = { isDeleted: false };
  
  if (filters.organizationId) query.organizationId = filters.organizationId;
  if (filters.projectId) query.projectId = filters.projectId;
  if (filters.boardId) query.boardId = filters.boardId;
  if (filters.columnId) query.columnId = filters.columnId;
  if (filters.priority) query.priority = filters.priority;
  if (filters.assignedUsers) query.assignedUsers = { $in: [filters.assignedUsers] };

  if (filters.search) {
    query.$or = [
      { title: { $regex: filters.search, $options: 'i' } },
      { description: { $regex: filters.search, $options: 'i' } }
    ];
  }

  if (filters.fromDate || filters.toDate) {
    query.createdAt = {};
    if (filters.fromDate) query.createdAt.$gte = new Date(filters.fromDate);
    if (filters.toDate) {
      const end = new Date(filters.toDate);
      end.setHours(23, 59, 59, 999);
      query.createdAt.$lte = end;
    }
  }

  const tickets = await Ticket.find(query)
    .populate('assignedUsers', 'firstName lastName email')
    .sort({ createdAt: -1 })
    .lean();

  const formattedTickets = tickets.map(t => {
    const totalCount = t.checklist?.length || 0;
    const doneCount = t.checklist?.filter(c => c.isDone).length || 0;
    const progress = `${doneCount}/${totalCount}`;
    
    let isOverdue = false;
    let delay = null;
    
    if (t.expectedDate && new Date(t.expectedDate) < new Date() && t.status !== 'DONE') {
      isOverdue = true;
      const hours = Math.abs(new Date().getTime() - new Date(t.expectedDate).getTime()) / (1000 * 60 * 60);
      const days = Math.floor(hours / 24);
      delay = days === 0 ? "Due today" : `${days} days overdue`;
    }

    return { ...t, progress, isOverdue, delay };
  });

  // If projectId is provided, group by columns
  if (filters.projectId) {
    const columns = await TicketColumn.find({ 
      projectId: filters.projectId, 
      ...(filters.boardId ? { boardId: filters.boardId } : {}),
      organizationId: filters.organizationId 
    }).sort({ order: 1 }).lean();
    
    return {
      columns: columns.map(col => ({
        ...col,
        id: col._id,
        tickets: formattedTickets.filter(t => t.columnId === String(col._id))
      }))
    };
  }

  return formattedTickets;
};

export const getCalendarTicketsService = async (params: { fromDate: Date, toDate: Date, projectId?: string, boardId?: string, organizationId: string }) => {
  const query: any = {
    organizationId: params.organizationId,
    dueDate: { $gte: params.fromDate, $lte: params.toDate },
    isDeleted: false
  };
  if (params.projectId) query.projectId = params.projectId;
  if (params.boardId) query.boardId = params.boardId;

  return await Ticket.find(query)
    .select('title dueDate priority assignedUsers')
    .populate('assignedUsers', 'firstName lastName email')
    .lean();
};

export const assignUsersService = async (ticketId: string, userIds: string[], userId: string, orgId: string) => {
   const ticket = await Ticket.findOne({ _id: ticketId, organizationId: orgId });
   if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

   const uniqueUsers = [...new Set(userIds)];
   const users = await User.find({ _id: { $in: uniqueUsers }, 'memberships.organizationId': orgId });
   
   if (users.length !== uniqueUsers.length) {
     throw new CustomError('One or more users do not belong to this organization', HTTP_STATUS.BAD_REQUEST);
   }

   // Validate assignees belong to project
   const project = await Project.findById(ticket.projectId);
   if (!project) throw new CustomError('Project not found', HTTP_STATUS.NOT_FOUND);

   // Check if users are project members
   uniqueUsers.forEach(uid => {
      const isProjectMember = project.members.some(m => String(m.userId) === String(uid));
      const isCreator = String(project.createdBy) === String(uid);
      if (!isProjectMember && !isCreator) {
         throw new CustomError(`User ${uid} does not belong to this project`, HTTP_STATUS.BAD_REQUEST);
      }
   });

    const oldAssignees = new Set(ticket.assignedUsers);
    ticket.assignedUsers = uniqueUsers;

    // Track new assignments in history
    uniqueUsers.forEach(uid => {
      if (!oldAssignees.has(uid)) {
        if (!ticket.assignmentHistory) ticket.assignmentHistory = [];
        ticket.assignmentHistory.push({ userId: uid, assignedAt: new Date() });
      }
    });

    await ticket.save();

   const populatedTicket = await Ticket.findById(ticketId).populate('assignedUsers', 'firstName lastName email');
   const assignedNames = populatedTicket?.assignedUsers.map((u: any) => `${u.firstName} ${u.lastName}`).join(', ');

   uniqueUsers.filter(id => !oldAssignees.has(id)).forEach(id => {
      notifyUser(id, orgId, 'ASSIGNMENT', `You were assigned to: ${ticket.title}`, ticketId, 'New Assignment');
   });

   logActivity(orgId, ticket.projectId, ticketId, userId, 'USERS_ASSIGNED', 'TICKET', { assigned: assignedNames });
   return populatedTicket;
};

export const updateTicketService = async (ticketId: string, updateData: any, userId: string) => {
  const currentTicket = await Ticket.findById(ticketId);
  if (!currentTicket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  if (updateData.dueDate) {
    const newDate = new Date(updateData.dueDate);
    if (newDate < new Date(currentTicket.createdAt)) {
       throw new CustomError('Due date cannot be before ticket creation date', HTTP_STATUS.BAD_REQUEST);
    }
  }

  const user = await User.findById(userId);
  if (!checkTicketEditAccess(user!, currentTicket)) {
    throw new CustomError('Full-access permissions required to edit core ticket properties.', HTTP_STATUS.FORBIDDEN);
  }

  const nextBoardId = updateData.boardId || currentTicket.boardId;
  const nextProjectId = updateData.projectId || currentTicket.projectId;

  let nextColumn = null;
  if (updateData.status && nextBoardId) {
    nextColumn = await findMatchingColumnForStatus({
      projectId: nextProjectId,
      boardId: nextBoardId,
      organizationId: currentTicket.organizationId,
      status: updateData.status,
    });
    if (nextColumn) {
      updateData.columnId = nextColumn._id;
      updateData.boardId = nextColumn.boardId;
      updateData.status = nextColumn.name;
    }
  } else if (updateData.columnId) {
    nextColumn = await TicketColumn.findOne({
      _id: updateData.columnId,
      projectId: nextProjectId,
      organizationId: currentTicket.organizationId,
    }).lean();
    if (nextColumn) {
      updateData.boardId = nextColumn.boardId;
      updateData.status = nextColumn.name;
    }
  }

  const ticket = await Ticket.findByIdAndUpdate(ticketId, { $set: updateData }, { returnDocument: 'after' })
    .populate('assignedUsers', 'firstName lastName email');
  logActivity(currentTicket.organizationId, currentTicket.projectId, ticketId, userId, 'TICKET_UPDATED', 'TICKET', { fields: Object.keys(updateData) });
  emitTicketLifecycleEvent(currentTicket.organizationId, {
    type: 'TICKET_UPDATED',
    ticketId,
    projectId: currentTicket.projectId,
    boardId: ticket?.boardId,
    fromColumnId: currentTicket.columnId,
    toColumnId: ticket?.columnId,
    status: ticket?.status,
  });
  return ticket;
};

export const updateTicketStatusService = async (ticketId: string, columnId: string, userId: string) => {
  const currentTicket = await Ticket.findById(ticketId).populate('columnId');
  if (!currentTicket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const newCol = await TicketColumn.findById(columnId);
  if (!newCol) throw new CustomError('Destination column not found', HTTP_STATUS.NOT_FOUND);

  const oldCol = currentTicket.columnId as any;
  // Allow free drag-drop movement — no strict transition enforcement
  currentTicket.columnId = columnId;
  currentTicket.boardId = newCol.boardId;
  currentTicket.status = newCol.name;
  await currentTicket.save();

  if (/Validation|Done|Test/i.test(newCol.name)) {
     notifyUser(currentTicket.createdBy, currentTicket.organizationId, 'STATUS_CHANGE', `PROVISION_UPDATE: Ticket "${currentTicket.title}" reached ${newCol.name}. QA Protocol suggested.`, ticketId, 'Workflow Transition');
  }

  currentTicket.assignedUsers.forEach(uid => {
     notifyUser(uid, currentTicket.organizationId, 'STATUS_CHANGE', `NODE_SHIFT: "${currentTicket.title}" → ${newCol.name}`, ticketId, 'Telemetry Update');
  });

  logActivity(currentTicket.organizationId, currentTicket.projectId, ticketId, userId, 'STATUS_UPDATED', 'TICKET', { from: oldCol?.name, to: newCol.name });
  emitTicketLifecycleEvent(currentTicket.organizationId, {
    type: 'TICKET_MOVED',
    ticketId,
    projectId: currentTicket.projectId,
    boardId: currentTicket.boardId,
    fromColumnId: oldCol?._id || null,
    toColumnId: columnId,
    status: currentTicket.status,
  });
  return currentTicket;
};

export const addChecklistItemService = async (ticketId: string, title: string, userId: string) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const newItem = { title, isDone: false, order: ticket.checklist.length };
  ticket.checklist.push(newItem as any);
  await ticket.save();

  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_ITEM_ADDED', 'TICKET', { item: title });
  return ticket.checklist;
};

export const updateChecklistItemService = async (ticketId: string, itemId: string, update: any, userId: string) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const item = ticket.checklist.find(c => (c as any)._id === itemId || c._id === itemId);
  if (!item) throw new CustomError('Checklist item not found', HTTP_STATUS.NOT_FOUND);

  if (update.title !== undefined) item.title = update.title;
  if (update.isDone !== undefined) item.isDone = update.isDone;

  await ticket.save();
  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_ITEM_UPDATED', 'TICKET', { itemId, update });
  return ticket.checklist;
};

export const toggleChecklistItemService = async (ticketId: string, itemId: string, userId: string) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const item = ticket.checklist.find(c => (c as any)._id === itemId || c._id === itemId);
  if (!item) throw new CustomError('Checklist item not found', HTTP_STATUS.NOT_FOUND);

  item.isDone = !item.isDone;

  await ticket.save();
  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_ITEM_TOGGLED', 'TICKET', { itemId, isDone: item.isDone });
  return ticket.checklist;
};

export const deleteChecklistItemService = async (ticketId: string, itemId: string, userId: string) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  ticket.checklist = ticket.checklist.filter(c => (c as any)._id !== itemId && c._id !== itemId) as any;
  await ticket.save();

  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_ITEM_DELETED', 'TICKET', { itemId });
  return ticket.checklist;
};

export const addCommentService = async (ticketId: string, text: string, userId: string, orgId: string) => {
  const ticket = await Ticket.findOne({ _id: ticketId, organizationId: orgId });
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const user = await User.findById(userId);
  const newComment = {
    text,
    createdBy: userId,
    userName: user ? `${user.firstName} ${user.lastName}` : 'Unknown User',
    createdAt: new Date()
  };

  if (!ticket.comments) ticket.comments = [];
  ticket.comments.push(newComment as any);
  await ticket.save();

  logActivity(orgId, ticket.projectId, ticketId, userId, 'COMMENT_ADDED', 'TICKET', { text: text.substring(0, 50) });
  
  // Notify other assignees
  ticket.assignedUsers.forEach(uid => {
    if (uid !== userId) {
      notifyUser(uid, orgId, 'COMMENT', `New comment on ${ticket.title}: ${text.substring(0, 30)}...`, ticketId, 'New Comment');
    }
  });

  return ticket.comments;
};

export const deleteCommentService = async (ticketId: string, commentId: string, userId: string, orgId: string) => {
  const ticket = await Ticket.findOne({ _id: ticketId, organizationId: orgId });
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const comment = ticket.comments?.find(c => String((c as any)._id) === String(commentId));
  if (!comment) throw new CustomError('Comment not found', HTTP_STATUS.NOT_FOUND);

  // Only the creator or an admin/manager (via checkTicketEditAccess) should delete
  // For simplicity, let's allow the creator and ticket editor to delete
  const user = await User.findById(userId);
  if (String(comment.createdBy) !== String(userId) && !checkTicketEditAccess(user!, ticket)) {
     throw new CustomError('You do not have permission to delete this comment', HTTP_STATUS.FORBIDDEN);
  }

  ticket.comments = ticket.comments?.filter(c => String((c as any)._id) !== String(commentId)) as any;
  await ticket.save();

  logActivity(orgId, ticket.projectId, ticketId, userId, 'COMMENT_DELETED', 'TICKET', { commentId });
  return ticket.comments;
};

export const deleteTicketService = async (ticketId: string, userId: string) => {
  const currentTicket = await Ticket.findById(ticketId);
  if (!currentTicket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const user = await User.findById(userId);
  const project = await Project.findById(currentTicket.projectId);
  const projectMember = project?.members?.find((member) => String(member.userId) === String(userId));
  const canDeleteFromProject = Boolean(projectMember?.permissions?.canDeleteTicket);

  if (!checkTicketEditAccess(user!, currentTicket) && !canDeleteFromProject && String(project?.createdBy) !== String(userId)) {
    throw new CustomError('You do not have permission to delete this ticket.', HTTP_STATUS.FORBIDDEN);
  }

  const currentColumn = currentTicket.columnId ? await TicketColumn.findById(currentTicket.columnId).lean() : null;
  const resolvedBoardId = currentTicket.boardId || currentColumn?.boardId || null;

  await Ticket.updateOne(
    { _id: ticketId },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: userId,
        previousColumnId: currentTicket.columnId,
        ...(resolvedBoardId ? { boardId: resolvedBoardId } : {}),
      },
    }
  );
  logActivity(currentTicket.organizationId, currentTicket.projectId, ticketId, userId, 'TICKET_DELETED', 'TICKET', { title: currentTicket.title });
  emitTicketLifecycleEvent(currentTicket.organizationId, {
    type: 'TICKET_DELETED',
    ticketId,
    projectId: currentTicket.projectId,
  });
  return currentTicket;
};

export const getDeletedTicketsService = async (projectId: string, orgId: string) => {
  const retentionCutoff = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);

  return Ticket.find({
    organizationId: orgId,
    projectId,
    isDeleted: true,
    deletedAt: { $gte: retentionCutoff },
  })
    .populate('assignedUsers', 'firstName lastName email')
    .sort({ deletedAt: -1 })
    .lean();
};

export const restoreTicketService = async (ticketId: string, userId: string, orgId: string) => {
  const ticket = await Ticket.findOne({ _id: ticketId, organizationId: orgId, isDeleted: true });
  if (!ticket) throw new CustomError('Deleted ticket not found', HTTP_STATUS.NOT_FOUND);

  if (!ticket.boardId && ticket.previousColumnId) {
    const previousColumn = await TicketColumn.findById(ticket.previousColumnId).lean();
    if (previousColumn?.boardId) {
      ticket.boardId = previousColumn.boardId;
    }
  }

  const restoreColumn = ticket.previousColumnId
    ? await TicketColumn.findOne({ _id: ticket.previousColumnId, projectId: ticket.projectId, boardId: ticket.boardId, organizationId: orgId })
    : await TicketColumn.findOne({ projectId: ticket.projectId, boardId: ticket.boardId, organizationId: orgId }).sort({ order: 1 });

  if (!restoreColumn) {
    throw new CustomError('No column available to restore this ticket', HTTP_STATUS.BAD_REQUEST);
  }

  (ticket as any).isDeleted = false;
  (ticket as any).deletedAt = null;
  (ticket as any).deletedBy = null;
  ticket.columnId = restoreColumn._id;
  await ticket.save();

  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'TICKET_RESTORED', 'TICKET', { title: ticket.title });
  emitTicketLifecycleEvent(ticket.organizationId, {
    type: 'TICKET_RESTORED',
    ticketId,
    projectId: ticket.projectId,
    columnId: restoreColumn._id,
  });

  return ticket;
};

export const permanentlyDeleteTicketService = async (ticketId: string, userId: string, orgId: string) => {
  const ticket = await Ticket.findOneAndDelete({ _id: ticketId, organizationId: orgId });
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'TICKET_PERMANENTLY_DELETED', 'TICKET', { title: ticket.title });
  emitTicketLifecycleEvent(ticket.organizationId, {
    type: 'TICKET_PERMANENTLY_DELETED',
    ticketId,
    projectId: ticket.projectId,
  });
  return ticket;
};

export const cleanupDeletedTicketsService = async () => {
  const retentionCutoff = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);

  return Ticket.deleteMany({
    isDeleted: true,
    deletedAt: { $lte: retentionCutoff },
  });
};

export const getProductivityInsightsService = async (orgId: string) => {
  const slowTasks = await Ticket.find({ 
    organizationId: orgId,
    actualTime: { $gt: 100 }
  }).sort({ actualTime: -1 }).limit(5);

  const doneCols = await TicketColumn.find({ name: /Done|Deployed/i, organizationId: orgId }).select('_id');
  const overdueUnfinished = await Ticket.countDocuments({
     organizationId: orgId,
     dueDate: { $lt: new Date() },
     columnId: { $nin: doneCols.map(c => c._id) },
     isDeleted: false
  });

  return { slowTasks, overdueUnfinished };
};

export const getTeamWorkloadService = async (orgId: string) => {
  const users = await User.find({ 'memberships.organizationId': orgId }).select('firstName lastName _id');
  
  const workload = await Promise.all(users.map(async (u) => {
     const count = await Ticket.countDocuments({
       organizationId: orgId,
       assignedUsers: { $in: [u._id] },
       isDeleted: false
     });
     return { userId: u._id, name: `${u.firstName} ${u.lastName}`, ticketCount: count };
  }));

  return workload;
};
