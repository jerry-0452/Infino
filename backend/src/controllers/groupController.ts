import { Response } from 'express';
import { sendResponse } from '../utils/response';
import { HTTP_STATUS } from '../constants';
import { CustomError } from '../utils/CustomError';
import { AuthRequest } from '../middlewares/auth';
import { 
  createGroupService, 
  getGroupsService, 
  updateGroupService, 
  deleteGroupService 
} from '../services/groupService';
import Joi from 'joi';

export const createGroup = async (req: AuthRequest, res: Response) => {
  const schema = Joi.object({
    name: Joi.string().required().trim(),
    members: Joi.array().items(Joi.string()).default([]),
    permissions: Joi.object().optional(),
  });

  const { error, value } = schema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await createGroupService(value, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Group created successfully', data);
};

export const getGroups = async (req: AuthRequest, res: Response) => {
  const data = await getGroupsService(req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Groups retrieved', data);
};

export const updateGroup = async (req: AuthRequest, res: Response) => {
  const data = await updateGroupService(req.params.id as string, req.body, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Group updated', data);
};

export const deleteGroup = async (req: AuthRequest, res: Response) => {
  await deleteGroupService(req.params.id as string, req.activeOrgId as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Group deleted');
};
