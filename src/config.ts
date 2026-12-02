import { z } from 'zod';

// The API holds no standing Axess credential. Callers log in with their own email and
// password, and Axess tokens from that login are passed through on each request.
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    AXESS_BASE_URL: z.url().default('https://gatlinburg_staging.us.cloud.hosted.ax/ai/sales'),
    AXESS_TENANT_CODE: z.string().min(2).max(30).default('gatlinburg_staging'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    /** Human-readable logs. Defaults to on outside production. Set LOG_PRETTY=false for JSON. */
    LOG_PRETTY: z.enum(['true', 'false']).optional(),
  })
  .transform((env) => ({
    ...env,
    LOG_PRETTY: env.LOG_PRETTY ? env.LOG_PRETTY === 'true' : env.NODE_ENV === 'development',
  }));

export type Config = z.infer<typeof envSchema>;

/**
 * Reads and validates environment configuration. Error messages name the variables
 * that failed but never echo their values, so secrets stay out of logs.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid configuration for: ${names}`);
  }
  return parsed.data;
}
