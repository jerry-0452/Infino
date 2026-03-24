import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { HTTP_STATUS } from '../constants';
import { CustomError } from '../utils/CustomError';
import { sendResponse } from '../utils/response';
import { createBoardSchema } from '../validations/projectValidation';
import {
  createBoardService,
  getBoardsByProjectService,
  updateBoardService,
  deleteBoardService,
  duplicateBoardService,
} from '../services/boardService';

export const createBoard = async (req: AuthRequest, res: Response) => {
  const { error, value } = createBoardSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);

  const data = await createBoardService(req.params.projectId as string, req.activeOrgId, req.user!.userId, value);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Board created successfully', data);
};

export const getBoardsByProject = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  const data = await getBoardsByProjectService(req.params.projectId as string, req.activeOrgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Boards retrieved successfully', data);
};

export const updateBoard = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  const data = await updateBoardService(req.params.boardId as string, req.activeOrgId, req.body);
  sendResponse(res, HTTP_STATUS.OK, true, 'Board updated successfully', data);
};

export const deleteBoard = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  await deleteBoardService(req.params.boardId as string, req.activeOrgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Board deleted successfully');
};

export const duplicateBoard = async (req: AuthRequest, res: Response) => {
  if (!req.activeOrgId) throw new CustomError('Organization Context Missing', HTTP_STATUS.FORBIDDEN);
  const data = await duplicateBoardService(req.params.boardId as string, req.activeOrgId, req.user!.userId, req.body);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Board duplicated successfully', data);
};
