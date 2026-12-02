import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { AXESS, TENANT_ID, testAppWithLogs } from '../helpers/app.js';
import { axess } from '../helpers/axess.js';
import { server } from '../helpers/msw.js';

describe('logging', () => {
  it('writes one summary line per request with status and duration', async () => {
    axess.token();
    const { app, lines } = await testAppWithLogs();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/gatlinburg/auth/login',
      payload: { email: 'ada@example.com', password: 'hunter2-secret' },
    });
    const summary = lines.find((l) => String(l.msg).startsWith('POST /v1/gatlinburg/auth/login'));
    expect(summary).toMatchObject({ statusCode: 200, reqId: res.headers['x-request-id'] });
    expect(summary?.durationMs).toBeTypeOf('number');
  });

  it('never logs passwords, tokens or query values', async () => {
    axess.token();
    axess.customers({ total: 0, data: [] });
    const { app, lines } = await testAppWithLogs('trace');
    await app.inject({
      method: 'POST',
      url: '/v1/gatlinburg/auth/login',
      payload: { email: 'ada@example.com', password: 'hunter2-secret' },
    });
    await app.inject({
      method: 'GET',
      url: '/v1/gatlinburg/customers?email=ada@example.com',
      headers: { authorization: 'Bearer tok_abc' },
    });
    const everything = JSON.stringify(lines);
    expect(everything).not.toContain('hunter2-secret');
    expect(everything).not.toContain('tok_abc');
    expect(everything).not.toContain('ada@example.com');
  });

  it('logs each Axess call with status, latency and query names, and forwards the request id', async () => {
    let seenRequestId: string | null = null;
    server.use(
      http.get(`${AXESS}/api/v2/orders`, ({ request }) => {
        seenRequestId = request.headers.get('x-request-id');
        return HttpResponse.json({ title: 'Forbidden' }, { status: 403 });
      }),
    );
    const { app, lines } = await testAppWithLogs();
    const res = await app.inject({
      method: 'GET',
      url: '/v1/gatlinburg/orders',
      headers: { authorization: 'Bearer tok_abc', 'x-tenant-id': TENANT_ID },
    });
    const upstream = lines.find((l) => l.upstream === 'axess');
    expect(upstream).toMatchObject({
      method: 'GET',
      path: '/ai/sales/api/v2/orders',
      status: 403,
      level: 40,
    });
    expect(upstream?.query).toContain('pageSize');
    expect(upstream?.detail).toContain('Forbidden');
    expect(seenRequestId).toBe(res.headers['x-request-id']);
  });

  it('logs validation failures with the failing field', async () => {
    const { app, lines } = await testAppWithLogs();
    await app.inject({
      method: 'POST',
      url: '/v1/gatlinburg/auth/login',
      payload: { email: 'nope', password: 'x' },
    });
    const line = lines.find((l) => l.code === 'VALIDATION_ERROR');
    expect(line?.issues).toBeDefined();
  });

  it('logs probes at debug only', async () => {
    const { app, lines } = await testAppWithLogs('info');
    await app.inject('/health');
    expect(lines.filter((l) => String(l.msg).includes('/health'))).toHaveLength(0);
  });
});
