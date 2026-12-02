import { describe, expect, it } from 'vitest';
import { testApp } from '../helpers/app.js';
import { axess } from '../helpers/axess.js';

const login = (app: Awaited<ReturnType<typeof testApp>>, body: object) =>
  app.inject({ method: 'POST', url: '/v1/gatlinburg/auth/login', payload: body });

describe('POST /v1/:resort/auth/login', () => {
  it('returns the access token and tenant id', async () => {
    axess.token();
    const app = await testApp();
    const res = await login(app, { email: 'ada@example.com', password: 'pw' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      accessToken: 'tok_abc',
      tenantId: '11111111-1111-4111-8111-111111111111',
    });
  });

  it.each([400, 401, 403])('maps Axess %i to INVALID_CREDENTIALS', async (status) => {
    axess.token(status);
    const app = await testApp();
    const res = await login(app, { email: 'ada@example.com', password: 'wrong' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ code: 'INVALID_CREDENTIALS' });
  });

  it('maps an Axess outage to 502 UPSTREAM_ERROR', async () => {
    axess.token(500);
    const app = await testApp();
    const res = await login(app, { email: 'ada@example.com', password: 'pw' });
    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ code: 'UPSTREAM_ERROR' });
  });

  it('validates the body', async () => {
    const app = await testApp();
    const res = await login(app, { email: 'not-an-email', password: '' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
