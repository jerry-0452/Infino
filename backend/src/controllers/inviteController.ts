import { Request, Response } from 'express';
import { HTTP_STATUS } from '../constants';
import { CustomError } from '../utils/CustomError';
import { sendResponse } from '../utils/response';
import { inviteMemberSchema, acceptInviteSchema } from '../validations';
import { sendInviteService, getInviteByTokenService, acceptInviteService, listOrganizationInvitesService } from '../services/inviteService';
import { AuthRequest } from '../middlewares/auth';

export const sendInvite = async (req: AuthRequest, res: Response) => {
  const { error, value } = inviteMemberSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const orgId = req.activeOrgId;
  if (!orgId) throw new CustomError('Active Organization ID is required in headers', HTTP_STATUS.FORBIDDEN);

  const data = await sendInviteService(value.email, orgId, value.role, req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, `Invitation sent to ${value.email}`, data);
};

export const getInviteInfo = async (req: Request, res: Response) => {
  const { token } = req.query as { token: string };
  if (!token) throw new CustomError('Token is required', HTTP_STATUS.BAD_REQUEST);
  
  const data = await getInviteByTokenService(token);
  sendResponse(res, HTTP_STATUS.OK, true, 'Invite information retrieved successfully', data);
};

export const acceptInvite = async (req: Request, res: Response) => {
  const { error, value } = acceptInviteSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const { token, firstName, lastName, password } = value;
  const data = await acceptInviteService(token, firstName, lastName, password);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Account created and invitation accepted successfully', data);
};

export const listInvites = async (req: AuthRequest, res: Response) => {
  const orgId = req.activeOrgId;
  if (!orgId) throw new CustomError('Active Organization ID is required in headers', HTTP_STATUS.FORBIDDEN);

  const data = await listOrganizationInvitesService(orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Invitations retrieved successfully', data);
};
