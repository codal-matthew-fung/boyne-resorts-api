# boyne-resorts-apis

API layer between the Boyne frontend and third parties (Axess today). Fastify, Zod, ESM, TypeScript.

## Quick start

```sh
npm install
cp .env.example .env   # then edit
npm run dev            # http://127.0.0.1:3000, docs at /docs
```

## Scripts

| Script                     | What it does                                                |
| -------------------------- | ----------------------------------------------------------- |
| `npm run dev`              | Watch mode, readable logs, loads `.env`                     |
| `npm test`                 | Run the test suite once                                     |
| `npm run test:watch`       | Re-run tests on change                                      |
| `npm run test:coverage`    | Tests with a coverage report                                |
| `npm run check`            | Typecheck, lint and tests. Run before pushing               |
| `npm run lint` / `format`  | ESLint / Prettier                                           |
| `npm run generate:postman` | Rebuild `openapi/boyne-api.json` and the Postman collection |
| `npm run generate:types`   | Regenerate Axess types from `openapi/sales-api.yaml`        |

## Logging

- Dev (`NODE_ENV=development`) prints readable lines. Anything else prints JSON. Override with `LOG_PRETTY=true|false`.
- Level comes from `LOG_LEVEL` (default `info`). Use `debug` to see health probes.
- One line per request: `GET /v1/gatlinburg/orders 403 212ms`, tagged with `[requestId]`.
- One line per Axess call: `axess GET /ai/sales/api/v2/orders 403 180ms`. Non-2xx adds a truncated response detail.
- 4xx responses log their error `code`. Validation failures log which field failed.
- Every response carries `x-request-id`. A safe inbound `x-request-id` is reused, and it is forwarded to Axess, so one id follows a request across systems.
- Never logged: passwords, tokens, `Authorization`, query values (emails). Query parameter names are logged. Tests enforce this in `tests/routes/logging.test.ts`.

To find everything for one failing request, search the logs for its `x-request-id`.

## Tests

Vitest with `app.inject()` for route tests and msw for Axess. No test reaches the network: an unmocked request fails the test. Mock helpers live in `tests/helpers/axess.ts`. When Axess changes a payload, update the fixture and the adapter's Zod schema together.

## Layout

`src/modules/<domain>/{routes,schemas,service}.ts` for what the frontend sees, `src/adapters/<vendor>` for vendor code, `src/plugins` for cross-cutting Fastify pieces. `app.ts` builds the app, `server.ts` starts it.
