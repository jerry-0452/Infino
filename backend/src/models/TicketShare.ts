import { Schema, model, Document } from 'mongoose';

export interface ITicketShare extends Document {
  ticketId: string;
  token: string;
  permission: 'VIEW' | 'EDIT';
  expiresAt: Date;
  createdBy: string;
  isActive: boolean;
  accessCount: number;
  lastAccessedAt?: Date;
  selectionConfig?: {
    mode: 'FULL' | 'PARTIAL' | 'CHECKLIST';
    includeDescription?: boolean;
    selectedChecklistItems?: string[]; // IDs of checklist items
  };
}

const ticketShareSchema = new Schema<ITicketShare>({
  ticketId: { type: String, ref: 'Ticket', required: true, index: true },
  token: { type: String, required: true, unique: true, index: true },
  permission: { type: String, enum: ['VIEW', 'EDIT'], default: 'VIEW' },
  expiresAt: { type: Date, required: true },
  createdBy: { type: String, ref: 'User', required: true },
  isActive: { type: Boolean, default: true },
  accessCount: { type: Number, default: 0 },
  lastAccessedAt: { type: Date },
  selectionConfig: {
    mode: { type: String, enum: ['FULL', 'PARTIAL', 'CHECKLIST'], default: 'FULL' },
    includeDescription: { type: Boolean, default: true },
    selectedChecklistItems: [{ type: String }]
  }
}, { timestamps: true });

export const TicketShare = model<ITicketShare>('TicketShare', ticketShareSchema);
