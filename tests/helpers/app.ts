import { Writable } from 'node:stream';
import { buildApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';

export const AXESS = 'https://axess.test/ai/sales';
export const TENANT_ID = '11111111-1111-4111-8111-111111111111';
export const CUSTOMER_ID = '22222222-2222-4222-8222-222222222222';

/** App with test config and logging off. Axess calls are intercepted by msw. */
export async function testApp(env: Record<string, string> = {}) {
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    AXESS_BASE_URL: AXESS,
    AXESS_TENANT_CODE: 'test_tenant',
    ...env,
  });
  const app = await buildApp(config);
  await app.ready();
  return app;
}

/** App that writes its JSON logs into an array, for asserting on what gets logged. */
export async function testAppWithLogs(level = 'debug') {
  const lines: Record<string, unknown>[] = [];
  const sink = new Writable({
    write(chunk, _enc, cb) {
      for (const line of String(chunk).split('\n').filter(Boolean)) {
        lines.push(JSON.parse(line) as Record<string, unknown>);
      }
      cb();
    },
  });
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: level,
    LOG_PRETTY: 'false',
    AXESS_BASE_URL: AXESS,
  });
  const app = await buildApp(config, { logStream: sink });
  await app.ready();
  return { app, lines };
}

export function customerFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: CUSTOMER_ID,
    customerNumber: 'C-100',
    customerType: 'NATURAL',
    person: { firstName: 'Ada', lastName: 'Lovelace', dateOfBirth: '1990-12-10T00:00:00Z' },
    emails: [{ email: 'ada@example.com', isPrimary: true }],
    phones: [{ phoneNumber: '+15551234', isPrimary: true }],
    ...overrides,
  };
}
