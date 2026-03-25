import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { ITicketMetadata } from '../types';

const TicketMetadataSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    name: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: ['PRIORITY', 'SCOPE', 'STATUS'], required: true },
    color: { type: String },
    icon: { type: String },
    order: { type: Number, default: 0 },
    organizationId: { type: String, ref: 'Organization', index: true, required: true },
  },
  { timestamps: true }
);

export const TicketMetadata = mongoose.model<ITicketMetadata>('TicketMetadata', TicketMetadataSchema);
