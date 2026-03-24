import { IUser, IProject, ITicket } from '../types';
import { CustomError } from './CustomError';
import { HTTP_STATUS, ROLES } from '../constants';

export const checkOrgAccess = (user: IUser, orgId: string): boolean => {
  return user.memberships.some((m) => m.organizationId === orgId);
};

export const requireOrgAccess = (user: IUser, orgId: string) => {
  if (!checkOrgAccess(user, orgId)) {
    throw new CustomError('Access denied: User does not belong to this organization.', HTTP_STATUS.FORBIDDEN);
  }
};

export const checkProjectAccess = (user: IUser, project: IProject): boolean => {
  // If user is Admin of the organization, they have full access
  const membership = user.memberships.find(m => m.organizationId === project.organizationId);
  if (membership?.role === ROLES.ADMIN) return true;
  
  // If project has restrict level members, check if user is there
  if (project.members && project.members.length > 0) {
    return project.members.some(m => m.userId === user._id);
  }
  return true; // project is open to organization
};

export const requireProjectAccess = (user: IUser, project: IProject) => {
  if (!checkProjectAccess(user, project)) {
    throw new CustomError('Access denied: You are not a member of this project.', HTTP_STATUS.FORBIDDEN);
  }
};

export const checkTicketEditAccess = (user: IUser, ticket: ITicket): boolean => {
  const membership = user.memberships.find(m => m.organizationId === ticket.organizationId);
  if (membership?.role === ROLES.ADMIN) return true;
  if (ticket.assignedUsers.includes(user._id)) return true;
  if (ticket.createdBy === user._id) return true;
  return false;
};

export const requireTicketEditAccess = (user: IUser, ticket: ITicket) => {
  if (!checkTicketEditAccess(user, ticket)) {
    throw new CustomError('Access denied: Read-only mode active. You are not assigned to this ticket.', HTTP_STATUS.FORBIDDEN);
  }
};
