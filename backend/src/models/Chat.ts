import mongoose, { Schema, Document } from 'mongoose';

export interface IChat extends Document {
  organizationId: string;
  projectId?: string; // Optional: Chat linked to a project squad
  name?: string; // Optional: Group name
  type: 'DIRECT' | 'GROUP';
  members: string[]; // User IDs
  lastMessage?: string;
  avatar?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const ChatSchema: Schema = new Schema({
  organizationId: { type: String, required: true, index: true },
  projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
  name: { type: String },
  type: { type: String, enum: ['DIRECT', 'GROUP'], default: 'DIRECT' },
  members: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
  lastMessage: { type: String },
  avatar: { type: String },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

export const Chat = mongoose.model<IChat>('Chat', ChatSchema);
