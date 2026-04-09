import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { ITicket } from '../types';

const TicketSchema = new Schema(
  {
    _id: { type: String, default: uuidv4 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true },
    priority: { 
      type: String, 
      default: 'MEDIUM',
      index: true 
    },
    projectId: { type: String, ref: 'Project', required: true, index: true },
    boardId: { type: String, ref: 'Board', required: true, index: true },
    organizationId: { type: String, ref: 'Organization', required: true, index: true },
    columnId: { type: String, ref: 'TicketColumn', required: true, index: true },
    createdBy: { type: String, ref: 'User', required: true },
    assignedUsers: [{ type: String, ref: 'User', index: true }],
    dueDate: { type: Date, index: true },
    expectedDate: { type: Date, index: true },
    status: { type: String, required: true, default: 'TO DO', index: true },
    color: { type: String, default: '' },
    scope: { 
      type: String, 
      default: 'OTHER',
      index: true 
    },
    checklist: [
      {
        _id: { type: String, default: uuidv4 },
        title: { type: String, required: true, trim: true },
        isDone: { type: Boolean, default: false },
        assignedTo: { type: String, ref: 'User' },
        assignedUsers: [{ type: String, ref: 'User' }],
        order: { type: Number, default: 0 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    attachments: [
      {
        _id: { type: String, default: uuidv4 },
        fileName: String,
        fileUrl: String,
        fileType: String,
        uploadedBy: { type: String, ref: 'User' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    attachedFiles: [{ type: String }],
    tags: [{ type: String }],
    labels: [{ type: String, index: true }], // References Label IDs
    sprintId: { type: String, ref: 'Sprint', index: true, default: null },
    backlogReason: { type: String, default: null, index: true },
    backlogSummary: { type: String, default: null },
    parentTicketId: { type: String, ref: 'Ticket', index: true, default: null },
    isSubtask: { type: Boolean, default: false },
    activityCount: { type: Number, default: 0 },
    order: { type: Number, default: 0 }, // position within column for drag-drop reorder
    estimatedTime: { type: Number, default: 0 }, // in minutes
    actualTime: { type: Number, default: 0 }, // in minutes
    assignmentHistory: [
      {
        userId: { type: String, ref: 'User' },
        assignedAt: { type: Date, default: Date.now }
      }
    ],
    comments: [
      {
        _id: { type: String, default: uuidv4 },
        text: { type: String, required: true },
        createdBy: { type: String, ref: 'User', required: true },
        userName: { type: String }, // Denormalized for display speed
        createdAt: { type: Date, default: Date.now },
      },
    ],
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: String, ref: 'User', default: null },
    previousColumnId: { type: String, ref: 'TicketColumn', default: null },
    reopenedCount: { type: Number, default: 0 },
    closedAt: { type: Date, default: null },
    lastReopenedAt: { type: Date, default: null },
    lastReopenedReason: { type: String, default: null },
    lastReopenedSummary: { type: String, default: null },
    ticketType: { type: String, enum: ['TASK', 'BUG', 'ISSUE'], default: 'TASK', index: true },
  },
  { timestamps: true }
);

// TTL Index for deleted tickets after 25 days
TicketSchema.index(
  { deletedAt: 1 }, 
  { 
    expireAfterSeconds: 25 * 24 * 60 * 60, // 25 days
    partialFilterExpression: { isDeleted: true }
  }
);

TicketSchema.index({ organizationId: 1, isDeleted: 1, order: 1, createdAt: -1 });
TicketSchema.index({ projectId: 1, boardId: 1 });

export const Ticket = mongoose.model<ITicket>('Ticket', TicketSchema);
