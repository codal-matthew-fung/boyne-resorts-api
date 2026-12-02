import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { authParamsSchema, loginBodySchema, loginResponseSchema } from './schemas.js';
import type { AuthService } from './service.js';

export interface AuthRoutesOptions {
  service: AuthService;
}

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (app, { service }) => {
  const typed = app.withTypeProvider<ZodTypeProvider>();

  typed.post(
    '/v1/:resort/auth/login',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Log in with email and password',
        params: authParamsSchema,
        body: loginBodySchema,
        response: { 200: loginResponseSchema },
      },
    },
    async (request) =>
      service.login(request.params.resort, request.body.email, request.body.password),
  );
};
