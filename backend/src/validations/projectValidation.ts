import Joi from 'joi';

export const createProjectSchema = Joi.object({
  name: Joi.string().trim().required().max(100).messages({
    'string.empty': 'Project name is required',
    'string.max': 'Project name too long',
  }),
  organizationId: Joi.string().optional().allow(''),
  description: Joi.string().trim().allow('').max(500),
});

export const updateProjectSchema = Joi.object({
  name: Joi.string().trim().max(100),
  description: Joi.string().trim().max(500),
});

export const createBoardSchema = Joi.object({
  name: Joi.string().trim().required().max(100).messages({
    'string.empty': 'Board name is required',
    'string.max': 'Board name too long',
  }),
  description: Joi.string().trim().allow('').max(300),
  color: Joi.string().trim().allow('').max(32),
});
