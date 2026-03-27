import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { ITicketColumn } from '../types';

const TicketColumnSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    name: { type: String, required: true },
    order: { type: Number, required: true },
    color: { type: String, default: '#005bc4' },
    posX: { type: Number },
    posY: { type: Number },
    width: { type: Number },
    height: { type: Number },
    projectId: { type: String, ref: 'Project', index: true },
    boardId: { type: String, ref: 'Board', index: true },
    organizationId: { type: String, ref: 'Organization', index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const TicketColumn = mongoose.model<ITicketColumn>('TicketColumn', TicketColumnSchema);
