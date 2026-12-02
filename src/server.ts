import { buildApp } from './app.js';
import { loadConfig } from './config.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const app = await buildApp(config);

  // Containers and process managers stop us with SIGTERM. Finish in-flight requests first.
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      app.log.info({ signal }, `${signal} received, shutting down`);
      app.close().then(
        () => process.exit(0),
        (error: unknown) => {
          app.log.error({ err: error }, 'Shutdown failed');
          process.exit(1);
        },
      );
    });
  }
  process.on('unhandledRejection', (reason) => {
    app.log.fatal({ err: reason }, 'Unhandled promise rejection');
    process.exit(1);
  });

  // Bound to loopback: the POC has no inbound authentication yet.
  await app.listen({ port: config.PORT, host: '127.0.0.1' });
  // Non-secret settings only. Never add credentials here.
  app.log.info(
    {
      env: config.NODE_ENV,
      logLevel: config.LOG_LEVEL,
      axessBaseUrl: config.AXESS_BASE_URL,
      tenantCode: config.AXESS_TENANT_CODE,
    },
    `boyne-resorts-apis ready on http://127.0.0.1:${config.PORT} (docs at /docs)`,
  );
}

main().catch((error: unknown) => {
  const reason = error instanceof Error ? error.message : 'unknown error';
  console.error(`Failed to start: ${reason}`);
  process.exit(1);
});
