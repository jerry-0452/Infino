import Joi from 'joi';

const businessEmailRegex = /^[a-zA-Z0-9._%+-]+@(?!gmail\.com|yahoo\.com|outlook\.com|hotmail\.com|live\.com|aol\.com|icloud\.com|tempmail\.com)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

export const signupSchema = Joi.object({
  firstName: Joi.string().trim().required().messages({
    'string.empty': 'First name is required',
  }),
  lastName: Joi.string().trim().required().messages({
    'string.empty': 'Last name is required',
  }),
  email: Joi.string().email().regex(businessEmailRegex).required().messages({
    'string.pattern.base': 'Please use a valid business email address. Personal and disposable domains are not allowed.',
    'string.empty': 'Email is required',
  }),
  password: Joi.string().regex(passwordRegex).required().messages({
    'string.pattern.base': 'Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character.',
    'string.empty': 'Password is required',
  }),
  publicKey: Joi.string().allow('').optional(),
  privateKey: Joi.string().allow('').optional(),
  encryptedPrivateKey: Joi.string().allow('').optional(),
  chatKeySalt: Joi.string().allow('').optional(),
});

export const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

export const forgotPasswordSchema = Joi.object({
  email: Joi.string().email().required(),
});

export const resetPasswordSchema = Joi.object({
  token: Joi.string().required(),
  password: Joi.string().regex(passwordRegex).required().messages({
    'string.pattern.base': 'New password must satisfy strength requirements.',
  }),
});
