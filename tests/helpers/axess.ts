import { http, HttpResponse } from 'msw';
import { AXESS } from './app.js';
import { server } from './msw.js';

export const axess = {
  token: (status = 200) =>
    server.use(
      http.post(`${AXESS}/auth/token`, () =>
        status === 200
          ? HttpResponse.json({
              access_token: 'tok_abc',
              tenant_id: '11111111-1111-4111-8111-111111111111',
            })
          : HttpResponse.json({ error: 'invalid_client' }, { status }),
      ),
    ),
  customers: (body: unknown, status = 200) =>
    server.use(
      http.get(`${AXESS}/api/v2/customers`, () => HttpResponse.json(body as object, { status })),
    ),
  customer: (id: string, body: unknown, status = 200) =>
    server.use(
      http.get(`${AXESS}/api/v2/customers/${id}`, () =>
        HttpResponse.json(body as object, { status }),
      ),
    ),
  orders: (body: unknown, status = 200) =>
    server.use(
      http.get(`${AXESS}/api/v2/orders`, () => HttpResponse.json(body as object, { status })),
    ),
};
