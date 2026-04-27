import { User } from '../models/User';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';

const PUBLIC_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'aol.com',
  'gmx.com',
  'yandex.com',
  'mail.com',
  'zoho.com'
]);

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  'guerrillamail.com',
  'mailinator.com',
  'tempmail.com',
  'yopmail.com',
  'sharklasers.com',
  'trashmail.com',
  'dispostable.com',
  'getnada.com',
  'throwawaymail.com',
  'fakeinbox.com'
]);

const DISPOSABLE_DOMAIN_PATTERNS = [
  /^temp-mail\./,
  /^guerrillamail\./,
  /^mailinator\./,
  /^10minutemail\./,
  /^yopmail\./
];

const getDomainFromEmail = (email: string): string | null => {
  const domain = email?.split('@')[1]?.trim().toLowerCase();
  if (!domain || !domain.includes('.')) return null;
  return domain;
};

export const isBusinessEmail = (email: string): boolean => {
  const domain = getDomainFromEmail(email);
  if (!domain) return false;
  if (PUBLIC_EMAIL_DOMAINS.has(domain)) return false;
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return false;
  if (DISPOSABLE_DOMAIN_PATTERNS.some((pattern) => pattern.test(domain))) return false;
  return true;
};

export const validatePasswordStrength = (password: string): void => {
  if (password.length < 8) {
    throw new CustomError('Password must be at least 8 characters', HTTP_STATUS.BAD_REQUEST);
  }
  if (!/[A-Z]/.test(password)) {
    throw new CustomError('Password must contain at least 1 uppercase letter', HTTP_STATUS.BAD_REQUEST);
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    throw new CustomError('Password must contain at least 1 special character', HTTP_STATUS.BAD_REQUEST);
  }
};

export const checkEmailUnique = async (email: string): Promise<void> => {
  const existing = await User.findOne({ email });
  if (existing) throw new CustomError('This email address is already associated with an Infino account. Please log in or use a different email.', HTTP_STATUS.BAD_REQUEST);
};
