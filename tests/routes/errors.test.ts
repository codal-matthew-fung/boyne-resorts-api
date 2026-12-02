import { describe, expect, it } from 'vitest';
import { testApp } from '../helpers/app.js';

describe('error contract', () => {
  it('returns the standard shape with requestId for unknown routes', async () => {
    const app = await testApp();
    const res = await app.inject({ method: 'GET', url: '/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({
      code: 'NOT_FOUND',
      message: 'Route not found',
      requestId: res.headers['x-request-id'],
    });
  });

  it('rejects an unknown resort with VALIDATION_ERROR', async () => {
    const app = await testApp();
    const res = await app.inject({ method: 'GET', url: '/v1/atlantis/customers' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('requires a bearer token', async () => {
    const app = await testApp();
    const res = await app.inject({ method: 'GET', url: '/v1/gatlinburg/customers' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('echoes a safe inbound x-request-id and replaces an unsafe one', async () => {
    const app = await testApp();
    const good = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'trace-12345678' },
    });
    expect(good.headers['x-request-id']).toBe('trace-12345678');
    const bad = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'x y\nz' },
    });
    expect(bad.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('health', () => {
  it('reports ok', async () => {
    const app = await testApp();
    expect((await app.inject('/health')).json()).toEqual({ status: 'ok' });
  });
});
