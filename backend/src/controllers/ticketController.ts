import { Response } from 'express';
import { sendResponse } from '../utils/response';
import { HTTP_STATUS } from '../constants';
import { CustomError } from '../utils/CustomError';
import { AuthRequest } from '../middlewares/auth';
import { 
  createTicketSchema, 
  updateTicketSchema, 
  updateTicketStatusSchema,
  addChecklistItemSchema,
  updateChecklistItemSchema
} from '../validations';
import { 
  createTicketService, 
  getTicketsService, 
  getTicketByIdService,
  updateTicketService, 
  deleteTicketService,
  getDeletedTicketsService,
  restoreTicketService,
  permanentlyDeleteTicketService,
  updateTicketStatusService,
  addChecklistItemService,
  updateChecklistItemService,
  toggleChecklistItemService,
  deleteChecklistItemService,
  reorderChecklistService,
  reorderTicketsInColumnService,
  getCalendarTicketsService,
  assignUsersService,
  addCommentService,
  deleteCommentService,
  reopenTicketService,
  closeTicketService,
  getTicketActivityService
} from '../services/ticketService';
import Joi from 'joi';

export const createTicket = async (req: AuthRequest, res: Response) => {
  const { error, value } = createTicketSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);

  const data = await createTicketService(value, req.user!.userId, req.activeOrgId);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Ticket created successfully', data);
};

export const getTickets = async (req: AuthRequest, res: Response) => {
  const filters = {
    ...req.query,
    organizationId: req.activeOrgId,
  };
  const data = await getTicketsService(filters);
  sendResponse(res, HTTP_STATUS.OK, true, 'Tickets retrieved successfully', data);
};

export const getCalendarTickets = async (req: AuthRequest, res: Response) => {
  const schema = Joi.object({
    fromDate: Joi.date().required(),
    toDate: Joi.date().required().greater(Joi.ref('fromDate')),
    projectId: Joi.string().optional(),
    boardId: Joi.string().optional(),
  });

  const { error, value } = schema.validate(req.query);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const diffTime = Math.abs(value.toDate.getTime() - value.fromDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays > 90) throw new CustomError('Date range cannot exceed 90 days', HTTP_STATUS.BAD_REQUEST);

  const data = await getCalendarTicketsService({
    ...value,
    organizationId: req.activeOrgId
  });
  sendResponse(res, HTTP_STATUS.OK, true, 'Calendar tickets retrieved', data);
};

export const assignUsers = async (req: AuthRequest, res: Response) => {
  const schema = Joi.object({
    assignedUsers: Joi.array().items(Joi.string()).required(),
  });

  const { error, value } = schema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await assignUsersService(req.params.id as string, value.assignedUsers, req.user!.userId, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Users assigned successfully', data);
};

export const getTicketDetails = async (req: AuthRequest, res: Response) => {
  const data = await getTicketByIdService(req.params.id as string, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket details retrieved', data);
};

export const updateTicket = async (req: AuthRequest, res: Response) => {
  const { error, value } = updateTicketSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await updateTicketService(req.params.id as string, value, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket updated successfully', data);
};

export const updateTicketStatus = async (req: AuthRequest, res: Response) => {
  const { error, value } = updateTicketStatusSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await updateTicketStatusService(req.params.id as string, value.columnId, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket status updated', data);
};

export const deleteTicket = async (req: AuthRequest, res: Response) => {
  await deleteTicketService(req.params.id as string, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket moved to history successfully');
};

export const getDeletedTickets = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  const projectId = req.query.projectId as string;
  if (!projectId) throw new CustomError('Project ID is required', HTTP_STATUS.BAD_REQUEST);

  const data = await getDeletedTicketsService(projectId, req.activeOrgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Deleted tickets retrieved successfully', data);
};

export const restoreTicket = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  const data = await restoreTicketService(req.params.id as string, req.user!.userId, req.activeOrgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket restored successfully', data);
};

export const permanentlyDeleteTicket = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  await permanentlyDeleteTicketService(req.params.id as string, req.user!.userId, req.activeOrgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket permanently deleted');
};

export const addChecklistItem = async (req: AuthRequest, res: Response) => {
  const { error, value } = addChecklistItemSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await addChecklistItemService(req.params.id as string, value.title, req.user!.userId, value.assignedUsers);
  sendResponse(res, HTTP_STATUS.OK, true, 'Checklist item added', data);
};

export const updateChecklistItem = async (req: AuthRequest, res: Response) => {
  const { error, value } = updateChecklistItemSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await updateChecklistItemService(req.params.id as string, req.params.itemId as string, value, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Checklist item updated', data);
};

export const toggleChecklistItem = async (req: AuthRequest, res: Response) => {
  const data = await toggleChecklistItemService(req.params.id as string, req.params.itemId as string, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Checklist item toggled', data);
};

export const deleteChecklistItem = async (req: AuthRequest, res: Response) => {
  const data = await deleteChecklistItemService(req.params.id as string, req.params.itemId as string, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Checklist item deleted', data);
};

export const reorderChecklist = async (req: AuthRequest, res: Response) => {
  const schema = Joi.object({
    orderedIds: Joi.array().items(Joi.string()).required(),
  });
  const { error, value } = schema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await reorderChecklistService(req.params.id as string, value.orderedIds, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Checklist reordered', data);
};

export const reorderTicketsInColumn = async (req: AuthRequest, res: Response) => {
  const schema = Joi.object({
    orderedTicketIds: Joi.array().items(Joi.string()).required(),
  });
  const { error, value } = schema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await reorderTicketsInColumnService(req.params.columnId as string, value.orderedTicketIds, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Tickets reordered', data);
};

export const addComment = async (req: AuthRequest, res: Response) => {
  const schema = Joi.object({
    text: Joi.string().required().min(1).max(2000),
    mentions: Joi.array().items(Joi.string()).optional(),
  });

  const { error, value } = schema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await addCommentService(req.params.id as string, value.text, req.user!.userId, req.activeOrgId as string, value.mentions);
  sendResponse(res, HTTP_STATUS.OK, true, 'Comment added successfully', data);
};

export const deleteComment = async (req: AuthRequest, res: Response) => {
  const data = await deleteCommentService(req.params.id as string, req.params.commentId as string, req.user!.userId, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Comment deleted successfully', data);
};

export const reopenTicket = async (req: AuthRequest, res: Response) => {
  const schema = Joi.object({
    reason: Joi.string().required().min(1).max(1000),
    summary: Joi.string().required().min(1).max(2000),
    ticketType: Joi.string().valid('BUG', 'ISSUE', 'IMPROVEMENT').required(),
  });

  const { error, value } = schema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await reopenTicketService(req.params.id as string, value, req.user!.userId, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket reopened successfully', data);
};

export const closeTicket = async (req: AuthRequest, res: Response) => {
  const data = await closeTicketService(req.params.id as string, req.user!.userId, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket closed successfully', data);
};

export const getTicketActivity = async (req: AuthRequest, res: Response) => {
  const data = await getTicketActivityService(req.params.id as string, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Ticket activity retrieved', data);
};
