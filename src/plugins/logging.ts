import { randomUUID } from 'node:crypto';
import { type FastifyInstance, type FastifyServerOptions, LogController } from 'fastify';
import type { Config } from '../config.js';
import { requestContext } from '../request-context.js';

const REQUEST_ID_HEADER = 'x-request-id';
// Inbound ids are echoed into logs and headers, so accept only short, boring values.
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;
// Probes and the docs UI would drown out real traffic, so they log at debug.
const QUIET_PATHS = /^\/(health|docs)(\/|$)/;

function pathOf(url: string | undefined): string {
  return (url ?? '').split('?')[0] ?? '';
}

/**
 * Fastify server options for logging and request ids.
 * Dev gets a readable one-line-per-event format, everything else gets JSON.
 */
export function loggingOptions(
  config: Config,
  stream?: NodeJS.WritableStream,
): Pick<FastifyServerOptions, 'logger' | 'genReqId' | 'logController'> {
  return {
    genReqId: (req) => {
      const inbound = req.headers[REQUEST_ID_HEADER];
      return typeof inbound === 'string' && SAFE_REQUEST_ID.test(inbound) ? inbound : randomUUID();
    },
    // registerRequestLogging writes one summary line per request instead of two.
    logController: new LogController({ disableRequestLogging: true, requestIdLogLabel: 'reqId' }),
    logger: {
      level: config.LOG_LEVEL,
      ...(stream ? { stream } : {}),
      // Safety net: these never reach a log line even if someone logs a whole object.
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          '*.password',
          '*.client_secret',
          '*.accessToken',
          '*.access_token',
        ],
        censor: '[redacted]',
      },
      serializers: {
        // Query strings carry customer search terms (email), so log the path only.
        req: (req: { method?: string; url?: string }) => ({
          method: req.method ?? 'UNKNOWN',
          url: pathOf(req.url),
        }),
      },
      ...(config.LOG_PRETTY
        ? {
            transport: {
              target: 'pino-pretty',
              options: {
                colorize: true,
                translateTime: 'HH:MM:ss.l',
                ignore: 'pid,hostname,req,res,responseTime',
                messageFormat: '{if reqId}[{reqId}] {end}{msg}',
              },
            },
          }
        : {}),
    },
  };
}

/** Request id on every response, one summary line per request, and context for upstream logs. */
export function registerRequestLogging(app: FastifyInstance): void {
  app.addHook('onRequest', (request, _reply, done) => {
    requestContext.run({ requestId: request.id, log: request.log }, done);
  });

  app.addHook('onSend', async (request, reply) => {
    void reply.header(REQUEST_ID_HEADER, request.id);
  });

  app.addHook('onResponse', async (request, reply) => {
    const path = pathOf(request.raw.url);
    const status = reply.statusCode;
    const durationMs = Math.round(reply.elapsedTime);
    const level = QUIET_PATHS.test(path)
      ? 'debug'
      : status >= 500
        ? 'error'
        : status >= 400
          ? 'warn'
          : 'info';
    request.log[level](
      { statusCode: status, durationMs },
      `${request.method} ${path} ${status} ${durationMs}ms`,
    );
  });
}
