import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { ISprint } from '../types/Sprint';

const SprintSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    name: { type: String, required: true, trim: true },
    projectId: { type: String, ref: 'Project', required: true, index: true },
    organizationId: { type: String, required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { 
      type: String, 
      enum: ['PLANNED', 'ACTIVE', 'COMPLETED'], 
      default: 'PLANNED',
      index: true 
    },
    goal: { type: String, trim: true },
  },
  { timestamps: true }
);

export const Sprint = mongoose.model<ISprint>('Sprint', SprintSchema);
