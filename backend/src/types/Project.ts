import { Document } from 'mongoose';

export interface IProject extends Document<string> {
  _id: string;
  name: string;
  description?: string;
  organizationId: string;
  members: Array<{
    userId: string;
    permissions: {
      canView: boolean;
      canCreateTicket: boolean;
      canEditTicket: boolean;
      canDeleteTicket: boolean;
    };
  }>;
  groups: string[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
