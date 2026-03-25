import api from './api';

export const updateProfile = (data: { firstName?: string; lastName?: string }): Promise<any> =>
  api.patch('/users/profile', data);

export const updatePassword = (data: any): Promise<any> =>
  api.patch('/users/password', data);
