import { describe, expect, it } from 'vitest';
import { CUSTOMER_ID, customerFixture, testApp } from '../helpers/app.js';
import { axess } from '../helpers/axess.js';

const auth = { authorization: 'Bearer tok_abc' };

describe('customers', () => {
  it('maps a vendor customer to our own model', async () => {
    axess.customer(CUSTOMER_ID, customerFixture());
    const app = await testApp();
    const res = await app.inject({
      method: 'GET',
      url: `/v1/gatlinburg/customers/${CUSTOMER_ID}`,
      headers: auth,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      id: CUSTOMER_ID,
      customerNumber: 'C-100',
      customerType: 'NATURAL',
      firstName: 'Ada',
      lastName: 'Lovelace',
      companyName: null,
      dateOfBirth: '1990-12-10',
      emails: [{ email: 'ada@example.com', isPrimary: true }],
      phones: [{ number: '+15551234', isPrimary: true }],
    });
  });

  it('returns CUSTOMER_NOT_FOUND when Axess has no such customer', async () => {
    axess.customer(CUSTOMER_ID, {}, 404);
    const app = await testApp();
    const res = await app.inject({
      method: 'GET',
      url: `/v1/gatlinburg/customers/${CUSTOMER_ID}`,
      headers: auth,
    });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ code: 'CUSTOMER_NOT_FOUND' });
  });

  it('passes an expired token through as 401', async () => {
    axess.customer(CUSTOMER_ID, {}, 401);
    const app = await testApp();
    const res = await app.inject({
      method: 'GET',
      url: `/v1/gatlinburg/customers/${CUSTOMER_ID}`,
      headers: auth,
    });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('returns 502 when Axess sends a body in an unexpected shape', async () => {
    axess.customer(CUSTOMER_ID, { id: 'not-a-guid' });
    const app = await testApp();
    const res = await app.inject({
      method: 'GET',
      url: `/v1/gatlinburg/customers/${CUSTOMER_ID}`,
      headers: auth,
    });
    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ code: 'UPSTREAM_ERROR' });
  });

  it('lists customers, filtered by email when given', async () => {
    axess.customers({ total: 1, data: [customerFixture()] });
    const app = await testApp();
    const res = await app.inject({
      method: 'GET',
      url: '/v1/gatlinburg/customers?email=ada@example.com',
      headers: auth,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().total).toBe(1);
  });

  it('keeps POC overlay writes: create, rename, delete', async () => {
    const app = await testApp();
    const created = await app.inject({
      method: 'POST',
      url: '/v1/gatlinburg/customers',
      headers: auth,
      payload: { firstName: 'Grace', lastName: 'Hopper' },
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json();

    const renamed = await app.inject({
      method: 'PATCH',
      url: `/v1/gatlinburg/customers/${id}`,
      headers: auth,
      payload: { firstName: 'Grace', lastName: 'Murray' },
    });
    expect(renamed.json()).toMatchObject({ lastName: 'Murray' });

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/v1/gatlinburg/customers/${id}`,
      headers: auth,
    });
    expect(deleted.statusCode).toBe(204);

    const gone = await app.inject({
      method: 'GET',
      url: `/v1/gatlinburg/customers/${id}`,
      headers: auth,
    });
    expect(gone.statusCode).toBe(404);
  });
});
