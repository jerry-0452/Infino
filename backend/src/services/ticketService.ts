import { Ticket } from '../models/Ticket';
import { TicketColumn } from '../models/TicketColumn';
import { Project } from '../models/Project';
import { Board } from '../models/Board';
import { User } from '../models/User';
import { ActivityLog } from '../models/ActivityLog';
import { Notification } from '../models/Notification';
import { Sprint } from '../models/Sprint';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS, TICKET_TRANSITIONS } from '../constants';
import { checkTicketEditAccess } from '../utils/permissions';
import { io } from '../socket';
import { NotificationEngine } from '../utils/notification';
import { getBacklogInsight, getSuggestedPriority, isDoneWorkflowStatus } from '../utils/ticketInsights';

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
  return NotificationEngine.notifyUser(recipientId, orgId, {
    type,
    title,
    message,
    ticketId
  });
};

const notifyProject = (projectId: string, orgId: string, type: string, title: string, message: string, ticketId?: string) => {
  return NotificationEngine.notifyProject(projectId, orgId, {
    type,
    title,
    message,
    ticketId
  });
};

const emitTicketLifecycleEvent = (orgId: string, payload: Record<string, unknown>) => {
  if (!io) return;
  io.to(orgId).emit('ticket:lifecycle', payload);
  io.to(orgId).emit('project:board-updated', payload);
};

const cleanupSprintColumn = async (boardId: string, orgId: string) => {
  const sprintColumn = await TicketColumn.findOne({
    boardId,
    name: 'Sprint',
    organizationId: orgId
  });

  if (sprintColumn) {
    const ticketCount = await Ticket.countDocuments({ columnId: sprintColumn._id, isDeleted: false });
    if (ticketCount === 0) {
      await TicketColumn.findByIdAndDelete(sprintColumn._id);
      if (io) io.to(orgId).emit('project:board-updated', { boardId, type: 'COLUMN_DELETED', columnId: sprintColumn._id });
    }
  }
};

const decorateTicket = (ticket: any, sprintMap: Map<string, any> = new Map()) => {
  const totalCount = ticket.checklist?.length || 0;
  const doneCount = ticket.checklist?.filter((c: any) => c.isDone).length || 0;
  const progress = `${doneCount}/${totalCount}`;
  const isOverdue = Boolean(ticket.dueDate && new Date(ticket.dueDate) < new Date() && !isDoneWorkflowStatus(ticket.status));
  const backlogMeta = getBacklogInsight(ticket, sprintMap);
  const suggestedPriority = getSuggestedPriority(ticket);

  let delay = null;
  if (isOverdue && ticket.dueDate) {
    const hours = Math.abs(new Date().getTime() - new Date(ticket.dueDate).getTime()) / (1000 * 60 * 60);
    const days = Math.floor(hours / 24);
    delay = days === 0 ? 'Due today' : `${days} days overdue`;
  }

  return {
    ...ticket,
    progress,
    isOverdue,
    delay,
    suggestedPriority,
    backlogMeta,
  };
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

  // First try exact match (normalized)
  const exactMatch = columns.find((column) => normalizeWorkflowName(column.name) === normalizedStatus);
  if (exactMatch) return exactMatch;

  // Then try partial matches - but be more strict to avoid false positives
  // "inprogress" should not match "done"
  for (const column of columns) {
    const normalizedColName = normalizeWorkflowName(column.name);
    // Only match if one contains the other AND they share significant overlap
    if (normalizedColName === normalizedStatus) return column;
    if (normalizedColName.length > 3 && normalizedStatus.length > 3) {
      if (normalizedColName.includes(normalizedStatus) || normalizedStatus.includes(normalizedColName)) {
        return column;
      }
    }
  }

  return null;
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

  const sprintIds = ticket.sprintId ? [String(ticket.sprintId)] : [];
  const relatedSprints = sprintIds.length
    ? await Sprint.find({ _id: { $in: sprintIds }, organizationId: orgId }).select('_id status').lean()
    : [];

  return decorateTicket(
    ticket,
    new Map(relatedSprints.map((sprint) => [String(sprint._id), sprint]))
  );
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

  const populatedTicket = await Ticket.findById(newTicket._id)
    .populate('assignedUsers', 'firstName lastName email')
    .lean();

  return populatedTicket ? decorateTicket(populatedTicket) : newTicket;
};

export const getTicketsService = async (filters: any) => {
  const query: any = { isDeleted: false };
  
  if (filters.organizationId) query.organizationId = filters.organizationId;
  if (filters.projectId) query.projectId = filters.projectId;
  if (filters.boardId) query.boardId = filters.boardId;
  if (filters.columnId) query.columnId = filters.columnId;
  if (filters.priority) query.priority = filters.priority;
  if (filters.assignedUsers) {
    query.assignedUsers = { $in: Array.isArray(filters.assignedUsers) ? filters.assignedUsers : [filters.assignedUsers] };
  }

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
    .sort({ order: 1, createdAt: -1 })
    .lean();

  // --- SPRINT EXPIRY LOGIC (Auto-Backlog) --- Optimized
  const now = new Date();
  const expiredTicketIds = tickets
    .filter(t => t.sprintId && t.dueDate && new Date(t.dueDate) < now && !isDoneWorkflowStatus(t.status))
    .map(t => t._id);
  
  if (expiredTicketIds.length > 0) {
    // Run update in background or at least as a single operation to avoid Atlas latency loops
    Promise.resolve().then(async () => {
      // Find default columns for affected projects to ensure correct transition
      const uniqueProjects = [...new Set(tickets.filter(t => expiredTicketIds.includes(t._id)).map(t => t.projectId))];
      
      for (const pId of uniqueProjects) {
        let toDoColumn = await TicketColumn.findOne({
          projectId: pId,
          organizationId: filters.organizationId,
          name: { $regex: /^to\s*do$/i }
        }).lean();

        if (!toDoColumn) {
          toDoColumn = await TicketColumn.findOne({
            projectId: pId,
            organizationId: filters.organizationId
          }).sort({ order: 1 }).lean();
        }

        await Ticket.updateMany(
          { _id: { $in: expiredTicketIds }, projectId: pId },
          { 
            $set: { 
              sprintId: null,
              columnId: toDoColumn?._id || undefined,
              backlogReason: 'REMOVED_FROM_SPRINT',
              backlogSummary: 'Session authorization expired. Task returned to project pool.'
            }
          }
        );
      }
    }).catch(console.error);

    // Update the local list immediately for the response so we don't need to re-fetch
    tickets.forEach(t => {
      if (expiredTicketIds.includes(t._id)) {
        t.sprintId = null;
        t.backlogReason = 'REMOVED_FROM_SPRINT';
      }
    });
  }
  // ------------------------------------------

  const sprintIds = [...new Set(tickets.map((ticket) => ticket.sprintId).filter(Boolean).map((id) => String(id)))];
  const relatedSprints = sprintIds.length
    ? await Sprint.find({ _id: { $in: sprintIds }, organizationId: filters.organizationId }).select('_id status').lean()
    : [];
  const sprintMap = new Map(relatedSprints.map((sprint) => [String(sprint._id), sprint]));

  const formattedTickets = tickets.map((ticket) => decorateTicket(ticket, sprintMap));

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

    logActivity(orgId, ticket.projectId, ticketId, userId, 'ASSIGNEES_CHANGED', 'TICKET', { 
      oldCount: oldAssignees.size, 
      newCount: uniqueUsers.length,
      newUserIds: uniqueUsers.filter(u => !oldAssignees.has(u))
    });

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

  if (Object.prototype.hasOwnProperty.call(updateData, 'sprintId')) {
    const nextSprintId = updateData.sprintId || null;

    if (nextSprintId) {
      const sprint = await Sprint.findOne({
        _id: nextSprintId,
        projectId: currentTicket.projectId,
        organizationId: currentTicket.organizationId,
      });

      if (!sprint) {
        throw new CustomError('Sprint not found for this ticket', HTTP_STATUS.NOT_FOUND);
      }

      if (sprint.status === 'COMPLETED') {
        throw new CustomError('Completed sprint cannot accept new tickets', HTTP_STATUS.BAD_REQUEST);
      }

      updateData.backlogReason = null;
      updateData.backlogSummary = null;
    } else if (currentTicket.sprintId) {
      updateData.backlogReason = 'REMOVED_FROM_SPRINT';
      updateData.backlogSummary = 'Ticket was removed from sprint scope and returned to backlog.';
    }
  }

  if (Object.prototype.hasOwnProperty.call(updateData, 'status') && isDoneWorkflowStatus(updateData.status)) {
    updateData.backlogReason = null;
    updateData.backlogSummary = null;
  }

  const ticket = await Ticket.findByIdAndUpdate(ticketId, { $set: updateData }, { returnDocument: 'after' })
    .populate('assignedUsers', 'firstName lastName email');

  if (
    Object.prototype.hasOwnProperty.call(updateData, 'sprintId') &&
    String(currentTicket.sprintId || '') !== String(ticket?.sprintId || '')
  ) {
    if (ticket?.sprintId) {
      const sprint = await Sprint.findById(ticket.sprintId).lean();
      const recipients = new Set<string>([currentTicket.createdBy, ...currentTicket.assignedUsers.map((id) => String(id))]);
      recipients.forEach((recipientId) => {
        notifyUser(
          recipientId,
          currentTicket.organizationId,
          'TICKET_ADDED_TO_SPRINT',
          `${currentTicket.title} was added to ${sprint?.name || 'a sprint'}.`,
          ticketId,
          'Ticket Added To Sprint'
        );
      });
    } else if (currentTicket.sprintId) {
      const recipients = new Set<string>([currentTicket.createdBy, ...currentTicket.assignedUsers.map((id) => String(id))]);
      recipients.forEach((recipientId) => {
        notifyUser(
          recipientId,
          currentTicket.organizationId,
          'TICKET_REMOVED_FROM_SPRINT',
          `${currentTicket.title} was removed from sprint scope and moved to backlog.`,
          ticketId,
          'Ticket Removed From Sprint'
        );
      });
    }
  }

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
  if (currentTicket.boardId) {
    await cleanupSprintColumn(String(currentTicket.boardId), currentTicket.organizationId);
  }
  if (ticket?.boardId && String(ticket.boardId) !== String(currentTicket.boardId)) {
    await cleanupSprintColumn(String(ticket.boardId), currentTicket.organizationId);
  }

  const sprintMap = ticket?.sprintId
    ? new Map([[String(ticket.sprintId), await Sprint.findById(ticket.sprintId).select('_id status').lean()]])
    : new Map();
  return ticket ? decorateTicket(ticket.toObject ? ticket.toObject() : ticket, sprintMap as Map<string, any>) : ticket;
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

  const isDone = isDoneWorkflowStatus(newCol.name);
  if (isDone) {
     currentTicket.closedAt = new Date();
     currentTicket.backlogReason = null;
     currentTicket.backlogSummary = null;
     notifyProject(String(currentTicket.projectId), currentTicket.organizationId, 'STATUS_CHANGE', 'Goal Completed', `TICKET_LIVE: "${currentTicket.title}" has reached operational status ${newCol.name}. Deployment confirmed.`);
  } else {
     currentTicket.closedAt = null;
  }

  await currentTicket.save();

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
  if (currentTicket.boardId) {
    await cleanupSprintColumn(String(currentTicket.boardId), currentTicket.organizationId);
  }
  if (oldCol?.boardId && String(oldCol.boardId) !== String(currentTicket.boardId)) {
    await cleanupSprintColumn(String(oldCol.boardId), currentTicket.organizationId);
  }

  const sprintMap = currentTicket.sprintId
    ? new Map([[String(currentTicket.sprintId), await Sprint.findById(currentTicket.sprintId).select('_id status').lean()]])
    : new Map();
  return decorateTicket(currentTicket.toObject(), sprintMap as Map<string, any>);
};

export const addChecklistItemService = async (ticketId: string, title: string, userId: string, assignedUsers?: string[]) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const newItem = { title, isDone: false, order: ticket.checklist.length, assignedUsers: assignedUsers || [] };
  ticket.checklist.push(newItem as any);
  await ticket.save();

  if (assignedUsers && assignedUsers.length > 0) {
    assignedUsers.forEach(uid => {
      notifyUser(uid, ticket.organizationId, 'ASSIGNMENT', `MISSION SPECIFIC: You were assigned to a secure checklist on ${ticket.title}: ${title}`, ticketId, 'Checklist Assignment');
    });
  }

  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_ITEM_ADDED', 'TICKET', { item: title });
  return ticket.checklist;
};

export const updateChecklistItemService = async (ticketId: string, itemId: string, update: any, userId: string) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const item = ticket.checklist.find(c => String(c._id) === String(itemId));
  if (!item) throw new CustomError('Checklist item not found', HTTP_STATUS.NOT_FOUND);

  if (update.title !== undefined) item.title = update.title;
  if (update.isDone !== undefined) item.isDone = update.isDone;

  if (update.assignedUsers !== undefined) {
    const oldUsers = (item as any).assignedUsers || [];
    (item as any).assignedUsers = update.assignedUsers;
    const newUsers = update.assignedUsers.filter((u: string) => !oldUsers.includes(u));
    newUsers.forEach((uid: string) => {
      if (uid !== String(userId)) {
        notifyUser(uid, ticket.organizationId, 'CHECKLIST_ASSIGNMENT', `You were assigned to checklist item "${item.title}" on ticket: ${ticket.title}`, ticketId, 'Checklist Assignment');
      }
    });
  }

  await ticket.save();
  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_ITEM_UPDATED', 'TICKET', { itemId, update });
  return ticket.checklist;
};

export const toggleChecklistItemService = async (ticketId: string, itemId: string, userId: string) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const item = ticket.checklist.find(c => String(c._id) === String(itemId));
  if (!item) throw new CustomError('Checklist item not found', HTTP_STATUS.NOT_FOUND);

  item.isDone = !item.isDone;

  await ticket.save();
  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_ITEM_TOGGLED', 'TICKET', { itemId, isDone: item.isDone });
  return ticket.checklist;
};

export const deleteChecklistItemService = async (ticketId: string, itemId: string, userId: string) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  ticket.checklist = ticket.checklist.filter(c => String(c._id) !== String(itemId)) as any;
  
  // Re-assign order sequentially so serial numbers stay continuous
  ticket.checklist.forEach((item: any, index: number) => {
    item.order = index;
  });

  await ticket.save();

  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_ITEM_DELETED', 'TICKET', { itemId });
  return ticket.checklist;
};

export const reorderChecklistService = async (ticketId: string, orderedIds: string[], userId: string) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  // Build a map of existing items
  const itemMap = new Map(ticket.checklist.map((c: any) => [String(c._id), c]));

  // Reorder based on the provided ID array
  const reordered: any[] = [];
  orderedIds.forEach((id, index) => {
    const item = itemMap.get(id);
    if (item) {
      (item as any).order = index;
      reordered.push(item);
    }
  });

  // Append any items not in orderedIds (safety fallback)
  ticket.checklist.forEach((c: any) => {
    if (!orderedIds.includes(String(c._id))) {
      (c as any).order = reordered.length;
      reordered.push(c);
    }
  });

  ticket.checklist = reordered as any;
  await ticket.save();

  logActivity(ticket.organizationId, ticket.projectId, ticketId, userId, 'CHECKLIST_REORDERED', 'TICKET', { orderedIds });
  return ticket.checklist;
};

export const reorderTicketsInColumnService = async (columnId: string, orderedTicketIds: string[], userId: string) => {
  // Update each ticket's order field based on position in array
  const bulkOps = orderedTicketIds.map((ticketId, index) => ({
    updateOne: {
      filter: { _id: ticketId, columnId },
      update: { $set: { order: index } },
    },
  }));

  if (bulkOps.length > 0) {
    await Ticket.bulkWrite(bulkOps);
  }

  return { success: true };
};

export const addCommentService = async (ticketId: string, text: string, userId: string, orgId: string, mentions?: string[]) => {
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
  
  // Broadcast to all project members (per your request)
  notifyProject(String(ticket.projectId), orgId, 'COMMENT', 'New Comms Packet', `${user?.firstName} commented on "${ticket.title}": ${text.substring(0, 50)}...`, ticketId);
  
  // Specifically notify mentions (Mentions get priority/direct socket)
  if (mentions && mentions.length > 0) {
    mentions.forEach(mid => {
       if (mid !== userId) {
          notifyUser(mid, orgId, 'MENTION', `MISSION ALERT: You were mentioned on ${ticket.title}`, ticketId, 'Direct Mention');
       }
    });
  }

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

// Telemetry service
export const getTicketActivityService = async (ticketId: string, orgId: string) => {
  return ActivityLog.find({ ticketId, organizationId: orgId })
    .populate('userId', 'firstName lastName avatarUrl email')
    .sort({ createdAt: -1 })
    .limit(50);
};

export const deleteTicketService = async (ticketId: string, userId: string) => {
  const currentTicket = await Ticket.findById(ticketId);
  if (!currentTicket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const user = await User.findById(userId);
  const project = await Project.findById(currentTicket.projectId);
  const projectMember = project?.members?.find((member) => String(member.userId) === String(userId));
  const canDeleteFromProject = Boolean(projectMember?.permissions?.canDeleteTickets);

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
  
  notifyProject(String(currentTicket.projectId), currentTicket.organizationId, 'TICKET_DELETED', 'Data Node Purged', `ARCHIVE_COMMAND: "${currentTicket.title}" has been deleted by an authorized operative.`);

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

  ticket.isDeleted = false;
  ticket.deletedAt = undefined as any;
  await ticket.save();
  
  notifyProject(String(ticket.projectId), ticket.organizationId, 'TICKET_RESTORED', 'Ticket Restored from Archive', `RECOVERY: Ticket "${ticket.title}" has been successfully restored from the debris archive.`, String(ticket._id));

  logActivity(ticket.organizationId, String(ticket.projectId), ticketId, userId, 'RESTORED', 'TICKET', {});
  emitTicketLifecycleEvent(ticket.organizationId, { ticketId, projectId: ticket.projectId, boardId: ticket.boardId ?? '', action: 'RESTORE' });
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
  const retentionCutoff = new Date(Date.now() - 25 * 24 * 60 * 60 * 1000);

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

export const closeTicketService = async (ticketId: string, userId: string, orgId: string) => {
  const ticket = await Ticket.findOne({ _id: ticketId, organizationId: orgId });
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  ticket.status = 'DONE';
  ticket.closedAt = new Date();
  
  // Find a column named "Done" or "Completed"
  const doneColumn = await findMatchingColumnForStatus({
    projectId: ticket.projectId,
    boardId: ticket.boardId,
    organizationId: orgId,
    status: 'DONE'
  });

  if (doneColumn) {
    ticket.columnId = doneColumn._id;
  }

  await ticket.save();

  logActivity(orgId, ticket.projectId, ticketId, userId, 'TICKET_CLOSED', 'TICKET', { status: 'DONE' });
  emitTicketLifecycleEvent(orgId, {
    type: 'TICKET_CLOSED',
    ticketId,
    projectId: ticket.projectId,
    boardId: ticket.boardId,
    columnId: ticket.columnId,
    status: 'DONE'
  });

  notifyProject(String(ticket.projectId), orgId, 'STATUS_CHANGE', 'Goal Completed', `TICKET_LIVE: "${ticket.title}" has reached operational status DONE. Deployment confirmed.`, String(ticket._id));

  return decorateTicket(ticket.toObject());
};

export const reopenTicketService = async (
  ticketId: string, 
  data: { 
    reason: string, 
    summary: string,
    ticketType: 'BUG' | 'ISSUE' | 'IMPROVEMENT'
  }, 
  userId: string, 
  orgId: string
) => {
  const ticket = await Ticket.findOne({ _id: ticketId, organizationId: orgId });
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  // Find the "To Do" or first column to move it back to
  let reopenColumn = await TicketColumn.findOne({
    projectId: ticket.projectId,
    boardId: ticket.boardId,
    organizationId: orgId,
    name: { $regex: /^to\s*do$/i }
  });

  if (!reopenColumn) {
    reopenColumn = await TicketColumn.findOne({
      projectId: ticket.projectId,
      boardId: ticket.boardId,
      organizationId: orgId
    }).sort({ order: 1 });
  }

  if (!reopenColumn) throw new CustomError('No column found to reopen ticket into', HTTP_STATUS.INTERNAL_SERVER_ERROR);

  ticket.status = 'REOPENED';
  ticket.columnId = reopenColumn._id;
  ticket.reopenedCount = (ticket.reopenedCount || 0) + 1;
  ticket.lastReopenedAt = new Date();
  ticket.lastReopenedReason = data.reason; 
  ticket.lastReopenedSummary = data.summary;
  ticket.closedAt = null;
  
  if (data.ticketType === 'BUG' || data.ticketType === 'ISSUE') {
     ticket.ticketType = data.ticketType;
  }
  
  // Mark as high priority since it failed
  ticket.priority = 'HIGH'; 

  // --- SMART DUE DATE LOGIC ---
  const now = new Date();
  const bufferTime = 2 * 24 * 60 * 60 * 1000; // 2 days default

  if (!ticket.dueDate || new Date(ticket.dueDate) < now) {
     ticket.dueDate = new Date(now.getTime() + bufferTime);
  }

  // Add comment with reason
  if (!ticket.comments) ticket.comments = [];
  const user = await User.findById(userId);
  ticket.comments.push({
    text: `TICKET_REOPENED_PROTOCOL: System re-initialized Node. Type: ${data.ticketType}. Basis: ${data.reason}. New Expiry set to ${ticket.dueDate.toLocaleDateString()}.`,
    createdBy: userId,
    userName: user ? `${user.firstName} ${user.lastName}` : 'System',
    createdAt: new Date()
  } as any);

  await ticket.save();

  logActivity(orgId, ticket.projectId, ticketId, userId, 'TICKET_REOPENED', 'TICKET', { reason: data.reason, type: data.ticketType });
  emitTicketLifecycleEvent(orgId, {
    type: 'TICKET_REOPENED',
    ticketId,
    projectId: ticket.projectId,
    boardId: ticket.boardId,
    columnId: reopenColumn._id,
    status: 'REOPENED'
  });

  // Notify assigned users about the reopen protocol
  ticket.assignedUsers.forEach(uid => {
    notifyUser(String(uid), orgId, 'REOPEN', `PROTOCOL_RESET: "${ticket.title}" re-opened. Reason: ${data.reason}`, ticketId, 'Mission Re-activation');
  });

  return decorateTicket(ticket.toObject());
};
