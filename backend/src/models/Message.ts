import mongoose, { Schema, Document } from 'mongoose';

export interface IMessage extends Document {
  chatId: string;
  senderId: string;
  senderName: string;
  message: string;
  type: 'TEXT' | 'IMAGE' | 'VIDEO' | 'GIF' | 'FILE' | 'CALL';
  mediaUrl?: string;
  fileName?: string;
  fileSize?: number;
  callData?: {
    type: 'voice' | 'video';
    status: 'started' | 'missed' | 'ended' | 'declined';
    duration?: number;
    participants?: string[];
  };
  tags?: string[];
  links?: { title: string, url: string }[];
  replyTo?: string;
  replyToContext?: {
    senderName: string;
    message: string;
    iv?: string;
    encryptedKey?: string;
  };
  tempId?: string;
  isEdited: boolean;
  isDeleted: boolean;
  deletedFor: string[];
  encrypted: boolean;
  iv?: string;
  encryptedKeys?: Map<string, string>;
  readBy: string[];
  emailSent?: boolean;
  createdAt: Date;
}

const MAX_WORDS = 10000;

const MessageSchema: Schema = new Schema({
  chatId: { type: String, ref: 'Chat', required: true, index: true },
  senderId: { type: String, ref: 'User', required: true, index: true },
  senderName: { type: String, required: true },
  message: { type: String, validate: {
    validator: function(v: string) {
      if (!v) return true;
      return v.split(/\s+/).filter(Boolean).length <= MAX_WORDS;
    },
    message: `Message exceeds maximum of ${MAX_WORDS} words`
  }},
  type: { type: String, enum: ['TEXT', 'IMAGE', 'VIDEO', 'GIF', 'FILE', 'CALL'], default: 'TEXT' },
  mediaUrl: { type: String },
  fileName: { type: String },
  fileSize: { type: Number, max: 5 * 1024 * 1024 },
  callData: {
    type: { type: String, enum: ['voice', 'video'] },
    status: { type: String, enum: ['started', 'missed', 'ended', 'declined'] },
    duration: { type: Number },
    participants: [{ type: String }]
  },
  tags: [{ type: String }],
  links: [{
    title: { type: String },
    url: { type: String }
  }],
  replyTo: { type: String, ref: 'Message', index: true },
  replyToContext: {
    senderName: { type: String },
    message: { type: String },
    iv: { type: String },
    encryptedKey: { type: String }
  },
  tempId: { type: String, index: true },
  isEdited: { type: Boolean, default: false },
  isDeleted: { type: Boolean, default: false },
  deletedFor: [{ type: String }],
  readBy: [{ type: String }],
  encrypted: { type: Boolean, default: false },
  iv: { type: String },
  encryptedKeys: { type: Map, of: String },
  emailSent: { type: Boolean, default: false }
}, { timestamps: true });

MessageSchema.index({ chatId: 1, createdAt: -1 });
MessageSchema.index({ createdAt: 1 });
MessageSchema.index({ senderId: 1, isDeleted: 1 });

export const Message = mongoose.model<IMessage>('Message', MessageSchema);
