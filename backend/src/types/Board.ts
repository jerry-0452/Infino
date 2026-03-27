import { Document } from 'mongoose';

export interface IBoard extends Document<string> {
  _id: string;
  name: string;
  description?: string;
  color: string;
  wallpaperUrl?: string;
  projectId: string;
  organizationId: string;
  createdBy: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}
