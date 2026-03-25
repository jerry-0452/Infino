import { Document } from 'mongoose';

export interface IInvite extends Document<string> {
  _id: string;
  email: string;
  organizationId: string;
  role: 'ADMIN' | 'MEMBER' | 'VIEWER';
  designation: string;
  token: string;
  isUsed: boolean;
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED';
  invitedBy?: string;
  acceptedAt?: Date | null;
  expiresAt: Date;
  createdAt: Date;
}

export interface IEmailToken extends Document<string> {
  _id: string;
  userId: string;
  token: string;
  type: 'verify' | 'reset';
  expiresAt: Date;
  createdAt: Date;
}
