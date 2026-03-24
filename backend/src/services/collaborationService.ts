import { Label, Dependency, SavedFilter } from '../models/Collaboration';
import { ActivityLog } from '../models/ActivityLog';
import { Ticket } from '../models/Ticket';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

// Label Service
export const createLabelService = async (data: any, orgId: string) => {
  const existing = await Label.findOne({ name: data.name, projectId: data.projectId, organizationId: orgId });
  if (existing) throw new CustomError('Label with this name already exists in project', HTTP_STATUS.BAD_REQUEST);

  return await Label.create({ ...data, organizationId: orgId });
};

export const getProjectLabelsService = async (projectId: string, orgId: string) => {
  return await Label.find({ projectId, organizationId: orgId });
};

// Dependency Service
export const addDependencyService = async (ticketId: string, dependsOnTicketId: string, orgId: string) => {
  if (ticketId === dependsOnTicketId) throw new CustomError('Circular dependency blocked: Ticket depends on itself', HTTP_STATUS.BAD_REQUEST);

  // Simple circular dependency check (one level)
  const circular = await Dependency.findOne({ ticketId: dependsOnTicketId, dependsOnTicketId: ticketId });
  if (circular) throw new CustomError('Circular dependency blocked: Ticket A depends on B and B depends on A', HTTP_STATUS.BAD_REQUEST);

  return await Dependency.create({ ticketId, dependsOnTicketId });
};

export const getTicketDependenciesService = async (ticketId: string) => {
  return await Dependency.find({ ticketId }).populate('dependsOnTicketId', 'title status priority');
};

// Activity log service
export const logActivityService = async (orgId: string, userId: string, ticketId: string, action: string, previousValue?: any, newValue?: any, metadata?: any) => {
  return await ActivityLog.create({
    organizationId: orgId,
    userId,
    ticketId,
    action,
    entityType: 'TICKET',
    previousValue,
    newValue,
    metadata
  });
};

export const getTicketTimelineService = async (ticketId: string, orgId: string) => {
  return await ActivityLog.find({ ticketId, organizationId: orgId }).populate('userId', 'firstName lastName').sort({ createdAt: -1 });
};

// Statistics Service (Advanced Feature 8)
export const getOrgAnalyticsService = async (orgId: string) => {
  const stats = await Ticket.aggregate([
    { $match: { organizationId: orgId, isDeleted: false } },
    { $group: { 
        _id: '$status', 
        count: { $sum: 1 },
        avgEstimate: { $avg: '$estimatedTime' },
        avgActual: { $avg: '$actualTime' }
    } }
  ]);

  const userTickets = await Ticket.aggregate([
    { $match: { organizationId: orgId, isDeleted: false } },
    { $unwind: '$assignedUsers' },
    { $group: { _id: '$assignedUsers', count: { $sum: 1 } } }
  ]);

  const overdueTickets = await Ticket.countDocuments({ 
    organizationId: orgId, 
    isDeleted: false,
    dueDate: { $lt: new Date() },
    status: { $ne: 'DONE' }
  });

  return { statusStats: stats, userTicketStats: userTickets, overdueCount: overdueTickets };
};

// Filters Service (Advanced Feature 7)
export const saveFilterService = async (userId: string, name: string, config: any) => {
  return await SavedFilter.create({ userId, name, filterConfig: config });
};

export const getUserFiltersService = async (userId: string) => {
  return await SavedFilter.find({ userId });
};
