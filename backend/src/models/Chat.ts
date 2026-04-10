import mongoose, { Schema, Document } from 'mongoose';

export interface IChat extends Document {
  organizationId: string;
  projectId?: string;
  name?: string;
  type: 'DIRECT' | 'GROUP';
  members: string[];
  admin?: string;
  lastMessage?: string;
  lastMessageSenderId?: string; // New
  lastMessageReadBy: string[];   // New
  lastMessageAt?: Date;
  lastMessageIv?: string;
  lastMessageEncrypted?: boolean;
  lastMessageEncryptedKeys?: Map<string, string>;
  avatar?: string;
  createdBy: string;
  deletedFor: string[];
  encryptedGroupKeys?: Map<string, string>;
  groupKeyVersion?: number;
  createdAt: Date;
  updatedAt: Date;
}

const ChatSchema: Schema = new Schema({
  organizationId: { type: String, required: true, index: true },
  projectId: { type: String, ref: 'Project', index: true },
  name: { type: String },
  type: { type: String, enum: ['DIRECT', 'GROUP'], default: 'DIRECT' },
  members: [{ type: String, ref: 'User', index: true }],
  admin: { type: String, ref: 'User' },
  lastMessage: { type: String },
  lastMessageSenderId: { type: String, ref: 'User' },
  lastMessageReadBy: [{ type: String }],
  lastMessageAt: { type: Date },
  lastMessageIv: { type: String },
  lastMessageEncrypted: { type: Boolean, default: false },
  lastMessageEncryptedKeys: { type: Map, of: String },
  avatar: { type: String },
  createdBy: { type: String, ref: 'User', required: true },
  deletedFor: [{ type: String }],
  encryptedGroupKeys: { type: Map, of: String },
  groupKeyVersion: { type: Number, default: 0 }
}, { timestamps: true });

ChatSchema.index({ organizationId: 1, members: 1 });
ChatSchema.index({ type: 1, members: 1 });

export const Chat = mongoose.model<IChat>('Chat', ChatSchema);
