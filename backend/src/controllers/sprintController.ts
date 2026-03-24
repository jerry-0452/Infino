import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { HTTP_STATUS } from '../constants';
import { sendResponse } from '../utils/response';
import { 
  createSprintService, 
  startSprintService, 
  completeSprintService, 
  addTicketsToSprintService,
  getProjectSprintsService
} from '../services/sprintService';

export const createSprint = async (req: AuthRequest, res: Response) => {
  const orgId = req.activeOrgId as string;
  const sprint = await createSprintService(req.body, orgId);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Sprint created successfully', sprint);
};

export const startSprint = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const orgId = req.activeOrgId as string;
  const sprint = await startSprintService(id, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Sprint started', sprint);
};

export const completeSprint = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const orgId = req.activeOrgId as string;
  const sprint = await completeSprintService(id, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Sprint completed', sprint);
};

export const addTicketsToSprint = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const { ticketIds } = req.body;
  const orgId = req.activeOrgId as string;

  await addTicketsToSprintService(id, ticketIds, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Tickets added to sprint');
};

export const getProjectSprints = async (req: AuthRequest, res: Response) => {
  const projectId = req.params.projectId as string;
  const orgId = req.activeOrgId as string;

  const sprints = await getProjectSprintsService(projectId, orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Sprints retrieved', sprints);
};
