import { Document } from 'mongoose';

export type Role = 'ADMIN' | 'MEMBER' | 'VIEWER';

export interface IMembership {
  organizationId: string;
  role: Role;
  designation?: string;
  joinedAt: Date;
}

export interface IUser extends Document<string> {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  password?: string;
  isVerified: any;
  memberships: IMembership[];
  avatarUrl?: string;
  publicKey?: string;
  privateKey?: string;
  encryptedPrivateKey?: string;
  chatKeySalt?: string;
  isOnline: boolean;
  lastActive: Date;
  lastChatEmailsTracker?: Date[];
  preferences: {
    theme: string;
    language: string;
    notifications: boolean;
    mutedChats: string[];
  };
  customStatus: {
    type: 'NONE' | 'DND' | 'BUSY' | 'LEAVE';
    message?: string;
    until?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}
