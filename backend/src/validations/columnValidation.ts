import Joi from 'joi';

export const createColumnSchema = Joi.object({
  name: Joi.string().trim().required().max(50).messages({
    'string.empty': 'Column name is required',
  }),
  projectId: Joi.string().required().messages({
    'string.empty': 'Project ID is required',
  }),
});

export const updateColumnSchema = Joi.object({
  name: Joi.string().trim().required().max(50),
});
