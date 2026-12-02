import { z } from 'zod';
import { resortSlugSchema } from '../../resorts.js';

// Our own response model for a booking. Each booking is an Axess order, mapped in service.ts.
export const bookingSchema = z.object({
  id: z.guid(),
  bookingNumber: z.string().nullable(),
  /** Name of the first product on the order. */
  title: z.string().nullable(),
  /** Earliest START_DATE on the order's line items (YYYY-MM-DD), or null when none is set. */
  startDate: z.string().nullable(),
  orderedAt: z.string().nullable(),
  /** Axess order status, statusV2 when present (PENDING, CONFIRMED, PROCESSING, COMPLETE, FAILED). */
  status: z.string(),
  paymentStatus: z.string().nullable(),
  /** Sum of the quantities on the order's non-return line items. */
  itemCount: z.number().int(),
  total: z.object({
    amount: z.number(),
    currency: z.string(),
  }),
});

export const bookingListSchema = z.object({
  total: z.number().int(),
  data: z.array(bookingSchema),
});

export const resortParamsSchema = z.object({ resort: resortSlugSchema });

export type Booking = z.infer<typeof bookingSchema>;
export type BookingList = z.infer<typeof bookingListSchema>;
