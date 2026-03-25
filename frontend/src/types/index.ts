export type Role = 'ADMIN' | 'MEMBER' | 'VIEWER';
export type Priority = string;

export interface TicketMetadata {
  _id: string;
  name: string;
  label: string;
  type: 'PRIORITY' | 'SCOPE' | 'STATUS';
  color?: string;
  icon?: string;
  order: number;
}

export interface BaseResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
}

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  name?: string; 
  email: string;
  memberships: IMembership[];
}

export interface IMembership {
  organizationId: string;
  role: Role;
  designation?: string;
  joinedAt: string;
}

export interface Organization {
  _id: string;
  name: string;
  createdBy: string;
  createdAt: string;
}

export interface TicketColumn {
  _id: string;
  name: string;
  order: number;
  projectId?: string;
  boardId?: string;
  color?: string;
  posX?: number;
  posY?: number;
}

export interface Project {
  _id: string;
  name: string;
  description: string;
  organizationId: string;
}

export interface Board {
  _id: string;
  name: string;
  description?: string;
  color: string;
  projectId: string;
  order: number;
}

export interface TeamEntry {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  designation?: string;
  status: 'ACTIVE' | 'PENDING' | 'ACCEPTED' | 'EXPIRED';
  type: 'MEMBER' | 'INVITE';
  invitedAt?: string;
  expiresAt?: string;
}

export interface IChecklistItem {
  _id: string;
  title: string;
  isDone: boolean;
  order: number;
  assignedTo?: string;
  createdAt?: string;
}

export interface Comment {
  _id: string;
  text: string;
  createdBy: string;
  userName?: string;
  createdAt: string;
}

export interface AssignmentHistory {
  userId: string;
  assignedAt: string;
}

export interface IAttachment {
  _id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  uploadedBy: string;
  createdAt: string;
}

export interface Ticket {
  _id: string;
  title: string;
  description: string;
  priority: Priority;
  projectId: string;
  boardId: string;
  columnId?: string;
  previousColumnId?: string | null;
  status: string;
  attachedFiles?: string[];
  scope: string;
  color?: string;
  activityCount: number;
  assignedUsers: User[];
  checklist: IChecklistItem[];
  attachments?: IAttachment[];
  labels?: string[];
  dueDate?: string;
  expectedDate?: string;
  deletedAt?: string | null;
  deletedBy?: string | null;
  isDeleted?: boolean;
  comments?: Comment[];
  assignmentHistory?: AssignmentHistory[];
  tags: string[];
  updatedAt: string;
  createdAt: string;
}

export interface Notification {
  _id: string;
  userId: string;
  type: 'ASSIGNMENT' | 'STATUS_CHANGE' | 'COMMENT' | 'REMINDER' | 'OVERDUE';
  message: string;
  relatedTicketId?: string;
  isRead: boolean;
  createdAt: string;
}
