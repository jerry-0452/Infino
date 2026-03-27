import api from './api';

export const createOrganization = (data: { name: string }): Promise<any> => api.post('/organizations', data);
export const getMyOrganizations = (): Promise<any> => api.get('/organizations');
export const inviteMember = (data: { email: string; role: string }): Promise<any> => api.post('/organizations/invite', data);
export const acceptInvite = (data: any): Promise<any> => api.post('/organizations/accept-invite', data);
export const getInviteInfo = (token: string): Promise<any> => api.get(`/organizations/invite-info?token=${token}`);
export const getMembers = (search?: string): Promise<any> => 
  api.get(`/organizations/members${search ? `?search=${encodeURIComponent(search)}` : ''}`);
export const getInvites = (): Promise<any> => api.get('/organizations/invites');
export const removeMember = (userId: string): Promise<any> => api.delete(`/organizations/members/${userId}`);
export const updateMemberRole = (userId: string, data: { role: string; designation?: string; type: 'MEMBER' | 'INVITE' }): Promise<any> =>
  api.put(`/organizations/members/${userId}`, data);
