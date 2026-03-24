import { Request, Response } from 'express';
import { HTTP_STATUS } from '../constants';
import { CustomError } from '../utils/CustomError';
import { sendResponse } from '../utils/response';
import { signupSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } from '../validations';
import {
  registerUserService,
  loginUserService,
  verifyEmailService,
  forgotPasswordService,
  resetPasswordService,
  googleLoginService,
} from '../services/authService';

export const googleLogin = async (req: Request, res: Response) => {
  const { token } = req.body;
  if (!token) throw new CustomError('Google token is required', HTTP_STATUS.BAD_REQUEST);

  const data = await googleLoginService(token);
  sendResponse(res, HTTP_STATUS.OK, true, 'Google login successful', data);
};

export const register = async (req: Request, res: Response) => {
  const { error, value } = signupSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await registerUserService(value);
  sendResponse(res, HTTP_STATUS.CREATED, true, 'User registered successfully. Please verify your email.', data);
};

export const login = async (req: Request, res: Response) => {
  const { error, value } = loginSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  const data = await loginUserService(value);
  sendResponse(res, HTTP_STATUS.OK, true, 'Login successful', data);
};

export const verifyEmail = async (req: Request, res: Response) => {
  const { token } = req.query as { token: string };
  if (!token) throw new CustomError('Verification token is required', HTTP_STATUS.BAD_REQUEST);
  
  await verifyEmailService(token);
  sendResponse(res, HTTP_STATUS.OK, true, 'Email verified successfully');
};

export const forgotPassword = async (req: Request, res: Response) => {
  const { error, value } = forgotPasswordSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  await forgotPasswordService(value.email);
  sendResponse(res, HTTP_STATUS.OK, true, 'Password reset link sent to your business email');
};

export const resetPassword = async (req: Request, res: Response) => {
  const { error, value } = resetPasswordSchema.validate(req.body);
  if (error) throw new CustomError(error.details[0].message, HTTP_STATUS.BAD_REQUEST);

  await resetPasswordService(value.token, value.password);
  sendResponse(res, HTTP_STATUS.OK, true, 'Password reset successful. You can now login.');
};
