import api from './api';

export const generateShareLink = (ticketId: string, data: any): Promise<any> => 
  api.post(`/shares/${ticketId}/link`, data);

export const shareByEmail = (ticketId: string, data: any): Promise<any> => 
  api.post(`/shares/${ticketId}/email`, data);

export const getSharedTicket = (token: string): Promise<any> => 
  api.get(`/shares/public/${token}`);

export const revokeShare = (token: string): Promise<any> => 
  api.delete(`/shares/${token}`);
