import { requestContext } from '../../request-context.js';

const MAX_DETAIL = 300;
// The token endpoint can echo the caller's email or password in its error body.
const NEVER_READ_BODY = /\/auth\//;

/**
 * Wraps fetch so every Axess call leaves one log line: method, path, status and latency.
 * Query values and credentials are never logged, only the query parameter names.
 * The caller's request id is forwarded so an Axess-side trace can be matched to our logs.
 */
export function loggedFetch(inner: () => typeof fetch, upstream = 'axess'): typeof fetch {
  return async (input, init) => {
    const ctx = requestContext.getStore();
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (
      init?.method ?? (input instanceof Request ? input.method : 'GET')
    ).toUpperCase();
    const target = {
      upstream,
      method,
      path: url.pathname,
      query: [...url.searchParams.keys()],
    };

    let nextInit = init;
    if (ctx) {
      const headers = new Headers(
        init?.headers ?? (input instanceof Request ? input.headers : undefined),
      );
      if (!headers.has('x-request-id')) headers.set('x-request-id', ctx.requestId);
      nextInit = { ...init, headers };
    }

    const started = performance.now();
    try {
      const response = await inner()(input, nextInit);
      const durationMs = Math.round(performance.now() - started);
      const line = `${upstream} ${method} ${url.pathname} ${response.status} ${durationMs}ms`;
      const log = ctx?.log;
      if (log) {
        if (response.ok) {
          log.info({ ...target, status: response.status, durationMs }, line);
        } else {
          const detail = NEVER_READ_BODY.test(url.pathname)
            ? null
            : (
                await response
                  .clone()
                  .text()
                  .catch(() => '')
              ).slice(0, MAX_DETAIL) || null;
          log[response.status >= 500 ? 'error' : 'warn'](
            { ...target, status: response.status, durationMs, detail },
            line,
          );
        }
      }
      return response;
    } catch (error) {
      const durationMs = Math.round(performance.now() - started);
      // No stack here: the error handler logs the full error once when the request fails.
      const cause =
        error instanceof Error && error.cause instanceof Error ? error.cause.message : null;
      ctx?.log.error(
        { ...target, durationMs, cause },
        `${upstream} ${method} ${url.pathname} failed before a response: ${
          error instanceof Error ? error.message : 'unknown error'
        }${cause ? ` (${cause})` : ''}`,
      );
      throw error;
    }
  };
}
