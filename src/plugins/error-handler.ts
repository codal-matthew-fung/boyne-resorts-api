import type { FastifyError, FastifyInstance } from 'fastify';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CUSTOMER_NOT_FOUND'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'UPSTREAM_ERROR'
  | 'NOT_READY'
  | 'INTERNAL_ERROR';

/** The one error shape every response uses. */
export interface ErrorBody {
  code: ErrorCode;
  message: string;
  requestId: string;
}

/**
 * An error the API returns on purpose. The message is safe for callers to see.
 * `cause` is logged for 5xx responses and never sent to the caller.
 */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;

  constructor(statusCode: number, code: ErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function body(code: ErrorCode, message: string, requestId: string): ErrorBody {
  return { code, message, requestId };
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: unknown, request, reply) => {
    const requestId = request.id;

    if (error instanceof ApiError) {
      if (error.statusCode >= 500) {
        request.log.error(
          { err: error.cause ?? error, code: error.code },
          `${error.code}: ${error.message}`,
        );
      } else {
        request.log.warn({ code: error.code }, `${error.code}: ${error.message}`);
      }
      return reply.status(error.statusCode).send(body(error.code, error.message, requestId));
    }

    const fastifyError = error as FastifyError;
    if (fastifyError.validation) {
      // Says which field failed, so a bad frontend payload is diagnosable from the log alone.
      request.log.warn(
        { code: 'VALIDATION_ERROR', issues: fastifyError.validation },
        `VALIDATION_ERROR: ${fastifyError.message}`,
      );
      return reply.status(400).send(body('VALIDATION_ERROR', fastifyError.message, requestId));
    }

    const statusCode = fastifyError.statusCode ?? 500;
    if (statusCode >= 500) {
      request.log.error({ err: fastifyError }, 'Unhandled error');
      return reply.status(500).send(body('INTERNAL_ERROR', 'Internal server error', requestId));
    }
    return reply
      .status(statusCode)
      .send(
        body(statusCode === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', fastifyError.message, requestId),
      );
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send(body('NOT_FOUND', 'Route not found', request.id)),
  );
}
