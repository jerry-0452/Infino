import mongoose, { Schema, Document } from 'mongoose';

export interface IMessage extends Document {
  chatId: string;
  senderId: string;
  senderName: string;
  message: string;
  type: 'TEXT' | 'IMAGE' | 'VIDEO' | 'GIF' | 'FILE';
  mediaUrl?: string;
  fileSize?: number;
  tags?: string[]; // Mentioned user IDs
  links?: { title: string, url: string }[]; // Mentioned tickets or tasks
  replyTo?: string; // Message ID
  isEdited: boolean;
  isDeleted: boolean;
  createdAt: Date;
}

const MessageSchema: Schema = new Schema({
  chatId: { type: Schema.Types.ObjectId, ref: 'Chat', required: true, index: true },
  senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  senderName: { type: String, required: true },
  message: { type: String },
  type: { type: String, enum: ['TEXT', 'IMAGE', 'VIDEO', 'GIF', 'FILE'], default: 'TEXT' },
  mediaUrl: { type: String },
  fileSize: { type: Number },
  tags: [{ type: String }], // User names or IDs
  links: [{
    title: { type: String },
    url: { type: String }
  }],
  replyTo: { type: Schema.Types.ObjectId, ref: 'Message' },
  tempId: { type: String, index: true },
  isEdited: { type: Boolean, default: false },
  isDeleted: { type: Boolean, default: false }
}, { timestamps: true });

// Index for efficient querying by chat and time (Core Requirement #4)
MessageSchema.index({ chatId: 1, createdAt: -1 });

export const Message = mongoose.model<IMessage>('Message', MessageSchema);
