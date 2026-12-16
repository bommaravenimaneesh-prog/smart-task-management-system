import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid user ID format');

const optionalDateSchema = z
  .union([
    z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format'),
    z.null(),
  ])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    return new Date(val);
  });

export const createProjectSchema = z
  .object({
    name: z
      .string({ required_error: 'Project name is required' })
      .trim()
      .min(2, 'Project name must be at least 2 characters')
      .max(120, 'Project name cannot exceed 120 characters'),
    description: z
      .string()
      .trim()
      .max(2000, 'Description cannot exceed 2000 characters')
      .optional(),
    status: z.enum(['planning', 'active', 'on_hold', 'archived']).optional(),
    dueDate: optionalDateSchema,
  })
  .strict();

export const updateProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Project name must be at least 2 characters')
      .max(120, 'Project name cannot exceed 120 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'Description cannot exceed 2000 characters')
      .optional(),
    status: z.enum(['planning', 'active', 'on_hold', 'archived']).optional(),
    dueDate: optionalDateSchema,
  })
  .strict()
  .refine(
    (data) => Object.values(data).some((val) => val !== undefined),
    'Provide at least one project field to update'
  );

export const projectFilterQuerySchema = z.object({
  status: z.enum(['planning', 'active', 'on_hold', 'archived']).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const addMemberSchema = z
  .object({
    userId: objectIdSchema.optional(),
    email: z.string().trim().toLowerCase().email('Invalid email address').optional(),
    role: z.enum(['manager', 'member', 'viewer']).default('member'),
  })
  .strict()
  .refine(
    (data) => Boolean(data.userId || data.email),
    'Provide either userId or email to add a project member'
  );

export const updateMemberRoleSchema = z
  .object({
    role: z.enum(['manager', 'member', 'viewer'], {
      errorMap: () => ({ message: 'Member role must be manager, member, or viewer' }),
    }),
  })
  .strict();
