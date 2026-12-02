import { AxessApiError } from '../../adapters/axess/errors.js';
import { ApiError } from '../../plugins/error-handler.js';
import type { Customer, CustomerList, CustomerName } from './schemas.js';
import type { CustomerOverlay } from './overlay.js';

/** Where customer data comes from. The Axess adapter implements this in app.ts. */
export interface CustomerSource {
  list(accessToken: string, pageSize: number): Promise<CustomerList>;
  searchByEmail(accessToken: string, email: string): Promise<CustomerList>;
  /** Resolves to null when the customer does not exist. */
  getById(accessToken: string, customerId: string): Promise<Customer | null>;
}

export interface CustomerService {
  list(accessToken: string): Promise<CustomerList>;
  findByEmail(accessToken: string, email: string): Promise<CustomerList>;
  getById(accessToken: string, customerId: string): Promise<Customer>;
  create(name: CustomerName): Customer;
  rename(accessToken: string, customerId: string, name: CustomerName): Promise<Customer>;
  remove(accessToken: string, customerId: string): Promise<void>;
}

const LIST_PAGE_SIZE = 50;

/** Axess rejected the caller's token. The caller needs to log in again. */
function mapUpstreamFailure(cause: unknown): ApiError {
  if (cause instanceof AxessApiError && cause.status === 401) {
    return new ApiError(401, 'UNAUTHORIZED', 'Log in again to continue');
  }
  return new ApiError(502, 'UPSTREAM_ERROR', 'Upstream service request failed', { cause });
}

function notFound(): ApiError {
  return new ApiError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found');
}

export function createCustomerService(
  source: CustomerSource,
  overlay: CustomerOverlay,
): CustomerService {
  async function fetchOne(accessToken: string, customerId: string): Promise<Customer> {
    // Deleted customers are gone to callers even if Axess still returns them.
    if (overlay.isDeleted(customerId)) {
      throw notFound();
    }
    const created = overlay.findCreated(customerId);
    if (created) {
      return created;
    }
    let remote: Customer | null;
    try {
      remote = await source.getById(accessToken, customerId);
    } catch (error) {
      throw mapUpstreamFailure(error);
    }
    if (remote === null) {
      throw notFound();
    }
    return overlay.withOverrides(remote);
  }

  return {
    async list(accessToken) {
      try {
        return overlay.applyToList(await source.list(accessToken, LIST_PAGE_SIZE));
      } catch (error) {
        throw mapUpstreamFailure(error);
      }
    },

    async findByEmail(accessToken, email) {
      try {
        return overlay.applyToList(await source.searchByEmail(accessToken, email.trim()));
      } catch (error) {
        throw mapUpstreamFailure(error);
      }
    },

    getById: fetchOne,

    create(name) {
      return overlay.create(name);
    },

    async rename(accessToken, customerId, name) {
      const current = await fetchOne(accessToken, customerId);
      return overlay.rename(current, name);
    },

    async remove(accessToken, customerId) {
      // Confirms the customer exists before deleting, so a missing id gets a 404.
      await fetchOne(accessToken, customerId);
      overlay.remove(customerId);
    },
  };
}
