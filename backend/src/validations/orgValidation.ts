import Joi from 'joi';

export const createOrgSchema = Joi.object({
  name: Joi.string().trim().required().messages({
    'string.empty': 'Organization name is required',
  }),
});

export const inviteMemberSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.empty': 'Email is required',
    'string.email': 'Invalid email address',
  }),
  role: Joi.string().valid('ADMIN', 'MEMBER', 'VIEWER').default('MEMBER'),
  designation: Joi.string().trim().required().messages({
    'string.empty': 'Designation is required',
  }),
});

export const acceptInviteSchema = Joi.object({
  token: Joi.string().required(),
  firstName: Joi.string().trim().required(),
  lastName: Joi.string().trim().required(),
  password: Joi.string().regex(/^(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{6,}$/).required().messages({
    'string.pattern.base': 'Password must be at least 6 characters long and include a special character.',
  }),
});

export const updateMemberRoleSchema = Joi.object({
  role: Joi.string().valid('ADMIN', 'MEMBER', 'VIEWER').required(),
  designation: Joi.string().trim().allow(''),
  type: Joi.string().valid('MEMBER', 'INVITE').required(),
});

