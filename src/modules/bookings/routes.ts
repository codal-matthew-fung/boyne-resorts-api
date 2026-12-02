import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { accessTokenFrom, tenantIdFrom } from '../../plugins/request-auth.js';
import { bookingListSchema, resortParamsSchema } from './schemas.js';
import type { BookingService } from './service.js';

export interface BookingRoutesOptions {
  service: BookingService;
}

export const bookingRoutes: FastifyPluginAsync<BookingRoutesOptions> = async (app, { service }) => {
  const typed = app.withTypeProvider<ZodTypeProvider>();

  typed.get(
    '/v1/:resort/orders',
    {
      schema: {
        tags: ['Orders'],
        summary: 'List orders (bookings) for the tenant, newest first',
        params: resortParamsSchema,
        response: { 200: bookingListSchema },
      },
    },
    async (request) => service.list(accessTokenFrom(request), tenantIdFrom(request)),
  );
};
