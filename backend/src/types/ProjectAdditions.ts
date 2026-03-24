import { Document, Schema } from 'mongoose';

export interface IComment extends Document {
  ticketId: string;
  userId: string;
  content: string;
  mentions: string[]; // user IDs
  isEdited: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ILabel extends Document {
  name: string;
  color: string;
  projectId: string;
  organizationId: string;
}

export interface IDependency extends Document {
  ticketId: string;
  dependsOnTicketId: string;
  type: 'BLOCKED_BY' | 'BLOCKS';
  createdAt: Date;
}

export interface ISavedFilter extends Document {
  userId: string;
  name: string;
  projectId?: string;
  filterConfig: any; // JSON object for filters
  createdAt: Date;
}
