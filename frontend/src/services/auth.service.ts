import api from './api';

export const loginUser = (data: any): Promise<any> => api.post('/auth/login', data);
export const registerUser = (data: any): Promise<any> => api.post('/auth/register', data);
export const verifyEmail = (token: string): Promise<any> => api.get(`/auth/verify-email?token=${token}`);
export const forgotPassword = (email: string): Promise<any> => api.post('/auth/forgot-password', { email });
export const resetPassword = (token: string, password: string): Promise<any> =>
  api.post('/auth/reset-password', { token, password });
export const googleLogin = (token: string): Promise<any> => api.post('/auth/google', { token });
