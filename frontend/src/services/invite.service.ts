import api from './api';

export const getInviteInfo = (token: string): Promise<any> => 
  api.get(`/organizations/invite-info?token=${token}`);

export const acceptInvite = (
  token: string, 
  firstName: string, 
  lastName: string, 
  password: string
): Promise<any> => 
  api.post('/organizations/accept-invite', { token, firstName, lastName, password });

export const sendInvite = (email: string, role: string, designation: string): Promise<any> => 
  api.post('/organizations/invite', { email, role, designation });

export const getOrganizationInvites = (): Promise<any> =>
  api.get('/organizations/invites');
