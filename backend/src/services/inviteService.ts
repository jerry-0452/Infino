import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Invite } from '../models/Invite';
import { User } from '../models/User';
import { Project } from '../models/Project';
import { Notification } from '../models/Notification';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { isBusinessEmail, validatePasswordStrength } from '../utils/validation';
import { sendInviteEmail } from './emailService';
import { Organization } from '../models/Organization';
import { io } from '../socket';
import { NotificationEngine } from '../utils/notification';

const DEFAULT_MEMBER_PERMISSIONS = {
  canViewTickets: true,
  canCreateTickets: true,
  canEditTickets: true,
  canDeleteTickets: false,
  canAssignTickets: true,
  canManageMetadata: false,
  canInviteMembers: false,
};

const expireStaleInvite = async (invite: any) => {
  if (!invite || invite.status !== 'PENDING' || invite.expiresAt >= new Date()) return invite;

  invite.status = 'EXPIRED';
  await invite.save();
  return invite;
};

const emitInviteLifecycleEvent = (organizationId: string, payload: Record<string, unknown>) => {
  if (!io) return;
  io.to(organizationId).emit('invite:lifecycle', payload);
  io.to(organizationId).emit('organization:members-updated', payload);
};

export const sendInviteService = async (
  email: string,
  organizationId: string,
  role: string = 'MEMBER',
  designation: string,
  invitedBy?: string
) => {
  const normalizedEmail = email.toLowerCase().trim();

  // Domain validation
  const org = await Organization.findById(organizationId);
  if (org) {
    const userDomain = normalizedEmail.split('@')[1]?.toLowerCase();
    
    // If organization domain is not set, use the creator's domain as reference
    let requiredDomain = org.domain;
    if (!requiredDomain) {
      const creator = await User.findById(org.createdBy);
      requiredDomain = creator?.email.split('@')[1]?.toLowerCase();
    }

    if (requiredDomain && userDomain !== requiredDomain.toLowerCase()) {
      throw new CustomError(`Only emails from the ${requiredDomain} domain can be invited to this workspace.`, HTTP_STATUS.BAD_REQUEST);
    }
  }

  if (!isBusinessEmail(normalizedEmail)) {
    throw new CustomError('Only business email addresses can be invited', HTTP_STATUS.BAD_REQUEST);
  }
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    const isMember = existing.memberships?.some(m => m.organizationId.toString() === organizationId);
    if (isMember) {
      throw new CustomError('Protocol Denied: User is already an active member of this sector.', HTTP_STATUS.BAD_REQUEST);
    }
  }

  const existingInvite = await Invite.findOne({ email: normalizedEmail, organizationId, status: 'PENDING' }).sort({ createdAt: -1 });
  await expireStaleInvite(existingInvite);

  if (existingInvite && existingInvite.status === 'PENDING' && existingInvite.expiresAt > new Date()) {
    throw new CustomError('A pending invitation already exists for this email', HTTP_STATUS.BAD_REQUEST);
  }

  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const invite = await Invite.create({
    email: normalizedEmail,
    organizationId,
    token,
    expiresAt,
    role,
    designation,
    invitedBy,
    status: 'PENDING',
    isUsed: false,
  });

  await sendInviteEmail(normalizedEmail, token);
  emitInviteLifecycleEvent(organizationId, { inviteId: invite._id, email: invite.email, status: invite.status });

  return invite;
};

export const getInviteByTokenService = async (token: string) => {
  const invite = await Invite.findOne({ token });
  if (!invite) throw new CustomError('Invalid or expired invitation', HTTP_STATUS.BAD_REQUEST);

  await expireStaleInvite(invite);

  if (invite.status !== 'PENDING' || invite.isUsed) {
    throw new CustomError('Invitation has already been used', HTTP_STATUS.BAD_REQUEST);
  }
  if (invite.expiresAt < new Date()) throw new CustomError('Invitation has expired', HTTP_STATUS.BAD_REQUEST);

  return {
    email: invite.email,
    organizationId: invite.organizationId,
    role: invite.role,
    status: invite.status,
    expiresAt: invite.expiresAt,
  };
};

export const acceptInviteService = async (token: string, firstName: string, lastName: string, password: string) => {
  const invite = await Invite.findOne({ token });
  if (!invite) throw new CustomError('Invalid or expired invitation', HTTP_STATUS.BAD_REQUEST);

  await expireStaleInvite(invite);

  if (invite.status !== 'PENDING' || invite.isUsed) {
    throw new CustomError('Invitation has already been used', HTTP_STATUS.BAD_REQUEST);
  }
  if (invite.expiresAt < new Date()) throw new CustomError('Invitation has expired', HTTP_STATUS.BAD_REQUEST);

  validatePasswordStrength(password);

  const normalizedEmail = invite.email.toLowerCase().trim();
  let user = await User.findOne({ email: normalizedEmail });

  if (user) {
    const isMember = user.memberships?.some(m => m.organizationId.toString() === invite.organizationId.toString());
    if (isMember) {
      invite.isUsed = true;
      invite.status = 'ACCEPTED';
      invite.acceptedAt = new Date();
      await invite.save();
      throw new CustomError('User is already part of this organization', HTTP_STATUS.BAD_REQUEST);
    }

    await User.findByIdAndUpdate(user._id, {
      $push: {
        memberships: {
          organizationId: invite.organizationId,
          role: invite.role,
          designation: invite.designation,
          joinedAt: new Date()
        }
      },
      $set: {
        isVerified: true,
        // Only set names if they were missing (security fallback)
        ...( (!user.firstName || user.firstName === 'Inbound') && { firstName: firstName.trim() }),
        ...( (!user.lastName || user.lastName === 'Node') && { lastName: lastName.trim() })
      }
    });
    user = await User.findById(user._id);
  } else {
    const hashed = await bcrypt.hash(password, 10);
    user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      password: hashed,
      isVerified: true,
      memberships: [
        {
          organizationId: invite.organizationId,
          role: invite.role,
          designation: invite.designation,
          joinedAt: new Date()
        }
      ],
    });
  }

  await Project.updateMany(
    { organizationId: invite.organizationId, 'members.userId': { $ne: user!._id } },
    {
      $push: {
        members: {
          userId: user!._id,
          permissions: DEFAULT_MEMBER_PERMISSIONS,
        },
      },
    }
  );

  invite.isUsed = true;
  invite.status = 'ACCEPTED';
  invite.acceptedAt = new Date();
  await invite.save();

  // Notify everyone in the organization about the new operative
  NotificationEngine.notifyOrganization(String(invite.organizationId), {
    type: 'MEMBER_JOINED',
    title: 'New Personnel Detected',
    message: `PROTOCOL_JOIN: Operative ${firstName} ${lastName} has joined the workspace. Sector initialization complete.`,
  });

  if (invite.invitedBy) {
    NotificationEngine.notifyUser(invite.invitedBy, invite.organizationId, {
      type: 'INVITE_ACCEPTED',
      title: 'Invitation Confirmed',
      message: `${firstName.trim()} ${lastName.trim()} accepted your request and is now active.`,
    });
  }

  emitInviteLifecycleEvent(invite.organizationId, {
    inviteId: invite._id,
    email: invite.email,
    status: invite.status,
    userId: user!._id,
  });

  const refreshedUser = await User.findById(user!._id);
  const authToken = jwt.sign(
    { userId: refreshedUser!._id, memberships: refreshedUser!.memberships },
    process.env.JWT_SECRET || 'secret',
    { expiresIn: '48h' }
  );

  return {
    token: authToken,
    user: {
      _id: refreshedUser!._id,
      firstName: refreshedUser!.firstName,
      lastName: refreshedUser!.lastName,
      email: refreshedUser!.email,
      avatarUrl: refreshedUser!.avatarUrl,
      preferences: refreshedUser!.preferences,
      memberships: refreshedUser!.memberships,
      publicKey: (refreshedUser as any).publicKey,
      privateKey: (refreshedUser as any).encryptedPrivateKey,
    },
    organizationId: invite.organizationId,
  };
};

export const listOrganizationInvitesService = async (organizationId: string) => {
  const invites = await Invite.find({ organizationId }).sort({ createdAt: -1 }).lean();

  const now = new Date();
  return invites.map(invite => {
    const computedStatus =
      invite.status === 'PENDING' && invite.expiresAt < now ? 'EXPIRED' : invite.status;

    return {
      ...invite,
      status: computedStatus,
    };
  });
};
export const deleteInviteService = async (orgId: string, inviteId: string) => {
  const invite = await Invite.findOne({ _id: inviteId, organizationId: orgId });
  if (!invite) throw new CustomError('Invite not found', HTTP_STATUS.NOT_FOUND);

  await Invite.deleteOne({ _id: inviteId });
  emitInviteLifecycleEvent(orgId, { inviteId, status: 'DELETED' });
  return true;
};
