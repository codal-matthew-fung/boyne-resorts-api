// Builds the OpenAPI document from the live route schemas, then converts it to a Postman
// collection. Run with `npm run generate:postman`. Both outputs are committed.
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import Converter from 'openapi-to-postmanv2';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const app = await buildApp(loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }));
await app.ready();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const spec = app.swagger() as any;
await app.close();

spec.servers = [{ url: '{{baseUrl}}' }];
writeFileSync('openapi/boyne-api.json', `${JSON.stringify(spec, null, 2)}\n`);

const convert = promisify(Converter.convert.bind(Converter));
const result = await convert(
  { type: 'json', data: spec },
  { folderStrategy: 'Tags', requestParametersResolution: 'Example' },
);
if (!result?.result || !result.output?.[0])
  throw new Error(`Postman conversion failed: ${result?.reason}`);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const collection = result.output[0].data as any;
collection.info.name = 'Boyne resorts API';
collection.variable = [
  { key: 'baseUrl', value: 'http://127.0.0.1:3000' },
  { key: 'email', value: '' },
  { key: 'password', value: '' },
  { key: 'accessToken', value: '' },
  { key: 'tenantId', value: '' },
  { key: 'customerId', value: '' },
];
// Every request sends the token the login request stored. Login and health send none.
collection.auth = {
  type: 'bearer',
  bearer: [{ key: 'token', value: '{{accessToken}}', type: 'string' }],
};

const LOGIN_SCRIPT = [
  'const body = pm.response.json();',
  "if (pm.response.code === 200) { pm.collectionVariables.set('accessToken', body.accessToken); pm.collectionVariables.set('tenantId', body.tenantId || ''); }",
];

// The generator fills examples with random strings. Replace them with usable values.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tidy(items: any[]): void {
  for (const item of items) {
    if (item.item) {
      tidy(item.item);
      continue;
    }
    const req = item.request;
    const path: string = req.url.path.join('/');
    for (const v of req.url.variable ?? []) {
      if (v.key === 'customerId') v.value = '{{customerId}}';
    }
    for (const q of req.url.query ?? []) {
      if (q.key === 'email') q.disabled = true;
    }
    if (path.endsWith('auth/login')) {
      req.auth = { type: 'noauth' };
      req.body.raw = JSON.stringify({ email: '{{email}}', password: '{{password}}' }, null, 2);
      item.event = [{ listen: 'test', script: { type: 'text/javascript', exec: LOGIN_SCRIPT } }];
    } else if (path === 'health') {
      req.auth = { type: 'noauth' };
    } else if (path.endsWith('customers') && req.method === 'POST') {
      req.body.raw = JSON.stringify({ firstName: 'Grace', lastName: 'Hopper' }, null, 2);
    } else if (req.method === 'PATCH') {
      req.body.raw = JSON.stringify({ firstName: 'Grace', lastName: 'Murray' }, null, 2);
    } else if (path.endsWith('orders')) {
      req.header.push({ key: 'X-Tenant-ID', value: '{{tenantId}}' });
    }
    // Drop the auto-generated sample responses, which hold the same random data.
    item.response = [];
  }
}
tidy(collection.item);
writeFileSync(
  'postman/boyne-api.postman_collection.json',
  `${JSON.stringify(collection, null, 2)}\n`,
);
console.log('Wrote openapi/boyne-api.json and postman/boyne-api.postman_collection.json');
