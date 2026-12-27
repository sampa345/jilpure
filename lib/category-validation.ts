import { z } from 'zod';
import { isSafeMediaUrl } from './video-validation.ts';

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Category name must be at least 2 characters')
    .max(60, 'Category name cannot exceed 60 characters'),
  slug: z.string().trim().max(80).optional(),
  description: z
    .string()
    .trim()
    .max(400, 'Description cannot exceed 400 characters')
    .default(''),
  thumbnail: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine(
      (v) => !v || isSafeMediaUrl(v),
      'Invalid category thumbnail URL'
    ),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
