import helmet from '@fastify/helmet';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { loggedFetch } from './adapters/axess/logged-fetch.js';
import { AxessCustomers, AxessOrders, loginWithPassword } from './adapters/axess/index.js';
import type { Config } from './config.js';
import { authRoutes } from './modules/auth/routes.js';
import { type AuthSource, createAuthService } from './modules/auth/service.js';
import { bookingRoutes } from './modules/bookings/routes.js';
import { createBookingService } from './modules/bookings/service.js';
import { customerRoutes } from './modules/customers/routes.js';
import { CustomerOverlay } from './modules/customers/overlay.js';
import { type CustomerSource, createCustomerService } from './modules/customers/service.js';
import { healthRoutes } from './modules/health/routes.js';
import { loggingOptions, registerRequestLogging } from './plugins/logging.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { registerDocs } from './plugins/swagger.js';
import type { ResortSlug } from './resorts.js';

export interface AppDependencies {
  /** Replaces global fetch for outbound vendor calls. Tests pass a fake here. */
  fetchImpl?: typeof fetch;
  /** Sends log lines here instead of stdout. Tests use it to assert on logging. */
  logStream?: NodeJS.WritableStream;
}

/** Builds the Fastify app without listening. Tests use app.inject() on the result. */
export async function buildApp(config: Config, deps: AppDependencies = {}) {
  const app = Fastify(loggingOptions(config, deps.logStream));
  registerRequestLogging(app);
  // Every Axess call goes through this, so each one is logged with latency and the request id.
  // Resolved per call so tests can swap globalThis.fetch after the app is built.
  const fetchImpl = loggedFetch(() => deps.fetchImpl ?? globalThis.fetch);

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);

  await app.register(helmet);
  await registerDocs(app);

  // Each resort maps to one Axess tenant. The Record type forces a mapping for every resort.
  const tenantByResort: Record<ResortSlug, string> = { gatlinburg: config.AXESS_TENANT_CODE };

  // No standing Axess credential: login uses the caller's email and password, and customer
  // reads use the access token that login returned.
  const customers = new AxessCustomers(config.AXESS_BASE_URL, fetchImpl);
  const customerSource: CustomerSource = {
    list: (accessToken, pageSize) => customers.listCustomers(accessToken, pageSize),
    searchByEmail: (accessToken, email) => customers.searchByEmail(accessToken, email),
    getById: (accessToken, customerId) => customers.getCustomer(accessToken, customerId),
  };

  await app.register(healthRoutes);
  await app.register(customerRoutes, {
    service: createCustomerService(customerSource, new CustomerOverlay()),
  });

  const authSource: AuthSource = {
    loginWithPassword: (tenantCode, email, password) =>
      loginWithPassword({ baseUrl: config.AXESS_BASE_URL, tenantCode, email, password }, fetchImpl),
  };
  await app.register(authRoutes, {
    service: createAuthService(authSource, tenantByResort),
  });

  const orders = new AxessOrders(config.AXESS_BASE_URL, fetchImpl);
  await app.register(bookingRoutes, {
    service: createBookingService({
      list: (accessToken, tenantId, pageSize) => orders.list(accessToken, tenantId, pageSize),
    }),
  });

  return app;
}
