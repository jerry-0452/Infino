import api from './api';

export const getTickets = (filters: any): Promise<any> => {
  return api.get('/tickets', { params: filters });
};

export const getTicketDetails = (id: string): Promise<any> => {
  return api.get(`/tickets/${id}`);
};

export const createTicket = (data: any): Promise<any> => {
  return api.post('/tickets', data);
};

export const uploadAttachments = async (formData: FormData) => {
  const res = await api.post('/upload/attachments', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  return res;
};

export const updateTicket = (id: string, data: any): Promise<any> => {
  return api.put(`/tickets/${id}`, data);
};

export const updateTicketStatus = (id: string, columnId: string): Promise<any> => {
  return api.put(`/tickets/${id}/status`, { columnId });
};

export const deleteTicket = (id: string): Promise<any> => {
  return api.delete(`/tickets/${id}`);
};

export const getDeletedTickets = (projectId: string): Promise<any> => {
  return api.get('/tickets/deleted/list', { params: { projectId } });
};

export const restoreTicket = (id: string): Promise<any> => {
  return api.post(`/tickets/${id}/restore`);
};

export const permanentlyDeleteTicket = (id: string): Promise<any> => {
  return api.delete(`/tickets/${id}/permanent`);
};

export const reopenTicket = (id: string, data: { reason: string, summary: string, ticketType: string }): Promise<any> => {
  return api.post(`/tickets/${id}/reopen`, data);
};

export const closeTicket = (id: string): Promise<any> => {
  return api.post(`/tickets/${id}/close`);
};

// Checklist
export const addChecklistItem = (ticketId: string, title: string): Promise<any> => {
  return api.post(`/tickets/${ticketId}/checklist`, { title });
};

export const updateChecklistItem = (ticketId: string, itemId: string, data: any): Promise<any> => {
  return api.put(`/tickets/${ticketId}/checklist/${itemId}`, data);
};

export const toggleChecklistItem = (ticketId: string, itemId: string): Promise<any> => {
  return api.patch(`/tickets/${ticketId}/checklist/${itemId}/toggle`);
};

export const deleteChecklistItem = (ticketId: string, itemId: string): Promise<any> => {
  return api.delete(`/tickets/${ticketId}/checklist/${itemId}`);
};

export const reorderChecklist = (ticketId: string, orderedIds: string[]): Promise<any> => {
  return api.patch(`/tickets/${ticketId}/checklist/reorder`, { orderedIds });
};

export const reorderTicketsInColumn = (columnId: string, orderedTicketIds: string[]): Promise<any> => {
  return api.patch(`/tickets/columns/${columnId}/reorder`, { orderedTicketIds });
};

export const addComment = (ticketId: string, text: string, mentions?: string[]): Promise<any> => {
  return api.post(`/tickets/${ticketId}/comments`, { text, mentions });
};

export const deleteComment = (ticketId: string, commentId: string): Promise<any> => {
  return api.delete(`/tickets/${ticketId}/comments/${commentId}`);
};

export const getTicketActivity = (id: string): Promise<any> => {
  return api.get(`/tickets/${id}/activity`);
};
