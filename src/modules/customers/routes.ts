import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { accessTokenFrom } from '../../plugins/request-auth.js';
import {
  customerListQuerySchema,
  customerListSchema,
  customerNameBodySchema,
  customerParamsSchema,
  customerSchema,
  resortParamsSchema,
} from './schemas.js';
import type { CustomerService } from './service.js';

export interface CustomerRoutesOptions {
  service: CustomerService;
}

export const customerRoutes: FastifyPluginAsync<CustomerRoutesOptions> = async (
  app,
  { service },
) => {
  const typed = app.withTypeProvider<ZodTypeProvider>();

  typed.get(
    '/v1/:resort/customers',
    {
      schema: {
        tags: ['Customers'],
        summary: 'List customers, or find them by exact email when email is given',
        params: resortParamsSchema,
        querystring: customerListQuerySchema,
        response: { 200: customerListSchema },
      },
    },
    async (request) => {
      const token = accessTokenFrom(request);
      return request.query.email
        ? service.findByEmail(token, request.query.email)
        : service.list(token);
    },
  );

  typed.post(
    '/v1/:resort/customers',
    {
      schema: {
        tags: ['Customers'],
        summary: 'Create a customer (POC stub, in memory)',
        params: resortParamsSchema,
        body: customerNameBodySchema,
        response: { 201: customerSchema },
      },
    },
    async (request, reply) => {
      accessTokenFrom(request);
      reply.code(201);
      return service.create(request.body);
    },
  );

  typed.get(
    '/v1/:resort/customers/:customerId',
    {
      schema: {
        tags: ['Customers'],
        summary: 'Get a customer by id',
        params: customerParamsSchema,
        response: { 200: customerSchema },
      },
    },
    async (request) => service.getById(accessTokenFrom(request), request.params.customerId),
  );

  typed.patch(
    '/v1/:resort/customers/:customerId',
    {
      schema: {
        tags: ['Customers'],
        summary: 'Change a customer name (POC stub, in memory)',
        params: customerParamsSchema,
        body: customerNameBodySchema,
        response: { 200: customerSchema },
      },
    },
    async (request) =>
      service.rename(accessTokenFrom(request), request.params.customerId, request.body),
  );

  typed.delete(
    '/v1/:resort/customers/:customerId',
    {
      schema: {
        tags: ['Customers'],
        summary: 'Delete a customer (POC stub, in memory)',
        params: customerParamsSchema,
      },
    },
    async (request, reply) => {
      await service.remove(accessTokenFrom(request), request.params.customerId);
      reply.code(204);
      return reply.send();
    },
  );
};
