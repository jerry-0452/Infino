import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { IInvite } from '../types';

const InviteSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    organizationId: { type: String, ref: 'Organization', required: true },
    role: { type: String, enum: ['ADMIN', 'MEMBER', 'VIEWER'], default: 'MEMBER' },
    designation: { type: String, required: true },
    token: { type: String, required: true, unique: true },
    isUsed: { type: Boolean, default: false },
    status: { type: String, enum: ['PENDING', 'ACCEPTED', 'EXPIRED'], default: 'PENDING', index: true },
    invitedBy: { type: String, ref: 'User' },
    acceptedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export const Invite = mongoose.model<IInvite>('Invite', InviteSchema);
