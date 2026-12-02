import type { FastifyRequest } from 'fastify';
import { ApiError } from './error-handler.js';

/** Reads the caller's access token from the Authorization header, as issued by the login route. */
export function accessTokenFrom(request: FastifyRequest): string {
  const match = /^Bearer (.+)$/.exec(request.headers.authorization ?? '');
  if (!match?.[1]) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Log in to continue');
  }
  return match[1];
}

/** Reads the tenant guid for Axess tenant-scoped calls, sent as X-Tenant-ID. */
export function tenantIdFrom(request: FastifyRequest): string {
  const value = request.headers['x-tenant-id'];
  if (typeof value !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(value)) {
    throw new ApiError(400, 'BAD_REQUEST', 'X-Tenant-ID header is required');
  }
  return value;
}
