import { Organization } from '../models/Organization';
import { User } from '../models/User';
import { Invite } from '../models/Invite';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

export const createOrganizationService = async (name: string, userId: string) => {
  const organization = await Organization.create({
    name,
    createdBy: userId,
  });

  // Add the creator as an ADMIN member immediately
  await User.findByIdAndUpdate(userId, {
    $push: {
      memberships: {
        organizationId: organization._id,
        role: 'ADMIN',
        joinedAt: new Date(),
      },
    },
  });

  return organization;
};

export const getUserOrganizationsService = async (userId: string) => {
  const user = await User.findById(userId).populate('memberships.organizationId');
  if (!user) throw new CustomError('User not found', HTTP_STATUS.NOT_FOUND);

  // Filter out any organizations that might have been deleted but still in memberships
  const memberships = user.memberships || [];
  const orgs = await Organization.find({
    _id: { $in: memberships.map(m => m.organizationId) }
  });

  return orgs;
};

export const getOrganizationMembersService = async (orgId: string) => {
  const users = await User.find({ 'memberships.organizationId': orgId }).select('firstName lastName email memberships');
  const invites = await Invite.find({
    organizationId: orgId,
    status: 'PENDING',
    expiresAt: { $gt: new Date() }
  }).select('email role status createdAt expiresAt');

  // Format to return members with their specific roles for this org
  const activeMembers = users.map(u => ({
    _id: u._id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    role: u.memberships.find(m => m.organizationId.toString() === orgId.toString())?.role || 'MEMBER',
    status: 'ACTIVE',
    type: 'MEMBER'
  }));

  const pendingMembers = invites.map(invite => ({
    _id: invite._id,
    firstName: '',
    lastName: '',
    email: invite.email,
    role: invite.role,
    status: invite.status,
    type: 'INVITE',
    invitedAt: invite.createdAt,
    expiresAt: invite.expiresAt
  }));

  return [...activeMembers, ...pendingMembers];
};
