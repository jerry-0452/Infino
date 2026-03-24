import mongoose, { Schema, Document } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

export interface IEmailToken extends Document<string> {
  _id: string;
  userId: string;
  token: string;
  type: 'verify' | 'reset';
  expiresAt: Date;
}

const EmailTokenSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    userId: { type: String, ref: 'User', required: true },
    token: { type: String, required: true, unique: true },
    type: { type: String, enum: ['verify', 'reset'], required: true },
    expiresAt: { type: Date, required: true, expires: 0 }, // TTL Index: deletes document at expiresAt
  },
  { timestamps: true }
);

export const EmailToken = mongoose.model<IEmailToken>('EmailToken', EmailTokenSchema);
