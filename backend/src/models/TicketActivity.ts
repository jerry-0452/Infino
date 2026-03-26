import mongoose, { Schema, Document } from 'mongoose';

export enum ActivityType {
  TICKET_CREATED = 'TICKET_CREATED',
  STATUS_CHANGED = 'STATUS_CHANGED',
  PRIORITY_CHANGED = 'PRIORITY_CHANGED',
  ASSIGNEE_CHANGED = 'ASSIGNEE_CHANGED',
  ATTACHMENT_ADDED = 'ATTACHMENT_ADDED',
  COMMENT_ADDED = 'COMMENT_ADDED',
  TICKET_REOPENED = 'TICKET_REOPENED',
  TICKET_CLOSED = 'TICKET_CLOSED',
  TICKET_DELETED = 'TICKET_DELETED',
  TICKET_RESTORED = 'TICKET_RESTORED',
  SPRINT_CHANGED = 'SPRINT_CHANGED'
}

export interface ITicketActivity extends Document {
  ticketId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  organizationId: mongoose.Types.ObjectId;
  type: ActivityType;
  details: any; // Context like { oldStatus, newStatus } 
  createdAt: Date;
}

const TicketActivitySchema: Schema = new Schema({
  ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  type: { type: String, enum: Object.values(ActivityType), required: true },
  details: { type: Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now, index: true }
});

export const TicketActivity = mongoose.model<ITicketActivity>('TicketActivity', TicketActivitySchema);
