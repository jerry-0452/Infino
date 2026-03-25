import api from './api';
import type { BaseResponse, TicketMetadata } from '../types';

export const getMetadata = async (type?: 'PRIORITY' | 'SCOPE'): Promise<TicketMetadata[]> => {
  const params = type ? { type } : {};
  const response = await api.get<BaseResponse<TicketMetadata[]>>('/metadata', { params });
  return (response as any).data;
};

export const createMetadata = async (data: Partial<TicketMetadata>): Promise<TicketMetadata> => {
  const response = await api.post<BaseResponse<TicketMetadata>>('/metadata', data);
  return (response as any).data;
};

export const updateMetadata = async (id: string, data: Partial<TicketMetadata>): Promise<TicketMetadata> => {
  const response = await api.put<BaseResponse<TicketMetadata>>(`/metadata/${id}`, data);
  return (response as any).data;
};

export const deleteMetadata = async (id: string): Promise<void> => {
  await api.delete(`/metadata/${id}`);
};

export const seedMetadata = async (): Promise<void> => {
  await api.post('/metadata/seed');
};
