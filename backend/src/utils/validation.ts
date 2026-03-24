import { User } from '../models/User';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

const BLOCKED_DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com'];

export const isBusinessEmail = (email: string): boolean => {
  const domain = email.split('@')[1];
  return domain ? !BLOCKED_DOMAINS.includes(domain.toLowerCase()) : false;
};

export const validatePasswordStrength = (password: string): void => {
  if (password.length < 8) {
    throw new CustomError('Password must be at least 8 characters', HTTP_STATUS.BAD_REQUEST);
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    throw new CustomError('Password must contain at least 1 special character', HTTP_STATUS.BAD_REQUEST);
  }
};

export const checkEmailUnique = async (email: string): Promise<void> => {
  const existing = await User.findOne({ email });
  if (existing) throw new CustomError('Email already registered', HTTP_STATUS.BAD_REQUEST);
};
