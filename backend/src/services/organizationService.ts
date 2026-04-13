import { Organization } from '../models/Organization';
import { User } from '../models/User';
import { Invite } from '../models/Invite';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { seedDefaults } from './metadataService';

export const createOrganizationService = async (name: string, userId: string) => {
  const creator = await User.findById(userId);
  const domain = creator?.email.split('@')[1]?.toLowerCase();

  const organization = await Organization.create({
    name,
    domain,
    createdBy: userId,
  });

  // Seed default priorities and scopes
  await seedDefaults(organization._id);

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

export const getOrganizationMembersService = async (orgId: string, search?: string) => {
  const query: any = { 'memberships.organizationId': orgId };
  const inviteQuery: any = {
    organizationId: orgId,
    status: 'PENDING',
    expiresAt: { $gt: new Date() }
  };

  if (search) {
    const searchRegex = { $regex: search, $options: 'i' };
    query.$or = [
      { firstName: searchRegex },
      { lastName: searchRegex },
      { email: searchRegex }
    ];
    inviteQuery.email = searchRegex;
  }

  const users = await User.find(query).select('firstName lastName email avatarUrl memberships');
  const invites = await Invite.find(inviteQuery).select('email role status designation createdAt expiresAt');

  // Format to return members with their specific roles for this org
  const activeMembers = users.map(u => {
    const membership = u.memberships.find(m => m.organizationId.toString() === orgId.toString());
    return {
      _id: u._id,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      avatarUrl: u.avatarUrl,
      role: membership?.role || 'MEMBER',
      designation: membership?.designation || '',
      status: 'ACTIVE',
      type: 'MEMBER'
    };
  });

  const pendingMembers = invites.map(invite => ({
    _id: invite._id,
    firstName: '',
    lastName: '',
    email: invite.email,
    role: invite.role,
    designation: invite.designation,
    status: invite.status,
    type: 'INVITE',
    invitedAt: invite.createdAt,
    expiresAt: invite.expiresAt
  }));

  return [...activeMembers, ...pendingMembers];
};
import { Ticket } from '../models/Ticket';

export const getMemberProductivityService = async (orgId: string) => {
  const users = await User.find({ 'memberships.organizationId': orgId }).select('firstName lastName email avatar memberships');
  
  // Single aggregation to get stats for all users in the org at once
  const stats = await Ticket.aggregate([
    { 
      $match: { 
        organizationId: orgId, 
        isDeleted: false 
      } 
    },
    { $unwind: '$assignedUsers' },
    {
      $group: {
        _id: '$assignedUsers',
        totalAssigned: { $sum: 1 },
        completed: { 
          $sum: { $cond: [{ $eq: ['$status', 'DONE'] }, 1, 0] } 
        },
        overdue: {
          $sum: { 
            $cond: [
              { 
                $and: [
                  { $ne: ['$status', 'DONE'] },
                  { $lt: ['$dueDate', new Date()] }
                ] 
              }, 1, 0
            ] 
          }
        }
      }
    }
  ]);

  const summaries = users.map((user) => {
    const userStats = stats.find(s => String(s._id) === String(user._id)) || { totalAssigned: 0, completed: 0, overdue: 0 };
    
    return {
      userId: user._id,
      name: `${user.firstName} ${user.lastName}`,
      email: user.email,
      totalAssigned: userStats.totalAssigned,
      completed: userStats.completed,
      overdue: userStats.overdue,
      completionRate: userStats.totalAssigned > 0 ? Math.round((userStats.completed / userStats.totalAssigned) * 100) : 0
    };
  });

  return summaries;
};
export const updateMemberRoleService = async (orgId: string, id: string, role: string, designation?: string, type: 'MEMBER' | 'INVITE' = 'MEMBER', requestingUserId?: string) => {
  // Check if the requesting user is a MEMBER (not ADMIN) - they cannot change permissions
  if (requestingUserId) {
    const requestingUser = await User.findOne({ _id: requestingUserId, 'memberships.organizationId': orgId });
    if (requestingUser) {
      const membership = requestingUser.memberships.find(m => m.organizationId.toString() === orgId.toString());
      if (membership?.role === 'MEMBER') {
        throw new CustomError('Members cannot modify roles or permissions. Only admins can perform this action.', HTTP_STATUS.FORBIDDEN);
      }
    }
  }

  if (type === 'MEMBER') {
    const user = await User.findOne({ _id: id, 'memberships.organizationId': orgId });
    if (!user) throw new CustomError('Member not found in organization', HTTP_STATUS.NOT_FOUND);

    await User.updateOne(
      { _id: id, 'memberships.organizationId': orgId },
      { 
        $set: { 
          'memberships.$.role': role,
          'memberships.$.designation': designation 
        } 
      }
    );
    return { message: 'Member role updated successfully' };
  } else {
    const invite = await Invite.findOne({ _id: id, organizationId: orgId, status: 'PENDING' });
    if (!invite) throw new CustomError('Pending invite not found', HTTP_STATUS.NOT_FOUND);

    invite.role = role as any;
    if (designation) invite.designation = designation;
    await invite.save();
    return { message: 'Invite role updated successfully' };
  }
};
