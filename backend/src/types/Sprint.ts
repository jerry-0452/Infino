import { Document, Schema } from 'mongoose';

export type SprintStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED';

export interface ISprint extends Document<string> {
  _id: string;
  name: string;
  projectId?: string;
  organizationId: string;
  startDate: Date;
  endDate: Date;
  status: SprintStatus;
  isGlobal?: boolean;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  goal?: string;
  createdAt: Date;
  updatedAt: Date;
}
