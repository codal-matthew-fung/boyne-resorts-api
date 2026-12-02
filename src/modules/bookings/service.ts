import { AxessApiError } from '../../adapters/axess/errors.js';
import type { VendorOrder, VendorOrderList } from '../../adapters/axess/orders.js';
import { ApiError } from '../../plugins/error-handler.js';
import type { Booking, BookingList } from './schemas.js';

/** Where orders come from. The Axess adapter implements this in app.ts. */
export interface BookingSource {
  list(accessToken: string, tenantId: string, pageSize: number): Promise<VendorOrderList>;
}

export interface BookingService {
  list(accessToken: string, tenantId: string): Promise<BookingList>;
}

const PAGE_SIZE = 50;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

function earliestStartDate(order: VendorOrder): string | null {
  const dates = (order.lineItems ?? [])
    .flatMap((item) => item.parameters ?? [])
    .filter(
      (parameter) =>
        parameter.code === 'START_DATE' && parameter.value && ISO_DATE.test(parameter.value),
    )
    .map((parameter) => (parameter.value as string).slice(0, 10))
    .sort();
  return dates[0] ?? null;
}

/** Maps one Axess order to the booking the UI shows. Vendor fields stay in this file. */
export function toBooking(order: VendorOrder): Booking {
  const lineItems = order.lineItems ?? [];
  return {
    id: order.id,
    bookingNumber: order.orderNumber ?? null,
    title: lineItems.find((item) => item.productName)?.productName ?? null,
    startDate: earliestStartDate(order),
    orderedAt: order.orderTimestamp ?? order.created ?? null,
    status: order.statusV2 ?? order.status ?? 'UNKNOWN',
    paymentStatus: order.paymentStatus ?? null,
    itemCount: lineItems
      .filter((item) => item.return !== true)
      .reduce((sum, item) => sum + item.quantity, 0),
    total: { amount: order.grossTotalPrice, currency: order.currency },
  };
}

function mapUpstreamFailure(cause: unknown): ApiError {
  if (cause instanceof AxessApiError && cause.status === 401) {
    return new ApiError(401, 'UNAUTHORIZED', 'Log in again to continue');
  }
  if (cause instanceof AxessApiError && cause.status === 403) {
    // Axess refuses order reads without the sales.orders permission on the account.
    return new ApiError(403, 'FORBIDDEN', 'This account is not allowed to view bookings', {
      cause,
    });
  }
  return new ApiError(502, 'UPSTREAM_ERROR', 'Upstream service request failed', { cause });
}

export function createBookingService(source: BookingSource): BookingService {
  return {
    async list(accessToken, tenantId) {
      let orders: VendorOrderList;
      try {
        orders = await source.list(accessToken, tenantId, PAGE_SIZE);
      } catch (error) {
        throw mapUpstreamFailure(error);
      }
      return { total: orders.total, data: orders.data.map(toBooking) };
    },
  };
}
