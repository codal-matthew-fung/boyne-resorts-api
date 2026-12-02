import { z } from 'zod';
import { resortSlugSchema } from '../../resorts.js';

export const authParamsSchema = z.object({ resort: resortSlugSchema });

export const loginBodySchema = z.object({
  email: z.email().max(50),
  password: z.string().min(1).max(128),
});

export const loginResponseSchema = z.object({
  accessToken: z.string().min(1),
  /** Tenant guid for X-Tenant-ID. Null when Axess did not return one. */
  tenantId: z.string().nullable(),
});

export type LoginBody = z.infer<typeof loginBodySchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
