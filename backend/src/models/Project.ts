import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { IProject } from '../types';

const ProjectSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    organizationId: { type: String, ref: 'Organization', required: true, index: true },
    members: [
      {
        userId: { type: String, ref: 'User' },
        permissions: {
          canViewTickets: { type: Boolean, default: true },
          canCreateTickets: { type: Boolean, default: true },
          canEditTickets: { type: Boolean, default: true },
          canDeleteTickets: { type: Boolean, default: false },
          canAssignTickets: { type: Boolean, default: true },
          canManageMetadata: { type: Boolean, default: false },
          canInviteMembers: { type: Boolean, default: false },
        },
      },
    ],
    groups: [{ type: String, ref: 'Group' }], // Group-based access
    status: { type: String, enum: ['ACTIVE', 'CLOSED'], default: 'ACTIVE' },
    createdBy: { type: String, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const Project = mongoose.model<IProject>('Project', ProjectSchema);
