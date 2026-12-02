import { AsyncLocalStorage } from 'node:async_hooks';
import type { FastifyBaseLogger } from 'fastify';

/** Per-request data that code far from the route (adapters, fetch wrappers) needs for logs. */
export interface RequestContext {
  requestId: string;
  log: FastifyBaseLogger;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();
