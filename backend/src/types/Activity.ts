import { Document } from 'mongoose';

export interface IActivityLog extends Document<string> {
  _id: string;
  organizationId: string;
  projectId?: string;
  ticketId?: string;
  userId: string;
  action: string;
  entityType: 'TICKET' | 'SPRINT' | 'PROJECT' | 'COMMENT';
  previousValue?: any;
  newValue?: any;
  metadata?: Record<string, any>;
  createdAt: Date;
}
