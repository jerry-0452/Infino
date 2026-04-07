import { Document } from 'mongoose';

export interface ITicketColumn extends Document<string> {
  _id: string;
  name: string;
  order: number;
  color?: string;
  posX?: number;
  posY?: number;
  width?: number;
  height?: number;
  projectId: string;
  boardId: string;
  organizationId: string;
  createdAt: Date;
}

export interface ITicketMetadata extends Document<string> {
  _id: string;
  name: string; // Identifier like "HIGH"
  label: string; // Display name like "High"
  type: 'PRIORITY' | 'SCOPE' | 'STATUS';
  color?: string;
  icon?: string;
  order: number;
  organizationId: string;
}

export interface IChecklistItem {
  _id: string;
  title: string;
  isDone: boolean;
  order: number;
  assignedTo?: string; // User ID
  createdAt: Date;
}

export interface IComment {
  _id: string;
  text: string;
  createdBy: string; // User ID
  userName?: string; // Denormalized for display speed
  createdAt: Date;
}

export interface IAssignmentRecord {
  userId: string;
  assignedAt: Date;
}

export interface IAttachment {
  _id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  uploadedBy: string;
  createdAt: Date;
}

export interface ITicket extends Document<string> {
  _id: string;
  title: string;
  description?: string;
  priority: string;
  scope: string;
  projectId: string;
  boardId: string;
  organizationId: string;
  columnId: string;
  createdBy: string;
  assignedUsers: string[];
  dueDate?: Date;
  expectedDate?: Date;
  status: string;
  color?: string;
  checklist: IChecklistItem[];
  attachments: IAttachment[];
  attachedFiles?: string[];
  tags: string[];
  activityCount: number;
  order: number;
  estimatedTime?: number;
  actualTime?: number;
  sprintId?: string | null;
  backlogReason?: string | null;
  backlogSummary?: string | null;
  parentTicketId?: string | null; 
  isSubtask: boolean;
  labels: string[]; // Label IDs
  comments: IComment[];
  assignmentHistory: IAssignmentRecord[];
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: string | null;
  previousColumnId?: string | null;
  reopenedCount: number;
  closedAt?: Date | null;
  lastReopenedAt?: Date | null;
  lastReopenedReason?: string | null;
  lastReopenedSummary?: string | null;
  ticketType: 'TASK' | 'BUG' | 'ISSUE';
  createdAt: Date;
  updatedAt: Date;
}
