import Joi from 'joi';

export const createTicketSchema = Joi.object({
  title: Joi.string().trim().required().max(200).messages({
    'string.empty': 'Ticket title is required',
    'string.max': 'Ticket title cannot exceed 200 characters',
  }),
  description: Joi.string().trim().allow(''),
  projectId: Joi.string().required().messages({ 'string.empty': 'Project ID is required' }),
  boardId: Joi.string().required().messages({ 'string.empty': 'Board ID is required' }),
  columnId: Joi.string().optional().allow('', null),
  priority: Joi.string().valid('LOW', 'MEDIUM', 'HIGH', 'CRITICAL').default('MEDIUM'),
  status: Joi.string().trim().allow('').default('TO DO'),
  scope: Joi.string().trim().allow('').optional(),
  dueDate: Joi.date().optional().allow(null),
  expectedDate: Joi.date().optional().allow(null),
  assignedUsers: Joi.array().items(Joi.string()).default([]),
  labels: Joi.array().items(Joi.string()).default([]),
  color: Joi.string().trim().allow('').optional(),
  sprintId: Joi.string().allow(null, '').optional(),
  checklist: Joi.array().items(Joi.object({
    title: Joi.string().trim().required(),
    isDone: Joi.boolean().default(false),
    order: Joi.number().default(0),
    assignedUsers: Joi.array().items(Joi.string()).optional(),
  })).default([]),
  attachedFiles: Joi.array().items(Joi.string()).max(10).default([]),
});

export const updateTicketSchema = Joi.object({
  title: Joi.string().trim().max(200),
  description: Joi.string().trim().allow(''),
  priority: Joi.string().valid('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'),
  boardId: Joi.string(),
  status: Joi.string().trim().allow(''),
  scope: Joi.string().trim().allow('').optional(),
  dueDate: Joi.date().allow(null),
  expectedDate: Joi.date().allow(null),
  assignedUsers: Joi.array().items(Joi.string()),
  labels: Joi.array().items(Joi.string()),
  color: Joi.string().trim().allow('').optional(),
  sprintId: Joi.string().allow(null, ''),
  checklist: Joi.array().items(Joi.object({
    _id: Joi.string().optional(),
    title: Joi.string().trim().required(),
    isDone: Joi.boolean().default(false),
    order: Joi.number().default(0),
    assignedTo: Joi.string().optional().allow(null, ''),
    assignedUsers: Joi.array().items(Joi.string()).optional(),
    createdAt: Joi.date().optional(),
  })).optional(),
  attachedFiles: Joi.array().items(Joi.string()).max(10).optional(),
});

export const updateTicketStatusSchema = Joi.object({
  columnId: Joi.string().required(),
});

export const addChecklistItemSchema = Joi.object({
  title: Joi.string().trim().required(),
  assignedTo: Joi.string().optional().allow(null, ''),
  assignedUsers: Joi.array().items(Joi.string()).optional(),
});

export const updateChecklistItemSchema = Joi.object({
  title: Joi.string().trim(),
  isDone: Joi.boolean(),
  completed: Joi.boolean(), // alias for isDone
  assignedTo: Joi.string().optional().allow(null, ''),
  assignedUsers: Joi.array().items(Joi.string()).optional(),
});
