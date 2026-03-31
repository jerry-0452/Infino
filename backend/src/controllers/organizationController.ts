import { Response } from 'express';
import { User } from '../models/User';
import { HTTP_STATUS } from '../constants';
import { CustomError } from '../utils/CustomError';
import { sendResponse } from '../utils/response';
import { AuthRequest } from '../middlewares/auth';
import { createOrgSchema, inviteMemberSchema, acceptInviteSchema, updateMemberRoleSchema } from '../validations';
import { createOrganizationService, getUserOrganizationsService, getOrganizationMembersService, getMemberProductivityService, updateMemberRoleService } from '../services/organizationService';
import { sendInviteService, getInviteByTokenService, acceptInviteService, listOrganizationInvitesService, deleteInviteService } from '../services/inviteService';

export const createOrganization = async (req: AuthRequest, res: Response) => {
  const { error, value } = createOrgSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await createOrganizationService(value.name, req.user!.userId);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Organization created successfully', data);
};

export const getMyOrganizations = async (req: AuthRequest, res: Response) => {
  const data = await getUserOrganizationsService(req.user!.userId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Organizations retrieved', data);
};

export const inviteMember = async (req: AuthRequest, res: Response) => {
  const { error, value } = inviteMemberSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const orgId = req.activeOrgId;
  if (!orgId) throw new CustomError('Active Organization ID required in headers', HTTP_STATUS.FORBIDDEN);

  const data = await sendInviteService(value.email, orgId, value.role, value.designation, req.user?.userId);
  sendResponse(res, HTTP_STATUS.OK, true, `Invitation sent to ${value.email}`, data);
};

export const acceptMembershipInvite = async (req: AuthRequest, res: Response) => {
  const { error, value } = acceptInviteSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const { token, firstName, lastName, password } = value;
  const data = await acceptInviteService(token, firstName, lastName, password);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'Account created and invitation accepted', data);
};

export const getInviteInfoDetails = async (req: AuthRequest, res: Response) => {
  const { token } = req.query as { token: string };
  if (!token) throw new CustomError('Token is required', HTTP_STATUS.BAD_REQUEST);

  const data = await getInviteByTokenService(token);
  sendResponse(res, HTTP_STATUS.OK, true, 'Invite retrieved', data);
};

export const getOrganizationMembers = async (req: AuthRequest, res: Response) => {
  const orgId = req.activeOrgId;
  if (!orgId) throw new CustomError('Active Organization ID required in headers', HTTP_STATUS.FORBIDDEN);
  
  const { search } = req.query;
  const data = await getOrganizationMembersService(orgId, search as string);
  sendResponse(res, HTTP_STATUS.OK, true, 'Organization members retrieved', data);
};

export const getOrganizationInvites = async (req: AuthRequest, res: Response) => {
  const orgId = req.activeOrgId;
  if (!orgId) throw new CustomError('Active Organization ID required in headers', HTTP_STATUS.FORBIDDEN);
  
  const data = await listOrganizationInvitesService(orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Organization invitations retrieved', data);
};

export const removeMember = async (req: AuthRequest, res: Response) => {
  const { userId } = req.params as { userId: string };
  const orgId = req.activeOrgId;
  if (!orgId) throw new CustomError('Active Organization ID required in headers', HTTP_STATUS.FORBIDDEN);
  
  if (userId === req.user?.userId) {
    throw new CustomError('You cannot remove yourself from the organization', HTTP_STATUS.BAD_REQUEST);
  }

  // Attempt to remove as a member (User model)
  const user = await User.findOne({ _id: userId, 'memberships.organizationId': orgId });
  if (user) {
    await User.findByIdAndUpdate(userId, {
      $pull: { memberships: { organizationId: orgId } }
    });
    return sendResponse(res, HTTP_STATUS.OK, true, 'Member removed successfully from workspace');
  }

  // If not found as user membership, attempt to delete pending invite
  try {
    await deleteInviteService(orgId, userId);
    return sendResponse(res, HTTP_STATUS.OK, true, 'Invitation withdrawn successfully');
  } catch (err: any) {
    throw new CustomError('No active member or pending invitation found with this identifier', HTTP_STATUS.NOT_FOUND);
  }
};

export const getMemberProductivitySummary = async (req: AuthRequest, res: Response) => {
  const orgId = req.activeOrgId;
  if (!orgId) throw new CustomError('Active Organization ID required in headers', HTTP_STATUS.FORBIDDEN);
  
  const data = await getMemberProductivityService(orgId);
  sendResponse(res, HTTP_STATUS.OK, true, 'Productivity summary retrieved', data);
};

export const updateMemberRole = async (req: AuthRequest, res: Response) => {
  const { error, value } = updateMemberRoleSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);
  
  const orgId = req.activeOrgId;
  if (!orgId) throw new CustomError('Active Organization ID required in headers', HTTP_STATUS.FORBIDDEN);

  const { id } = req.params as { id: string };
  const data = await updateMemberRoleService(
    orgId, 
    id, 
    value.role as string, 
    value.designation as string, 
    value.type as 'MEMBER' | 'INVITE',
    req.user?.userId
  );
  sendResponse(res, HTTP_STATUS.OK, true, 'Member role/permission updated successfully', data);
};
