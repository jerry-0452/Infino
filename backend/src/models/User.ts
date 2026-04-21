import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { IUser } from '../types';

const UserSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    password: { type: String, required: true },
    isVerified: { type: Schema.Types.Mixed, default: false },
    memberships: [
      {
        organizationId: { type: String, ref: 'Organization' },
        role: { type: String, enum: ['ADMIN', 'MEMBER', 'VIEWER'], required: true },
        designation: { type: String },
        joinedAt: { type: Date, default: Date.now },
      },
    ],
    avatarUrl: { type: String },
    publicKey: { type: String }, // RSA Public Key (synced)
    privateKey: { type: String }, // RSA Private Key (raw base64 for server-side management)
    encryptedPrivateKey: { type: String }, // RSA Private Key (legacy or sync fallback)
    chatKeySalt: { type: String }, // Per-user salt for KDF
    lastActive: { type: Date, default: Date.now },
    isOnline: { type: Boolean, default: false },
    lastChatEmailsTracker: [{ type: Date }],
    preferences: {
      theme: { 
        type: String, 
        enum: ['light', 'dark', 'nord', 'dracula', 'solarized', 'oceanic', 'synthwave', 'high_contrast'], 
        default: 'light' 
      },
      language: { type: String, default: 'en' },
      notifications: { type: Boolean, default: true },
      mutedChats: [{ type: String }]
    },
    customStatus: {
      type: { type: String, enum: ['NONE', 'DND', 'BUSY', 'LEAVE'], default: 'NONE' },
      message: { type: String },
      until: { type: Date }
    }
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
