import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { IActivityLog } from '../types/Activity';

const ActivityLogSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    organizationId: { type: String, required: true, index: true },
    projectId: { type: String, ref: 'Project', index: true },
    ticketId: { type: String, ref: 'Ticket', index: true },
    userId: { type: String, ref: 'User', required: true },
    action: { type: String, required: true },
    entityType: { type: String, enum: ['TICKET', 'SPRINT', 'PROJECT', 'COMMENT'], required: true },
    previousValue: Schema.Types.Mixed,
    newValue: Schema.Types.Mixed,
    metadata: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const ActivityLog = mongoose.model<IActivityLog>('ActivityLog', ActivityLogSchema);
