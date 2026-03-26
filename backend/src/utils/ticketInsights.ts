import type { ITicket } from '../types';
import type { ISprint } from '../types/Sprint';

export type BacklogReasonCode =
  | 'REOPENED_AFTER_RELEASE'
  | 'REMOVED_FROM_SPRINT'
  | 'OVERDUE_PENDING'
  | 'PENDING_PLANNING'
  | 'CARRY_FORWARD';

export interface BacklogInsight {
  isInBacklog: boolean;
  code: BacklogReasonCode | null;
  label: string | null;
  summary: string | null;
  status: string | null;
}

const normalizeStatus = (value?: string | null) =>
  (value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

export const isDoneWorkflowStatus = (status?: string | null) => {
  const normalized = normalizeStatus(status);
  return ['done', 'completed', 'closed', 'resolved', 'live', 'deployed'].includes(normalized);
};

export const isInProgressWorkflowStatus = (status?: string | null) => {
  const normalized = normalizeStatus(status);
  return ['inprogress', 'progress', 'doing', 'qa', 'review', 'testing'].includes(normalized);
};

export const getSuggestedPriority = (ticket: Pick<ITicket, 'dueDate' | 'ticketType' | 'reopenedCount' | 'status'>) => {
  if (ticket.ticketType === 'BUG') return 'CRITICAL';
  if (!isDoneWorkflowStatus(ticket.status) && ticket.dueDate && new Date(ticket.dueDate) < new Date()) return 'HIGH';
  if ((ticket.reopenedCount || 0) > 0) return 'HIGH';
  return null;
};

export const getBacklogInsight = (
  ticket: Pick<
    ITicket,
    'status' | 'sprintId' | 'dueDate' | 'ticketType' | 'reopenedCount' | 'backlogReason' | 'backlogSummary'
  >,
  sprintMap: Map<string, Pick<ISprint, '_id' | 'status'>> = new Map()
): BacklogInsight => {
  if (isDoneWorkflowStatus(ticket.status)) {
    return { isInBacklog: false, code: null, label: null, summary: null, status: ticket.status || null };
  }

  const relatedSprint = ticket.sprintId ? sprintMap.get(String(ticket.sprintId)) : null;
  const isOverdue = Boolean(ticket.dueDate && new Date(ticket.dueDate) < new Date());
  const normalizedBacklogReason = (ticket.backlogReason || '').trim().toUpperCase();

  if (normalizedBacklogReason === 'REOPENED_AFTER_RELEASE' || normalizeStatus(ticket.status) === 'reopened' || (ticket.reopenedCount || 0) > 0) {
    return {
      isInBacklog: true,
      code: 'REOPENED_AFTER_RELEASE',
      label: 'Reopened After Live',
      summary:
        ticket.backlogSummary ||
        `Ticket was reopened after release as a ${String(ticket.ticketType || 'BUG').toLowerCase()}.`,
      status: ticket.status || null,
    };
  }

  if (normalizedBacklogReason === 'REMOVED_FROM_SPRINT') {
    return {
      isInBacklog: true,
      code: 'REMOVED_FROM_SPRINT',
      label: 'Removed From Sprint',
      summary: ticket.backlogSummary || 'Ticket was removed from sprint scope and sent back to backlog.',
      status: ticket.status || null,
    };
  }

  if (relatedSprint?.status === 'COMPLETED') {
    return {
      isInBacklog: true,
      code: 'CARRY_FORWARD',
      label: 'Carry Forward',
      summary: ticket.backlogSummary || 'Previous sprint finished, but this ticket is still incomplete.',
      status: ticket.status || null,
    };
  }

  if (!ticket.sprintId && isOverdue) {
    return {
      isInBacklog: true,
      code: 'OVERDUE_PENDING',
      label: 'Overdue Pending',
      summary: ticket.backlogSummary || 'Due date passed while the ticket is still pending outside a sprint.',
      status: ticket.status || null,
    };
  }

  if (!ticket.sprintId) {
    return {
      isInBacklog: true,
      code: 'PENDING_PLANNING',
      label: 'Pending Planning',
      summary: ticket.backlogSummary || `Ticket is pending in ${ticket.status || 'To Do'} and not assigned to any sprint yet.`,
      status: ticket.status || null,
    };
  }

  return { isInBacklog: false, code: null, label: null, summary: null, status: ticket.status || null };
};
