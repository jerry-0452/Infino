import { Sprint } from '../models/Sprint';
import { ISprint } from '../types/Sprint';
import { Ticket } from '../models/Ticket';
import { Project } from '../models/Project';
import { TicketColumn } from '../models/TicketColumn';
import { Board } from '../models/Board';
import { Notification } from '../models/Notification';
import { ActivityLog } from '../models/ActivityLog';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { io } from '../socket';
import { isDoneWorkflowStatus } from '../utils/ticketInsights';

const getProjectRecipients = async (projectId: string) => {
  const project = await Project.findById(projectId).lean();
  if (!project) return [];

  const recipients = new Set<string>([String(project.createdBy)]);
  (project.members || []).forEach((member) => {
    if (member.userId) recipients.add(String(member.userId));
  });

  return [...recipients];
};

const getTicketRecipients = (ticket: any) =>
  [...new Set([String(ticket.createdBy), ...(ticket.assignedUsers || []).map((userId: any) => String(userId))])];

const createNotification = async (payload: {
  recipientId: string;
  organizationId: string;
  projectId?: string;
  ticketId?: string;
  type: any;
  title: string;
  message: string;
}) => {
  const notification = await Notification.create({
    ...payload,
    isRead: false,
  });

  if (io) {
    io.to(payload.recipientId.toString()).emit('notification', notification);
  }
};

const logSprintActivity = (params: {
  organizationId: string;
  projectId: string;
  sprintId: string;
  userId?: string;
  action: string;
  metadata?: Record<string, unknown>;
}) => {
  if (!params.userId) return;
  ActivityLog.create({
    organizationId: params.organizationId,
    projectId: params.projectId,
    ticketId: params.sprintId,
    userId: params.userId,
    action: params.action,
    entityType: 'SPRINT',
    metadata: params.metadata,
  }).catch(console.error);
};

const emitSprintEvent = (organizationId: string, payload: Record<string, unknown>) => {
  if (!io) return;
  io.to(organizationId).emit('sprint:updated', payload);
};

export const createSprintService = async (data: any, orgId: string) => {
  const sprint = await Sprint.create({ ...data, organizationId: orgId });
  
  // If tickets were passed in the creation (e.g. from a draft or quick-create with tickets)
  if (data.ticketIds && Array.isArray(data.ticketIds) && data.ticketIds.length > 0) {
    await addTicketsToSprintService(String(sprint._id), data.ticketIds, orgId);
  }
  
  return sprint;
};
export const startSprintService = async (sprintId: string, orgId: string, userId?: string) => {

  const sprint = await Sprint.findOne({ _id: sprintId, organizationId: orgId }) as ISprint | null;
  if (!sprint) throw new CustomError('Sprint not found', HTTP_STATUS.NOT_FOUND);

  const activeSprint = await Sprint.findOne({
    projectId: sprint.projectId || null,
    isGlobal: sprint.isGlobal || false,
    status: 'ACTIVE',
    _id: { $ne: sprintId },
  });
  if (activeSprint) throw new CustomError('Another mission is already active in this sector', HTTP_STATUS.BAD_REQUEST);

  sprint.status = 'ACTIVE';
  await sprint.save();

  const recipients = sprint.projectId ? await getProjectRecipients(String(sprint.projectId)) : [];
  if (recipients.length > 0) {
    await Promise.all(
      recipients.map((recipientId) =>
        createNotification({
          recipientId,
          organizationId: orgId,
          projectId: sprint.projectId || 'GLOBAL',
          type: 'SPRINT_STARTED',
          title: 'Sprint Started',
          message: `${sprint.name} is now active.`,
        })
      )
    );
  }

  logSprintActivity({
    organizationId: orgId,
    projectId: sprint.projectId || 'GLOBAL',
    sprintId: sprint._id,
    userId,
    action: 'SPRINT_STARTED',
    metadata: { sprintName: sprint.name },
  });

  emitSprintEvent(orgId, {
    type: 'SPRINT_STARTED',
    sprintId: sprint._id,
    projectId: sprint.projectId || 'GLOBAL',
  });

  return sprint;
};

export const getSprintCompletionSummaryService = async (sprintId: string, orgId: string) => {
  const sprint = await Sprint.findOne({ _id: sprintId, organizationId: orgId }).lean();
  if (!sprint) throw new CustomError('Sprint not found', HTTP_STATUS.NOT_FOUND);

  const tickets = await Ticket.find({
    sprintId,
    organizationId: orgId,
    isDeleted: false,
  })
    .select('_id title status priority assignedUsers')
    .populate('assignedUsers', 'firstName lastName email')
    .lean();

  const completedTickets = tickets.filter((ticket) => isDoneWorkflowStatus(ticket.status));
  const incompleteTickets = tickets.filter((ticket) => !isDoneWorkflowStatus(ticket.status));
  const nextSprints = await Sprint.find({
    projectId: sprint.projectId,
    organizationId: orgId,
    _id: { $ne: sprintId },
    status: { $in: ['PLANNED', 'ACTIVE'] },
  })
    .sort({ startDate: 1, createdAt: 1 })
    .lean();

  return {
    sprint,
    completedTickets,
    incompleteTickets,
    nextSprints,
  };
};

export const completeSprintService = async (
  sprintId: string,
  orgId: string,
  options: {
    incompleteAction?: 'MOVE_TO_BACKLOG' | 'MOVE_TO_NEXT_SPRINT';
    nextSprintId?: string | null;
  } = {},
  userId?: string
) => {
  const summary = await getSprintCompletionSummaryService(sprintId, orgId);
  const { sprint, completedTickets, incompleteTickets } = summary;
  const incompleteAction = options.incompleteAction || 'MOVE_TO_BACKLOG';

  if (sprint.status === 'COMPLETED') {
    throw new CustomError('Sprint is already completed', HTTP_STATUS.BAD_REQUEST);
  }

  // We'll resolve To Do columns per project later if needed
  let defaultToDoColumnId = null;
  if (sprint.projectId) {
    let toDoColumn = await TicketColumn.findOne({
      projectId: sprint.projectId,
      organizationId: orgId,
      name: { $regex: /^to\s*do$/i }
    });

    if (!toDoColumn) {
      toDoColumn = await TicketColumn.findOne({
        projectId: sprint.projectId,
        organizationId: orgId
      }).sort({ order: 1 });
    }
    defaultToDoColumnId = toDoColumn?._id;
  }

  let nextSprint = null;
  if (incompleteAction === 'MOVE_TO_NEXT_SPRINT') {
    if (!options.nextSprintId) {
      throw new CustomError('Next sprint is required for carry forward', HTTP_STATUS.BAD_REQUEST);
    }

    nextSprint = await Sprint.findOne({
      _id: options.nextSprintId,
      projectId: sprint.projectId,
      organizationId: orgId,
      status: { $in: ['PLANNED', 'ACTIVE'] },
    });

    if (!nextSprint) {
      throw new CustomError('Next sprint not found', HTTP_STATUS.NOT_FOUND);
    }
  }

  if (incompleteTickets.length > 0) {
    if (incompleteAction === 'MOVE_TO_NEXT_SPRINT' && nextSprint) {
      await Ticket.updateMany(
        { _id: { $in: incompleteTickets.map((ticket) => ticket._id) }, organizationId: orgId },
        {
          $set: {
            sprintId: nextSprint._id,
            backlogReason: null,
            backlogSummary: null,
          },
        }
      );

      await Promise.all(
        incompleteTickets.flatMap((ticket) =>
          getTicketRecipients(ticket).map((recipientId) =>
            createNotification({
              recipientId,
              organizationId: orgId,
              projectId: sprint.projectId || 'GLOBAL',
              ticketId: ticket._id,
              type: 'TICKET_ADDED_TO_SPRINT',
              title: 'Ticket Moved To Next Sprint',
              message: `${ticket.title} was moved to ${nextSprint?.name}.`,
            })
          )
        )
      );
    } else {
      // Return to backlog
      for (const ticket of incompleteTickets) {
        let ticketToDoColumnId = defaultToDoColumnId;
        
        // If it's a global sprint, the ticket might have its own project context
        if (!ticketToDoColumnId && ticket.projectId) {
           const col = await TicketColumn.findOne({
             projectId: ticket.projectId,
             organizationId: orgId,
             name: { $regex: /^to\s*do$/i }
           }) || await TicketColumn.findOne({
             projectId: ticket.projectId,
             organizationId: orgId
           }).sort({ order: 1 });
           ticketToDoColumnId = col?._id;
        }

        await Ticket.updateOne(
          { _id: ticket._id, organizationId: orgId },
          {
            $set: {
              sprintId: null,
              columnId: ticketToDoColumnId || null,
              backlogReason: 'REMOVED_FROM_SPRINT',
              backlogSummary: `Moved to backlog after completing mission ${sprint.name}.`,
            },
          }
        );

        const recipients = getTicketRecipients(ticket);
        if (recipients.length > 0) {
          await Promise.all(
            recipients.map((recipientId) =>
              createNotification({
                recipientId,
                organizationId: orgId,
                projectId: ticket.projectId || sprint.projectId || 'GLOBAL',
                ticketId: ticket._id,
                type: 'TICKET_REMOVED_FROM_SPRINT',
                title: 'Operation Terminated',
                message: `${ticket.title} was extracted from ${sprint.name} and returned to the backlog.`,
              })
            )
          );
        }
      }
    }
  }

  // Handle Sprint Column Deletion
  const boardsInvolved = [...new Set(completedTickets.concat(incompleteTickets).map(t => String((t as any).boardId)))];
  for (const boardId of boardsInvolved) {
    const sprintColumn = await TicketColumn.findOne({
      boardId,
      name: 'Sprint',
      organizationId: orgId
    });

    if (sprintColumn) {
      // Find the last column (usually DONE) to move completed tickets to
      const lastColumn = await TicketColumn.findOne({
        boardId,
        organizationId: orgId
      }).sort({ order: -1 });

      if (lastColumn && String(lastColumn._id) !== String(sprintColumn._id)) {
        await Ticket.updateMany(
          { columnId: sprintColumn._id, organizationId: orgId },
          { $set: { columnId: lastColumn._id } }
        );
      }

      await TicketColumn.findByIdAndDelete(sprintColumn._id);
    }
  }

  await Sprint.updateOne({ _id: sprintId, organizationId: orgId }, { $set: { status: 'COMPLETED' } });

  const recipients = sprint.projectId ? await getProjectRecipients(sprint.projectId) : [];
  if (recipients.length > 0) {
    await Promise.all(
      recipients.map((recipientId) =>
        createNotification({
          recipientId,
          organizationId: orgId,
          projectId: sprint.projectId || 'GLOBAL',
          type: 'SPRINT_COMPLETED',
          title: 'Mission Complete',
          message: `${sprint.name} has reached its operational conclusion.`,
        })
      )
    );
  }

  logSprintActivity({
    organizationId: orgId,
    projectId: sprint.projectId || 'GLOBAL',
    sprintId: sprint._id,
    userId,
    action: 'SPRINT_COMPLETED',
    metadata: {
      completedTickets: completedTickets.length,
      incompleteTickets: incompleteTickets.length,
      incompleteAction,
      nextSprintId: nextSprint?._id || null,
    },
  });

  emitSprintEvent(orgId, {
    type: 'SPRINT_COMPLETED',
    sprintId: sprint._id,
    projectId: sprint.projectId || "GLOBAL",
    incompleteAction,
    nextSprintId: nextSprint?._id || null,
  });

  return {
    sprint: {
      ...sprint,
      status: 'COMPLETED',
    },
    completedTickets,
    incompleteTickets,
    nextSprint,
  };
};

export const addTicketsToSprintService = async (sprintId: string, ticketIds: string[], orgId: string) => {
  const sprint = await Sprint.findOne({ _id: sprintId, organizationId: orgId });
  if (!sprint) throw new CustomError('Sprint not found', HTTP_STATUS.NOT_FOUND);
  if (sprint.status === 'COMPLETED') throw new CustomError('Completed sprint cannot accept tickets', HTTP_STATUS.BAD_REQUEST);

  const tickets = await Ticket.find({
    _id: { $in: ticketIds },
    organizationId: orgId,
    projectId: sprint.projectId,
    isDeleted: false,
  }).lean();

  const boardIds = [...new Set(tickets.map(t => String(t.boardId)))];
  const sprintColumns = new Map<string, string>(); // boardId -> columnId

  for (const boardId of boardIds) {
    let column = await TicketColumn.findOne({
      boardId,
      name: 'Sprint',
      organizationId: orgId
    });

    if (!column) {
      const order = await TicketColumn.countDocuments({ boardId, organizationId: orgId });
      column = await TicketColumn.create({
        name: 'Sprint',
        order,
        boardId,
        projectId: sprint.projectId,
        organizationId: orgId,
        color: '#2563eb'
      });
    }
    sprintColumns.set(boardId, String(column._id));
  }

  const twentyFourHoursFromNow = new Date();
  twentyFourHoursFromNow.setHours(twentyFourHoursFromNow.getHours() + 24);

  // Update each ticket to the Sprint column of its board
  for (const ticket of tickets) {
    const columnId = sprintColumns.get(String(ticket.boardId));
    if (columnId) {
      await Ticket.updateOne(
        { _id: ticket._id, organizationId: orgId },
        {
          $set: {
            sprintId,
            columnId,
            dueDate: twentyFourHoursFromNow,
            backlogReason: null,
            backlogSummary: null,
          }
        }
      );
    }
  }

  await Promise.all(
    tickets.flatMap((ticket) =>
      getTicketRecipients(ticket).map((recipientId) =>
        createNotification({
          recipientId,
          organizationId: orgId,
          projectId: sprint.projectId || 'GLOBAL',
          ticketId: ticket._id,
          type: 'TICKET_ADDED_TO_SPRINT',
          title: 'Ticket Added To Sprint',
          message: `${ticket.title} was added to ${sprint.name}.`,
        })
      )
    )
  );

  emitSprintEvent(orgId, {
    type: 'SPRINT_SCOPE_UPDATED',
    sprintId,
    projectId: sprint.projectId,
    ticketIds,
  });

  return { count: tickets.length };
};

export const getProjectSprintsService = async (projectId: string | null, orgId: string) => {
  const query: any = { organizationId: orgId };
  if (projectId === 'GLOBAL') {
    query.isGlobal = true;
  } else if (projectId) {
    query.projectId = projectId;
  }

  const sprints = await Sprint.find(query).sort({ createdAt: -1 }).lean();
  const sprintIds = sprints.map((sprint) => sprint._id);

  const tickets = sprintIds.length
    ? await Ticket.find({
        sprintId: { $in: sprintIds },
        organizationId: orgId,
        isDeleted: false,
      })
        .select('_id sprintId status')
        .lean()
    : [];

  const counts = new Map<string, { total: number; completed: number }>();
  tickets.forEach((ticket) => {
    const sprintKey = String(ticket.sprintId);
    const current = counts.get(sprintKey) || { total: 0, completed: 0 };
    current.total += 1;
    if (isDoneWorkflowStatus(ticket.status)) current.completed += 1;
    counts.set(sprintKey, current);
  });

  return sprints.map((sprint) => {
    const metrics = counts.get(String(sprint._id)) || { total: 0, completed: 0 };
    const progress = metrics.total > 0 ? Math.round((metrics.completed / metrics.total) * 100) : 0;
    return {
      ...sprint,
      ticketCount: metrics.total,
      completedTicketCount: metrics.completed,
      progress,
    };
  });
};

export const updateSprintService = async (sprintId: string, orgId: string, data: any, userId?: string) => {
  const sprint = await Sprint.findOne({ _id: sprintId, organizationId: orgId });
  if (!sprint) throw new CustomError('Sprint not found', HTTP_STATUS.NOT_FOUND);

  Object.assign(sprint, data);
  await sprint.save();

  logSprintActivity({
    organizationId: orgId,
    projectId: sprint.projectId || 'GLOBAL',
    sprintId: sprint._id,
    userId,
    action: 'SPRINT_UPDATED',
    metadata: { updateFields: Object.keys(data) },
  });

  return sprint;
};

export const deleteSprintService = async (sprintId: string, orgId: string, userId?: string) => {
  const sprint = await Sprint.findOne({ _id: sprintId, organizationId: orgId });
  if (!sprint) throw new CustomError('Sprint not found', HTTP_STATUS.NOT_FOUND);

  // Return tickets to backlog
  await Ticket.updateMany(
    { sprintId, organizationId: orgId },
    { $set: { sprintId: null, backlogReason: 'SPRINT_DELETED' } }
  );

  await Sprint.deleteOne({ _id: sprintId, organizationId: orgId });

  logSprintActivity({
    organizationId: orgId,
    projectId: sprint.projectId || 'GLOBAL',
    sprintId: sprintId,
    userId,
    action: 'SPRINT_DELETED',
    metadata: { sprintName: sprint.name },
  });

  return { success: true };
};
