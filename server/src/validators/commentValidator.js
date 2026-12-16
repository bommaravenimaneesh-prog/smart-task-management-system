import { z } from 'zod';

export const createCommentSchema = z
  .object({
    content: z
      .string({ required_error: 'Comment content is required' })
      .trim()
      .min(1, 'Comment cannot be empty')
      .max(2000, 'Comment cannot exceed 2000 characters'),
  })
  .strict();

export const updateCommentSchema = createCommentSchema;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
