import { Document, Schema } from 'mongoose';

export type NotificationType = 
  | 'MENTION' 
  | 'ASSIGNMENT' 
  | 'CHECKLIST_ASSIGNMENT'
  | 'STATUS_CHANGE' 
  | 'COMMENT'
  | 'DUE_SOON' 
  | 'DEPENDENCY_BLOCKED' 
  | 'SPRINT_STARTED' 
  | 'SPRINT_COMPLETED'
  | 'TICKET_ADDED_TO_SPRINT'
  | 'TICKET_REMOVED_FROM_SPRINT';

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
