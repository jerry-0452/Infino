import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { User } from '../models/User';
import { Organization } from '../models/Organization';
import { EmailToken } from '../models/EmailToken';
import { CustomError } from '../utils/CustomError';
import { HTTP_STATUS } from '../constants';
import { isBusinessEmail, validatePasswordStrength, checkEmailUnique } from '../utils/validation';
import { sendVerificationEmail, sendResetPasswordEmail } from './emailService';

/**
 * Auto-creates an organization from the email domain if the user has no memberships.
 * e.g. user@rannkly.com => Org name "Rannkly"
 */
const autoCreateOrgForUser = async (userId: string, email: string) => {
  const domain = email.split('@')[1];
  const orgName = domain.split('.')[0].charAt(0).toUpperCase() + domain.split('.')[0].slice(1);

  // Check if org already exists for this domain
  let org = await Organization.findOne({ domain: domain.toLowerCase() });

  if (!org) {
    org = await Organization.create({
      name: orgName,
      domain: domain.toLowerCase(),
      createdBy: userId,
    });
  }

  // Add user as ADMIN member
  await User.findByIdAndUpdate(userId, {
    $push: {
      memberships: {
        organizationId: org._id,
        role: 'ADMIN',
        joinedAt: new Date(),
      },
    },
  });

  // Return updated user
  return User.findById(userId);
};
import { generateKeyPair } from '../utils/crypto';

export const registerUserService = async (data: any) => {
  const { name, email, password, firstName: reqFirstName, lastName: reqLastName } = data;

  if (!isBusinessEmail(email)) {
    throw new CustomError('Only business email addresses are allowed', HTTP_STATUS.BAD_REQUEST);
  }
  const lowerEmail = email.toLowerCase();
  
  // ─── CHECK ORGANIZATION DOMAIN UNIQUENESS ────────────────
  const domain = lowerEmail.split('@')[1];
  const existingOrg = await Organization.findOne({ domain: domain.toLowerCase() });
  if (existingOrg) {
    throw new CustomError(`Your organization (${existingOrg.name}) already exists on Infino. Please contact your administrator for an invitation to join the team.`, HTTP_STATUS.CONFLICT);
  }

  await checkEmailUnique(lowerEmail);
  validatePasswordStrength(password);

  const hashed = await bcrypt.hash(password, 10);
  
  const firstName = reqFirstName || (name ? name.split(' ')[0] : '');
  const lastName = reqLastName || (name ? name.split(' ').slice(1).join(' ') : '');

  const nameRegex = /^[\p{L}\s'-]+$/u;
  if (!firstName || !nameRegex.test(firstName)) {
    throw new CustomError('First name must contain only standard alphabet characters or international letters.', HTTP_STATUS.BAD_REQUEST);
  }
  if (!lastName || !nameRegex.test(lastName)) {
    throw new CustomError('Last name must contain only standard alphabet characters or international letters.', HTTP_STATUS.BAD_REQUEST);
  }

  let finalPublicKey = data.publicKey;
  let finalPrivateKey = data.privateKey;
  let finalEncryptedPrivateKey = data.encryptedPrivateKey;
  let finalChatKeySalt = data.chatKeySalt;

  if (!finalPublicKey || !finalPrivateKey) {
    const keys = await generateKeyPair();
    finalPublicKey = keys.publicKey;
    finalPrivateKey = keys.privateKey;
    finalEncryptedPrivateKey = keys.privateKey; // stored raw per new architecture
    finalChatKeySalt = 'server-managed';
  }

  const user = await User.create({ 
    firstName, 
    lastName, 
    email: lowerEmail, 
    password: hashed, 
    isVerified: false,
    publicKey: finalPublicKey,
    privateKey: finalPrivateKey,
    encryptedPrivateKey: finalEncryptedPrivateKey,
    chatKeySalt: finalChatKeySalt
  });

  // Send verification email
  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
  await EmailToken.create({ userId: user._id, token, type: 'verify', expiresAt });
  await sendVerificationEmail(email, token);

  return { message: `Verification email sent via security protocol to ${email}. Please check your inbox and spam folder.` };
};

export const verifyEmailService = async (token: string) => {
  const record = await EmailToken.findOne({ token, type: 'verify' });
  if (!record) {
    console.warn(`[Verification-Debug] Token not found or invalid: ${token}`);
    throw new CustomError('Invalid or expired token', HTTP_STATUS.BAD_REQUEST);
  }
  if (record.expiresAt < new Date()) {
    console.warn(`[Verification-Debug] Token expired for user: ${record.userId}`);
    throw new CustomError('Token expired', HTTP_STATUS.BAD_REQUEST);
  }

  await User.findByIdAndUpdate(record.userId, { isVerified: 'verified' });
  const user = await User.findById(record.userId);
  if (user && (!user.memberships || user.memberships.length === 0)) {
    await autoCreateOrgForUser(user._id.toString(), user.email);
  }
  await EmailToken.findByIdAndDelete(record._id);

  return { message: 'Email verified successfully. Your organization has been created and you can now log in.' };
};


import { OAuth2Client } from 'google-auth-library';
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

import { rateLimiter } from '../utils/rateLimiter';

export const loginUserService = async (data: any) => {
  const { email, password } = data;
  const lowerEmail = email.toLowerCase();
  const rateLimitKey = `login_attempts:${lowerEmail}`;

  // Check if already blocked
  const currentAttempts = await rateLimiter.getAttempts(rateLimitKey);
  if (currentAttempts >= 3) {
    throw new CustomError('Account temporarily locked due to 3 failed attempts. Please try again after 15 minutes.', HTTP_STATUS.FORBIDDEN);
  }

  let user = await User.findOne({ email: lowerEmail });
  if (!user) throw new CustomError('No account found with this email address. Please sign up or check for typos.', HTTP_STATUS.UNAUTHORIZED);

  const match = await bcrypt.compare(password, user.password as string);
  
  if (!match) {
    const { remaining, exceeded } = await rateLimiter.checkLimit(rateLimitKey, 3, 15 * 60); // 15 mins
    if (exceeded) {
      throw new CustomError('Too many failed attempts. Your account has been locked for 15 minutes.', HTTP_STATUS.FORBIDDEN);
    }
    throw new CustomError(`Incorrect password. You have ${remaining} attempts remaining before a temporary lock.`, HTTP_STATUS.UNAUTHORIZED);
  }

  // Reset on success
  await rateLimiter.reset(rateLimitKey);

  if (!user.isVerified) throw new CustomError('Your account is not activated. Please verify your email first.', HTTP_STATUS.UNAUTHORIZED);

  // If user has no org, auto-create from email domain
  if (!user.memberships || user.memberships.length === 0) {
    user = await autoCreateOrgForUser(user._id.toString(), lowerEmail) || user;
  }

  const token = jwt.sign(
    { userId: user._id, memberships: user.memberships },
    process.env.JWT_SECRET || 'secret',
    { expiresIn: '48h' }
  );

  return { 
    token, 
    user: { 
      _id: user._id, 
      firstName: user.firstName, 
      lastName: user.lastName, 
      email: user.email, 
      memberships: user.memberships,
      avatarUrl: user.avatarUrl,
      preferences: user.preferences,
      publicKey: user.publicKey,
      privateKey: user.privateKey || user.encryptedPrivateKey, // Support both new and legacy storage
      encryptedPrivateKey: user.encryptedPrivateKey,
      chatKeySalt: user.chatKeySalt
    } 
  };
};

export const googleLoginService = async (googleToken: string) => {
  try {
    const ticket = await client.verifyIdToken({
      idToken: googleToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.email) throw new CustomError('Incomplete Google Profile data.', HTTP_STATUS.BAD_REQUEST);

    const email = payload.email.toLowerCase();
    
    // Strict Business Email Enforcement
    if (!isBusinessEmail(email)) {
      throw new CustomError('Only authorized business accounts can synchronize with Infino.', HTTP_STATUS.FORBIDDEN);
    }

    let user = await User.findOne({ email });

    if (!user) {
      // Create account automatically for valid business emails
      const firstName = payload.given_name || 'Inbound';
      const lastName = payload.family_name || 'Node';
      const randomPassword = await bcrypt.hash(uuidv4(), 10);
      
      user = await User.create({ 
        firstName, 
        lastName, 
        email, 
        password: randomPassword, 
        isVerified: true
      });

      // Auto-create org from email domain
      user = await autoCreateOrgForUser(user._id.toString(), email) || user;
    }

    // If existing user has no org, auto-create one
    if (!user.memberships || user.memberships.length === 0) {
      user = await autoCreateOrgForUser(user._id.toString(), email) || user;
    }

    const token = jwt.sign(
      { userId: user._id, memberships: user.memberships },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '48h' }
    );

    return { token, user: { 
      _id: user._id, 
      firstName: user.firstName, 
      lastName: user.lastName, 
      email: user.email, 
      memberships: user.memberships,
      avatarUrl: user.avatarUrl,
      preferences: user.preferences,
      publicKey: user.publicKey,
      privateKey: user.privateKey || user.encryptedPrivateKey,
      encryptedPrivateKey: user.encryptedPrivateKey,
      chatKeySalt: user.chatKeySalt
    } };
  } catch (error: any) {
    throw new CustomError(error.message || 'Google synchronization failed.', HTTP_STATUS.UNAUTHORIZED);
  }
};

export const forgotPasswordService = async (email: string) => {
  const lowerEmail = email.toLowerCase();
  if (!isBusinessEmail(lowerEmail)) throw new CustomError('Only business emails are allowed', HTTP_STATUS.BAD_REQUEST);

  const user = await User.findOne({ email: lowerEmail });
  if (!user) throw new CustomError('No account found with this email', HTTP_STATUS.NOT_FOUND);

  // Rate Limit check for reset (4 times in 24h)
  const rateLimitKey = `pw_reset_limit:${email}`;
  const { exceeded } = await rateLimiter.checkLimit(rateLimitKey, 4, 24 * 60 * 60);
  if (exceeded) {
    throw new CustomError('You have exceeded the maximum of 4 password reset requests in 24 hours. Please try again tomorrow.', HTTP_STATUS.TOO_MANY_REQUESTS);
  }

  // Invalidate previous reset tokens
  await EmailToken.deleteMany({ userId: user._id, type: 'reset' });

  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1h
  await EmailToken.create({ userId: user._id, token, type: 'reset', expiresAt });
  await sendResetPasswordEmail(email, token);

  return { message: 'Password reset link sent to your email.' };
};

export const resetPasswordService = async (token: string, newPassword: string) => {
  validatePasswordStrength(newPassword);

  const record = await EmailToken.findOne({ token, type: 'reset' });
  if (!record) throw new CustomError('Invalid or expired reset token', HTTP_STATUS.BAD_REQUEST);
  if (record.expiresAt < new Date()) throw new CustomError('Reset token has expired', HTTP_STATUS.BAD_REQUEST);

  const hashed = await bcrypt.hash(newPassword, 10);
  await User.findByIdAndUpdate(record.userId, { password: hashed });
  
  // Cleanup: Remove the used token and any other reset tokens for this user
  await EmailToken.deleteMany({ userId: record.userId, type: 'reset' });
  
  // Also reset the rate limit count so they can reset again later if needed but don't strictly have to
  // But usually we don't reset rate limit for 24h as per request "Reset 4 times in 24h"

  return { message: 'Password reset successful. You can now log in.' };
};

