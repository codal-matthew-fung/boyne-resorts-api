import { AxessAuthError } from '../../adapters/axess/errors.js';
import type { PasswordLoginResult } from '../../adapters/axess/auth.js';
import { ApiError } from '../../plugins/error-handler.js';
import type { ResortSlug } from '../../resorts.js';
import type { LoginResponse } from './schemas.js';

/** Where login comes from. The Axess adapter implements this in app.ts. */
export interface AuthSource {
  loginWithPassword(
    tenantCode: string,
    email: string,
    password: string,
  ): Promise<PasswordLoginResult>;
}

export interface AuthService {
  login(resort: ResortSlug, email: string, password: string): Promise<LoginResponse>;
}

/** Axess rejects bad credentials with a client error status. Anything else is an upstream failure. */
function mapLoginFailure(error: unknown): ApiError {
  if (error instanceof AxessAuthError && [400, 401, 403].includes(error.status)) {
    return new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  return new ApiError(502, 'UPSTREAM_ERROR', 'Upstream service request failed', { cause: error });
}

export function createAuthService(
  source: AuthSource,
  tenantByResort: Record<ResortSlug, string>,
): AuthService {
  return {
    async login(resort, email, password) {
      let session: PasswordLoginResult;
      try {
        session = await source.loginWithPassword(tenantByResort[resort], email.trim(), password);
      } catch (error) {
        throw mapLoginFailure(error);
      }
      return { accessToken: session.accessToken, tenantId: session.tenantId };
    },
  };
}
