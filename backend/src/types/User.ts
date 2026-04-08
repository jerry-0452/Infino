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
  createdAt: Date;
  updatedAt: Date;
}
