import { Sprint } from '../models/Sprint';
import { Ticket } from '../models/Ticket';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

export const createSprintService = async (data: any, orgId: string) => {
  // Check if project has an active sprint (optional rule)
  // const activeSprint = await Sprint.findOne({ projectId: data.projectId, status: 'ACTIVE' });
  // if (activeSprint) throw new CustomError('Project already has an active sprint', HTTP_STATUS.BAD_REQUEST);

  return await Sprint.create({ ...data, organizationId: orgId });
};

export const startSprintService = async (sprintId: string, orgId: string) => {
  const sprint = await Sprint.findOne({ _id: sprintId, organizationId: orgId });
  if (!sprint) throw new CustomError('Sprint not found', HTTP_STATUS.NOT_FOUND);

  // Check if another sprint is active for this project
  const activeSprint = await Sprint.findOne({ 
    projectId: sprint.projectId, 
    status: 'ACTIVE', 
    _id: { $ne: sprintId } 
  });
  if (activeSprint) throw new CustomError('Another sprint is already active in this project', HTTP_STATUS.BAD_REQUEST);

  sprint.status = 'ACTIVE';
  await sprint.save();
  return sprint;
};

export const completeSprintService = async (sprintId: string, orgId: string) => {
  const sprint = await Sprint.findOne({ _id: sprintId, organizationId: orgId });
  if (!sprint) throw new CustomError('Sprint not found', HTTP_STATUS.NOT_FOUND);

  sprint.status = 'COMPLETED';
  await sprint.save();

  // Logic to move incomplete tickets could go here
  // For now, they just stay with the sprintId but maybe board filters hide them
  // A mature Jira move would be:
  // const incompleteTickets = await Ticket.find({ sprintId, status: { $ne: 'DONE' } });
  // await Ticket.updateMany({ sprintId, status: { $ne: 'DONE' } }, { sprintId: null });

  return sprint;
};

export const addTicketsToSprintService = async (sprintId: string, ticketIds: string[], orgId: string) => {
  const sprint = await Sprint.findOne({ _id: sprintId, organizationId: orgId });
  if (!sprint) throw new CustomError('Sprint not found', HTTP_STATUS.NOT_FOUND);

  return await Ticket.updateMany(
    { _id: { $in: ticketIds }, organizationId: orgId },
    { sprintId }
  );
};

export const getProjectSprintsService = async (projectId: string, orgId: string) => {
  return await Sprint.find({ projectId, organizationId: orgId }).sort({ createdAt: -1 });
};
