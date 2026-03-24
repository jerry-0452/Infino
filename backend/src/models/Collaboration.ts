import mongoose, { Schema } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

// Label Model
const LabelSchema = new Schema({
  _id: { type: String, default: uuidv4 },
  name: { type: String, required: true },
  color: { type: String, default: '#3b82f6' },
  projectId: { type: String, ref: 'Project', required: true, index: true },
  organizationId: { type: String, required: true, index: true },
});
export const Label = mongoose.model('Label', LabelSchema);

// Comment Model
const CommentSchema = new Schema({
  _id: { type: String, default: uuidv4 },
  ticketId: { type: String, ref: 'Ticket', required: true, index: true },
  userId: { type: String, ref: 'User', required: true },
  content: { type: String, required: true },
  mentions: [{ type: String, ref: 'User' }],
  isEdited: { type: Boolean, default: false },
}, { timestamps: true });
export const Comment = mongoose.model('Comment', CommentSchema);

// Dependency Model
const DependencySchema = new Schema({
  _id: { type: String, default: uuidv4 },
  ticketId: { type: String, ref: 'Ticket', required: true, index: true },
  dependsOnTicketId: { type: String, ref: 'Ticket', required: true, index: true },
  type: { type: String, enum: ['BLOCKED_BY', 'BLOCKS'], default: 'BLOCKED_BY' },
}, { timestamps: { createdAt: true, updatedAt: false } });
export const Dependency = mongoose.model('Dependency', DependencySchema);

// SavedFilter Model
const SavedFilterSchema = new Schema({
  _id: { type: String, default: uuidv4 },
  userId: { type: String, ref: 'User', required: true },
  name: { type: String, required: true },
  projectId: { type: String, ref: 'Project' },
  filterConfig: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true });
export const SavedFilter = mongoose.model('SavedFilter', SavedFilterSchema);
