import { Document } from 'mongoose';

export interface IGroup extends Document<string> {
  _id: string;
  name: string;
  organizationId: string;
  members: string[]; // userIds
  permissions: {
    canViewTickets: boolean;
    canCreateTickets: boolean;
    canEditTickets: boolean;
    canDeleteTickets: boolean;
    canAssignTickets: boolean;
    canManageMetadata: boolean;
    canInviteMembers: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}
