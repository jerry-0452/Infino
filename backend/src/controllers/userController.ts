import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { HTTP_STATUS } from '../constants';
import { CustomError } from '../utils/CustomError';
import { sendResponse } from '../utils/response';
import { AuthRequest } from '../middlewares/auth';
import { validatePasswordStrength } from '../utils/validation';

export const updateProfile = async (req: AuthRequest, res: Response) => {
  const { firstName, lastName } = req.body;
  const userId = req.user?.userId;

  if (!userId) throw new CustomError('User not found in session', HTTP_STATUS.UNAUTHORIZED);

  const update: any = {};
  if (firstName) update.firstName = firstName;
  if (lastName) update.lastName = lastName;

  const user = await User.findByIdAndUpdate(userId, update, { new: true }).select('-password');
  
  sendResponse(res, HTTP_STATUS.OK, true, 'Profile updated successfully', user);
};

export const updatePassword = async (req: AuthRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user?.userId;

  if (!userId) throw new CustomError('User not found in session', HTTP_STATUS.UNAUTHORIZED);

  const user = await User.findById(userId);
  if (!user || !user.password) throw new CustomError('User not found or password not set', HTTP_STATUS.NOT_FOUND);

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) throw new CustomError('Current password is incorrect', HTTP_STATUS.BAD_REQUEST);

  validatePasswordStrength(newPassword);

  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);
  await user.save();

  sendResponse(res, HTTP_STATUS.OK, true, 'Password updated successfully');
};

export const updateAvatar = async (req: AuthRequest, res: Response) => {
  const { avatarUrl } = req.body;
  const userId = req.user?.userId;

  if (!userId) throw new CustomError('User not found in session', HTTP_STATUS.UNAUTHORIZED);

  const user = await User.findByIdAndUpdate(userId, { avatarUrl }, { new: true }).select('-password');
  
  sendResponse(res, HTTP_STATUS.OK, true, 'Avatar updated successfully', user);
};

export const updateStatus = async (req: AuthRequest, res: Response) => {
  const { type, message, until } = req.body;
  const userId = req.user?.userId;

  if (!userId) throw new CustomError('User not found in session', HTTP_STATUS.UNAUTHORIZED);

  const user = await User.findById(userId);
  if (!user) throw new CustomError('User not found', HTTP_STATUS.NOT_FOUND);

  user.customStatus = {
    type: type || 'NONE',
    message,
    until: until ? new Date(until) : undefined
  };

  await user.save();
  sendResponse(res, HTTP_STATUS.OK, true, 'Status updated successfully', user.customStatus);
};
