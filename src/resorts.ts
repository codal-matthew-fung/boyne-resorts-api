import { z } from 'zod';

/** Resorts this API serves. Adding one means adding it here and mapping its tenant in app.ts. */
export const RESORTS = ['gatlinburg'] as const;

export const resortSlugSchema = z.enum(RESORTS);
export type ResortSlug = z.infer<typeof resortSlugSchema>;
