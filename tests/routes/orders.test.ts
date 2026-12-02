import { describe, expect, it } from 'vitest';
import { TENANT_ID, testApp } from '../helpers/app.js';
import { axess } from '../helpers/axess.js';

const headers = { authorization: 'Bearer tok_abc', 'x-tenant-id': TENANT_ID };
const ORDER = {
  id: '33333333-3333-4333-8333-333333333333',
  orderNumber: 'O-1',
  statusV2: 'CONFIRMED',
  currency: 'USD',
  grossTotalPrice: 120.5,
  orderTimestamp: '2026-12-01T10:00:00Z',
  lineItems: [
    {
      productName: '2 Day Lift Ticket',
      quantity: 2,
      parameters: [
        { code: 'START_DATE', value: '2026-12-20' },
        { code: 'START_DATE', value: '2026-12-18' },
      ],
    },
    { productName: 'Refund', quantity: 1, return: true },
  ],
};

describe('GET /v1/:resort/orders', () => {
  it('maps orders to bookings', async () => {
    axess.orders({ total: 1, data: [ORDER] });
    const app = await testApp();
    const res = await app.inject({ method: 'GET', url: '/v1/gatlinburg/orders', headers });
    expect(res.statusCode).toBe(200);
    expect(res.json().data[0]).toEqual({
      id: ORDER.id,
      bookingNumber: 'O-1',
      title: '2 Day Lift Ticket',
      startDate: '2026-12-18',
      orderedAt: '2026-12-01T10:00:00Z',
      status: 'CONFIRMED',
      paymentStatus: null,
      itemCount: 2,
      total: { amount: 120.5, currency: 'USD' },
    });
  });

  it('requires X-Tenant-ID', async () => {
    const app = await testApp();
    const res = await app.inject({
      method: 'GET',
      url: '/v1/gatlinburg/orders',
      headers: { authorization: 'Bearer tok_abc' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('maps Axess 403 to FORBIDDEN', async () => {
    axess.orders({ title: 'Forbidden' }, 403);
    const app = await testApp();
    const res = await app.inject({ method: 'GET', url: '/v1/gatlinburg/orders', headers });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ code: 'FORBIDDEN' });
  });
});
