import { z } from 'zod';
import { AxessApiError, AxessResponseError } from './errors.js';

// Vendor shapes from the Axess Sales API docs (GET /api/v2/orders, Order schema).
// Only the fields the bookings view reads are listed.
const vendorOrderParameter = z.object({
  code: z.string(),
  value: z.string().nullish(),
});

const vendorOrderLineItem = z.object({
  productName: z.string().nullish(),
  quantity: z.number(),
  type: z.string().nullish(),
  return: z.boolean().nullish(),
  parameters: z.array(vendorOrderParameter).nullish(),
});

export const vendorOrder = z.object({
  id: z.guid(),
  orderNumber: z.string().nullish(),
  status: z.string().nullish(),
  statusV2: z.string().nullish(),
  paymentStatus: z.string().nullish(),
  currency: z.string(),
  grossTotalPrice: z.number(),
  orderTimestamp: z.string().nullish(),
  created: z.string().nullish(),
  lineItems: z.array(vendorOrderLineItem).nullish(),
});

const vendorOrderList = z.object({
  total: z.number().int(),
  data: z.array(vendorOrder),
});

export type VendorOrder = z.infer<typeof vendorOrder>;
export type VendorOrderList = z.infer<typeof vendorOrderList>;

export class AxessOrders {
  private readonly baseUrl: string;

  constructor(
    baseUrl: string,
    private readonly fetchImpl: typeof fetch = globalThis.fetch,
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  /**
   * Orders for the tenant, newest first. The tenant comes from X-Tenant-ID, as the docs
   * require for this endpoint. Axess enforces the caller's permissions on top of that.
   */
  async list(accessToken: string, tenantId: string, pageSize: number): Promise<VendorOrderList> {
    const query = new URLSearchParams({
      orderBy: 'OrderTimestamp',
      orderDirection: 'DESCENDING',
      pageNumber: '1',
      pageSize: String(pageSize),
    });
    const response = await this.fetchImpl(`${this.baseUrl}/api/v2/orders?${query.toString()}`, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${accessToken}`,
        'x-tenant-id': tenantId,
      },
    });
    if (!response.ok) {
      // Axess sends problem details here, which say why it refused (e.g. a missing permission).
      const detail = (await response.text().catch(() => '')).slice(0, 300) || null;
      throw new AxessApiError(response.status, detail);
    }
    const parsed = vendorOrderList.safeParse(await response.json());
    if (!parsed.success) {
      throw new AxessResponseError('order list');
    }
    return parsed.data;
  }
}
