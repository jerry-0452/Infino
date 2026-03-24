import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { IGroup } from '../types';

const GroupSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    name: { type: String, required: true },
    organizationId: { type: String, ref: 'Organization', required: true },
    members: [{ type: String, ref: 'User' }],
    permissions: {
      canViewProject: { type: Boolean, default: true },
      canCreateTicket: { type: Boolean, default: true },
      canEditTicket: { type: Boolean, default: true },
      canDeleteTicket: { type: Boolean, default: false },
      canAssignUsers: { type: Boolean, default: true },
      canChangeStatus: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export const Group = mongoose.model<IGroup>('Group', GroupSchema);
