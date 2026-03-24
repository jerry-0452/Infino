import { Response, Request } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { HTTP_STATUS } from '../constants';
import { sendResponse } from '../utils/response';
import { 
  addCommentService, 
  getTicketCommentsService, 
  deleteCommentService 
} from '../services/commentService';
import { 
  createLabelService, 
  getProjectLabelsService, 
  addDependencyService, 
  getTicketDependenciesService,
  getOrgAnalyticsService,
  saveFilterService,
  getUserFiltersService,
  getTicketTimelineService
} from '../services/collaborationService';

// Comments
export const addComment = async (req: AuthRequest, res: Response) => {
  const { ticketId, content, mentions } = req.body;
  const userId = req.user!.userId;
  const orgId = req.activeOrgId as string;

  const comment = await addCommentService({ ticketId, userId, content, mentions }, orgId);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Comment added', comment);
};

export const getTicketComments = async (req: AuthRequest, res: Response) => {
  const ticketId = req.params.ticketId as string;
  const orgId = req.activeOrgId as string;

  const comments = await getTicketCommentsService(ticketId, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Comments retrieved', comments);
};

// Labels
export const createLabel = async (req: AuthRequest, res: Response) => {
  const orgId = req.activeOrgId as string;
  const label = await createLabelService(req.body, orgId);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Label created', label);
};

export const getProjectLabels = async (req: AuthRequest, res: Response) => {
  const projectId = req.params.projectId as string;
  const orgId = req.activeOrgId as string;

  const labels = await getProjectLabelsService(projectId, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Labels retrieved', labels);
};

// Dependencies
export const addDependency = async (req: AuthRequest, res: Response) => {
  const { ticketId, dependsOnTicketId } = req.body;
  const orgId = req.activeOrgId as string;

  const dependency = await addDependencyService(ticketId, dependsOnTicketId, orgId);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Dependency added', dependency);
};

export const getTicketDependencies = async (req: AuthRequest, res: Response) => {
  const ticketId = req.params.ticketId as string;
  const dependencies = await getTicketDependenciesService(ticketId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Dependencies retrieved', dependencies);
};

// Dashboard / Analytics
export const getOrgAnalytics = async (req: AuthRequest, res: Response) => {
  const orgId = req.activeOrgId as string;
  const analytics = await getOrgAnalyticsService(orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Analytics retrieved', analytics);
};

// Timeline
export const getTicketTimeline = async (req: AuthRequest, res: Response) => {
  const ticketId = req.params.ticketId as string;
  const orgId = req.activeOrgId as string;
  const timeline = await getTicketTimelineService(ticketId, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Timeline retrieved', timeline);
};

// Saved Filters
export const saveFilter = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const { name, config } = req.body;

  const filter = await saveFilterService(userId, name, config);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Filter saved', filter);
};

export const getUserFilters = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const filters = await getUserFiltersService(userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Filters retrieved', filters);
};
