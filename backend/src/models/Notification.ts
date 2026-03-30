import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { INotification } from '../types/Notification';

const NotificationSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    recipientId: { type: String, ref: 'User', required: true, index: true },
    senderId: { type: String, ref: 'User' },
    organizationId: { type: String, required: true, index: true },
    projectId: { type: String, ref: 'Project' },
    ticketId: { type: String, ref: 'Ticket' },
    type: { 
      type: String, 
      required: true,
      enum: ['MENTION', 'ASSIGNMENT', 'CHECKLIST_ASSIGNMENT', 'STATUS_CHANGE', 'COMMENT', 'DUE_SOON', 'DEPENDENCY_BLOCKED', 'SPRINT_STARTED', 'SPRINT_COMPLETED', 'TICKET_ADDED_TO_SPRINT', 'TICKET_REMOVED_FROM_SPRINT']
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    link: String,
  },
  { timestamps: true }
);

// Auto-delete notifications after 7 days
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);
