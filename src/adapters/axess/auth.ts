import { z } from 'zod';
import { AxessAuthError, AxessResponseError } from './errors.js';

export interface PasswordLoginRequest {
  baseUrl: string;
  tenantCode: string;
  email: string;
  password: string;
}

export interface PasswordLoginResult {
  accessToken: string;
  /** Tenant guid from the token response. Sent as X-Tenant-ID on tenant-scoped calls. */
  tenantId: string | null;
}

// Per the Axess Sales API docs, GetAuthTokenResponse. tenant_id is returned when scope is used.
const tokenResponse = z.object({
  access_token: z.string().min(1),
  tenant_id: z.string().nullish(),
});

/**
 * Exchanges an email and password for an access token. The Axess token endpoint takes
 * the email as client_id and the password as client_secret, scoped to the tenant.
 * Nothing here logs the credentials.
 */
export async function loginWithPassword(
  request: PasswordLoginRequest,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<PasswordLoginResult> {
  const response = await fetchImpl(`${request.baseUrl}/auth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: request.email,
      client_secret: request.password,
      scope: request.tenantCode,
    }),
  });
  if (!response.ok) {
    throw new AxessAuthError(response.status);
  }
  const parsed = tokenResponse.safeParse(await response.json());
  if (!parsed.success) {
    throw new AxessResponseError('token');
  }
  return { accessToken: parsed.data.access_token, tenantId: parsed.data.tenant_id ?? null };
}
