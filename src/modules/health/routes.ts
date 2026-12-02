import type { FastifyPluginAsync } from 'fastify';

// Liveness only. There is no standing upstream credential to check, and per-user Axess
// calls report their own failures.
export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', { schema: { tags: ['Health'] } }, async () => ({ status: 'ok' }));
};
