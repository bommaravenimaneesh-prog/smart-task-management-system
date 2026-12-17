import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ID format');

const nullableDateSchema = z
  .union([
    z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid deadline date'),
    z.null(),
  ])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    return new Date(val);
  });

export const createTaskSchema = z
  .object({
    title: z
      .string({ required_error: 'Task title is required' })
      .trim()
      .min(2, 'Task title must be at least 2 characters')
      .max(160, 'Task title cannot exceed 160 characters'),
    description: z
      .string()
      .trim()
      .max(4000, 'Task description cannot exceed 4000 characters')
      .optional(),
    projectId: objectIdString.optional(),
    status: z.enum(['todo', 'in_progress', 'completed']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    deadline: nullableDateSchema,
    assignee: z.union([objectIdString, z.null()]).optional(),
    position: z.number().int().min(0).optional(),
    tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Task title must be at least 2 characters')
      .max(160, 'Task title cannot exceed 160 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(4000, 'Task description cannot exceed 4000 characters')
      .optional(),
    status: z.enum(['todo', 'in_progress', 'completed']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    deadline: nullableDateSchema,
    assignee: z.union([objectIdString, z.null()]).optional(),
    position: z.number().int().min(0).optional(),
    tags: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  })
  .strict()
  .refine(
    (data) => Object.values(data).some((val) => val !== undefined),
    'Provide at least one task field to update'
  );

export const updateTaskStatusSchema = z
  .object({
    status: z.enum(['todo', 'in_progress', 'completed']),
    position: z.number().int().min(0).optional(),
  })
  .strict();

export const updateTaskPrioritySchema = z
  .object({
    priority: z.enum(['low', 'medium', 'high', 'critical']),
  })
  .strict();

export const updateTaskAssigneeSchema = z
  .object({
    assignee: z.union([objectIdString, z.null()]),
  })
  .strict();

export const updateTaskDeadlineSchema = z
  .object({
    deadline: z
      .union([
        z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid deadline date'),
        z.null(),
      ])
      .transform((val) => (val === null ? null : new Date(val))),
  })
  .strict();

export const updateTaskPositionSchema = z
  .object({
    status: z.enum(['todo', 'in_progress', 'completed']).optional(),
    position: z.number().int().min(0),
  })
  .strict();

export const taskFilterQuerySchema = z.object({
  project: objectIdString.optional(),
  status: z.enum(['todo', 'in_progress', 'completed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  assignee: z.union([objectIdString, z.literal('unassigned')]).optional(),
  overdue: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  deadlineFrom: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid deadlineFrom date')
    .optional(),
  deadlineTo: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid deadlineTo date')
    .optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z
    .enum([
      'createdAt',
      'updatedAt',
      'title',
      'status',
      'priority',
      'deadline',
      'position',
    ])
    .catch('createdAt')
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .transform((value) => Math.min(value, 100))
    .default(20),
});
