import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid project ID format');

const dateString = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format');

export const analyticsFilterQuerySchema = z.object({
  project: objectIdString.optional(),
  status: z.enum(['todo', 'in_progress', 'completed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  startDate: dateString.optional(),
  endDate: dateString.optional(),
});
