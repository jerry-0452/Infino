import { TicketShare, ITicketShare } from '../models/TicketShare';
import { Ticket } from '../models/Ticket';
import { Project } from '../models/Project';
import { Organization } from '../models/Organization';
import crypto from 'crypto';
import { addDays } from 'date-fns';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { addEmailJob } from '../jobs/emailJob';
import { EmailJobType } from '../types/Queue';
import { User } from '../models/User';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const createShareLinkService = async (
  ticketId: string, 
  userId: string, 
  config: { permission: 'VIEW' | 'EDIT', days?: number, customExpiry?: Date }
): Promise<ITicketShare> => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket || (ticket as any).isDeleted) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = config.customExpiry || addDays(new Date(), config.days || 7);

  const share = await TicketShare.create({
    ticketId: ticketId as any,
    token,
    permission: config.permission,
    expiresAt,
    createdBy: userId as any,
  });

  return share;
};

export const getSharedTicketService = async (token: string) => {
  const share = await TicketShare.findOne({ token, isActive: true });
  if (!share) throw new CustomError('Invalid or inactive share link', HTTP_STATUS.NOT_FOUND);

  if (new Date() > share.expiresAt) {
    share.isActive = false;
    await share.save();
    throw new CustomError('Share link has expired', HTTP_STATUS.GONE);
  }

  const ticket = await Ticket.findById(share.ticketId)
    .populate({
      path: 'projectId',
      populate: [
        { path: 'members.userId', select: 'firstName lastName email' },
        { path: 'organizationId', select: 'name domain createdBy' }
      ]
    })
    .populate('assignedUsers', 'firstName lastName email');
    
  if (!ticket || (ticket as any).isDeleted) throw new CustomError('Ticket is no longer available', HTTP_STATUS.NOT_FOUND);

  // Track access
  share.accessCount += 1;
  share.lastAccessedAt = new Date();
  await share.save();

  return { ticket, permission: share.permission };
};

export const shareTicketByEmailService = async (
  ticketId: string, 
  userId: string, 
  data: { emails: string[], permission: 'VIEW' | 'EDIT', message?: string }
) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  const share = await createShareLinkService(ticketId, userId, { permission: data.permission });
  const shareLink = `${process.env.FRONTEND_URL}/tickets/share/${share.token}`;

  const subject = `Collaborate on Ticket: ${ticket.title} - Infino`;
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
      <h2 style="color: #1e293b; margin-top: 0;">Infino Ticket Sharing</h2>
      <p style="color: #475569; font-size: 16px; line-height: 1.5;">You have been invited to collaborate on the ticket: <strong>${ticket.title}</strong></p>
      ${data.message ? `<div style="background: #f8fafc; padding: 16px; border-left: 4px solid #3b82f6; margin: 20px 0; font-style: italic; color: #334155;">"${data.message}"</div>` : ''}
      <a href="${shareLink}" style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; margin-top: 10px;">
        View Ticket Details
      </a>
      <p style="color: #94a3b8; font-size: 12px; margin-top: 30px; border-top: 1px solid #f1f5f9; pt: 10px;">This is an automated share invitation from Infino Enterprise.</p>
    </div>
  `;

  await addEmailJob(EmailJobType.SEND_INVITE, data.emails.join(','), subject, html);

  return { success: true };
};

export const revokeShareLinkService = async (token: string, userId: string) => {
  const share = await TicketShare.findOne({ token });
  if (!share) throw new CustomError('Share link not found', HTTP_STATUS.NOT_FOUND);

  // Only creator can revoke
  if (share.createdBy.toString() !== userId) throw new CustomError('Unauthorized', HTTP_STATUS.FORBIDDEN);

  share.isActive = false;
  await share.save();
  return { success: true };
};

export const joinThroughShareService = async (token: string, userData: any) => {
  const share = await TicketShare.findOne({ token, isActive: true });
  if (!share) throw new CustomError('Invalid or inactive share link', HTTP_STATUS.NOT_FOUND);
  if (new Date() > share.expiresAt) throw new CustomError('Share link has expired', HTTP_STATUS.GONE);

  const ticket = await Ticket.findById(share.ticketId);
  if (!ticket) throw new CustomError('Ticket not found', HTTP_STATUS.NOT_FOUND);

  // Domain Validation for fresh users/invites
  const project = await Project.findById(ticket.projectId);
  if (project) {
    const org = await Organization.findById(project.organizationId);
    if (org && org.domain) {
      const userDomain = userData.email.split('@')[1]?.toLowerCase();
      if (userDomain !== org.domain.toLowerCase()) {
        throw new CustomError(`Access Denied: You must use a business email from the ${org.domain} domain to access this workspace.`, HTTP_STATUS.FORBIDDEN);
      }
    } else if (org) {
      // If organization domain is not explicitly set, we derive it from the organization creator's email
      const creator = await User.findById(org.createdBy);
      if (creator) {
        const creatorDomain = creator.email.split('@')[1]?.toLowerCase();
        const userDomain = userData.email.split('@')[1]?.toLowerCase();
        
        // Skip validation for common public domains if you want, but user said "business mail id mtlb (domain) same hona chyea"
        if (userDomain !== creatorDomain) {
           throw new CustomError(`Access Denied: Only users from the ${creatorDomain} domain are authorized to join this organization.`, HTTP_STATUS.FORBIDDEN);
        }
      }
    }
  }

  let user = await User.findOne({ email: userData.email.toLowerCase() });

  if (user) {
    // Verify password if user already exists
    if (!user.password) throw new CustomError('Cannot authenticate due to missing password (possibly OAuth)', HTTP_STATUS.UNAUTHORIZED);
    const isMatch = await bcrypt.compare(userData.password, user.password);
    if (!isMatch) throw new CustomError('Invalid email or password', HTTP_STATUS.UNAUTHORIZED);
  } else {
    // Create new user for onboarding
    const hashed = await bcrypt.hash(userData.password, 10);
    user = await User.create({
      firstName: userData.firstName,
      lastName: userData.lastName,
      email: userData.email.toLowerCase(),
      password: hashed,
      isVerified: 'verified' // Auto-verify for share-based onboarding as requested
    });
  }

  // Add user to project if not already a member
  if (project) {
    const isProjectMember = project.members.some(m => m.userId.toString() === user!._id.toString());
    if (!isProjectMember) {
      project.members.push({
        userId: user._id as string,
        permissions: {
          canViewTickets: true,
          canCreateTickets: false,
          canEditTickets: false,
          canDeleteTickets: false,
          canAssignTickets: false,
          canManageMetadata: false,
          canInviteMembers: false,
        }
      });
      await project.save();
    }

    // Ensure user has membership in the organization too
    const isOrgMember = user.memberships?.some(m => m.organizationId.toString() === project.organizationId.toString());
    if (!isOrgMember) {
      if (!user.memberships) user.memberships = [];
      user.memberships.push({
        organizationId: project.organizationId,
        role: 'MEMBER',
        joinedAt: new Date()
      });
      await user.save();
    }
  }

  // Generate JWT
  const authToken = jwt.sign(
    { userId: user._id, memberships: user.memberships },
    process.env.JWT_SECRET || 'secret',
    { expiresIn: '48h' }
  );

  return { 
    token: authToken, 
    user: { 
      userId: user._id, 
      firstName: user.firstName, 
      lastName: user.lastName, 
      email: user.email, 
      memberships: user.memberships,
      publicKey: (user as any).publicKey,
      privateKey: (user as any).encryptedPrivateKey,
    } 
  };
};
