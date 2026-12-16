import { z } from 'zod';
import { passwordPolicy } from './authValidator.js';

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name cannot exceed 80 characters')
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .max(500, 'Avatar URL cannot exceed 500 characters')
      .refine(
        (value) =>
          value === '' ||
          value.startsWith('https://') ||
          value.startsWith('http://'),
        'Avatar URL must start with http:// or https://'
      )
      .optional(),
  })
  .strict()
  .refine(
    (data) => data.name !== undefined || data.avatarUrl !== undefined,
    { message: 'Provide at least one profile field to update' }
  );

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: passwordPolicy,
    confirmNewPassword: z.string({
      required_error: 'Please confirm your new password',
    }),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match',
    path: ['confirmNewPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export const updateUserRoleSchema = z
  .object({
    role: z.enum(['admin', 'manager', 'member'], {
      errorMap: () => ({ message: 'Role must be admin, manager, or member' }),
    }),
  })
  .strict();
