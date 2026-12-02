import { z } from 'zod';
import { resortSlugSchema } from '../../resorts.js';

// Our own response models. Vendor shapes are mapped to these in the adapter and never returned as-is.
export const customerSchema = z.object({
  id: z.guid(),
  customerNumber: z.string(),
  customerType: z.enum(['NATURAL', 'LEGAL']),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  companyName: z.string().nullable(),
  /** YYYY-MM-DD, or null when the customer has no date of birth on file. */
  dateOfBirth: z.string().nullable(),
  emails: z.array(z.object({ email: z.string(), isPrimary: z.boolean() })),
  phones: z.array(z.object({ number: z.string(), isPrimary: z.boolean() })),
});

export const customerListSchema = z.object({
  total: z.number().int(),
  data: z.array(customerSchema),
});

export const resortParamsSchema = z.object({ resort: resortSlugSchema });

/** Optional: with an email the list is filtered to that address, without one it is the first page. */
export const customerListQuerySchema = z.object({
  email: z.email().max(50).optional(),
});

/** Name is the only editable field for now. Used for both create and rename. */
export const customerNameBodySchema = z.object({
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
});

export type CustomerName = z.infer<typeof customerNameBodySchema>;

export const customerParamsSchema = resortParamsSchema.extend({
  customerId: z.guid(),
});

export type Customer = z.infer<typeof customerSchema>;
export type CustomerList = z.infer<typeof customerListSchema>;
