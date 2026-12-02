import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './helpers/msw.js';

// Any request without a handler fails the test, so nothing reaches the real Axess.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
