import { Document } from 'mongoose';

export interface IOrganization extends Document<string> {
  _id: string;
  name: string;
  domain?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
