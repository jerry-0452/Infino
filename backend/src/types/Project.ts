import { Document } from 'mongoose';

export interface IProject extends Document<string> {
  _id: string;
  name: string;
  description?: string;
  organizationId: string;
  members: Array<{
    userId: string;
    permissions: {
      canViewTickets: boolean;
      canCreateTickets: boolean;
      canEditTickets: boolean;
      canDeleteTickets: boolean;
      canAssignTickets: boolean;
      canManageMetadata: boolean;
      canInviteMembers: boolean;
    };
  }>;
  groups: string[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
