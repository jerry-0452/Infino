import { Document } from 'mongoose';

export interface IGroup extends Document<string> {
  _id: string;
  name: string;
  organizationId: string;
  members: string[]; // userIds
  permissions: {
    canViewProject: boolean;
    canCreateTicket: boolean;
    canEditTicket: boolean;
    canDeleteTicket: boolean;
    canAssignUsers: boolean;
    canChangeStatus: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}
