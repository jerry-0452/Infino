import { Document, Schema } from 'mongoose';

export type NotificationType = 
  | 'MENTION' 
  | 'ASSIGNMENT' 
  | 'STATUS_CHANGE' 
  | 'DUE_SOON' 
  | 'DEPENDENCY_BLOCKED' 
  | 'SPRINT_STARTED' 
  | 'SPRINT_COMPLETED';

export interface INotification extends Document {
  recipientId: string;
  senderId?: string;
  organizationId: string;
  projectId?: string;
  ticketId?: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  link?: string;
  createdAt: Date;
}
