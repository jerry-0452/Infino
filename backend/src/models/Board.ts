import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { IBoard } from '../types';

const BoardSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    color: { type: String, default: '#6d4aa2' },
    wallpaperUrl: { type: String, default: '' },
    projectId: { type: String, ref: 'Project', required: true, index: true },
    organizationId: { type: String, ref: 'Organization', required: true, index: true },
    createdBy: { type: String, ref: 'User', required: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

export const Board = mongoose.model<IBoard>('Board', BoardSchema);
