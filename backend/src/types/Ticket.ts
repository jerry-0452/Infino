import { Document } from 'mongoose';

export interface ITicketColumn extends Document<string> {
  _id: string;
  name: string;
  order: number;
  color?: string;
  posX?: number;
  posY?: number;
  projectId: string;
  boardId: string;
  organizationId: string;
  createdAt: Date;
}

export interface IChecklistItem {
  _id: string;
  title: string;
  isDone: boolean;
  order: number;
  assignedTo?: string; // User ID
  createdAt: Date;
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
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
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
  tags: string[];
  activityCount: number;
  estimatedTime?: number;
  actualTime?: number;
  sprintId?: string | null;
  parentTicketId?: string | null; 
  isSubtask: boolean;
  labels: string[]; // Label IDs
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: string | null;
  previousColumnId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
