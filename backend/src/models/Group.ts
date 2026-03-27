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
      canViewTickets: { type: Boolean, default: true },
      canCreateTickets: { type: Boolean, default: true },
      canEditTickets: { type: Boolean, default: true },
      canDeleteTickets: { type: Boolean, default: false },
      canAssignTickets: { type: Boolean, default: true },
      canManageMetadata: { type: Boolean, default: true },
      canInviteMembers: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

export const Group = mongoose.model<IGroup>('Group', GroupSchema);
