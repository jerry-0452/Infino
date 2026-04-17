import { Response } from 'express';
import { HTTP_STATUS } from '../constants';
import { CustomError } from '../utils/CustomError';
import { sendResponse } from '../utils/response';
import { AuthRequest } from '../middlewares/auth';
import { createProjectSchema, updateProjectSchema } from '../validations';
import { 
  createProjectService, 
  getProjectsService, 
  getProjectByIdService, 
  updateProjectService, 
  deleteProjectService,
  updateProjectMembersService,
  updateMemberPermissionsService
} from '../services/projectService';
import Joi from 'joi';

export const updateMemberPermissions = async (req: AuthRequest, res: Response) => {
   const schema = Joi.object({
     userId: Joi.string().required(),
     permissions: Joi.object().required()
   });
 
   const { error, value } = schema.validate(req.body);
   if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);
 
   if (value.userId === req.user!.userId) {
     throw new CustomError('Security: You cannot edit your own project permissions.', HTTP_STATUS.BAD_REQUEST);
   }
 
   const data = await updateMemberPermissionsService(
     req.params.id as string, 
     value.userId, 
     value.permissions, 
     req.activeOrgId as string
   );
   sendResponse(res, HTTP_STATUS.OK, true, 'Member permissions updated', data);
};

export const createProject = async (req: AuthRequest, res: Response) => {
  const { error, value } = createProjectSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);

  const data = await createProjectService({ ...value, organizationId: req.activeOrgId }, req.user!.userId);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Project created successfully. Default columns added.', data);
};

export const getProjects = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  const data = await getProjectsService(req.activeOrgId, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Projects retrieved', data);
};

export const updateProjectMembers = async (req: AuthRequest, res: Response) => {
   const schema = Joi.object({
     userIds: Joi.array().items(Joi.string()),
     groupIds: Joi.array().items(Joi.string()),
   });

   const { error, value } = schema.validate(req.body);
   if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

   if (value.userIds && !value.userIds.includes(req.user!.userId)) {
     throw new CustomError('Security: You cannot remove yourself from project administrative team', HTTP_STATUS.BAD_REQUEST);
   }

   const data = await updateProjectMembersService(req.params.id as string, value, req.activeOrgId as string);
   sendResponse(res, HTTP_STATUS.OK, true, 'Project members updated', data);
};

export const getProjectDetailsById = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  const data = await getProjectByIdService(req.params.id as string, req.activeOrgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Project details retrieved', data);
};

export const updateProject = async (req: AuthRequest, res: Response) => {
  const { error, value } = updateProjectSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await updateProjectService(req.params.id as string, value, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Project details updated', data);
};

export const deleteProject = async (req: AuthRequest, res: Response) => {
  await deleteProjectService(req.params.id as string, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Project deleted successfully');
};
