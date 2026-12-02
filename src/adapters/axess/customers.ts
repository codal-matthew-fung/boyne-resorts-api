import createClient from 'openapi-fetch';
import { z } from 'zod';
import type { Customer, CustomerList } from '../../modules/customers/schemas.js';
import { AxessApiError, AxessResponseError } from './errors.js';
import type { paths } from './schema.js';

// Vendor shapes are validated here and mapped to our own models. Only the fields we read are listed.
const vendorDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/, 'expected a date')
  // The spec types this as date-time but documents YYYY-MM-DD. Keep the date part only.
  .transform((value) => value.slice(0, 10));

const vendorCustomer = z.object({
  id: z.guid(),
  customerNumber: z.string(),
  customerType: z.enum(['NATURAL', 'LEGAL']),
  person: z
    .object({
      firstName: z.string().nullish(),
      lastName: z.string().nullish(),
      dateOfBirth: vendorDate.nullish(),
    })
    .nullish(),
  company: z.object({ name: z.string().nullish() }).nullish(),
  emails: z.array(z.object({ email: z.string(), isPrimary: z.boolean() })).nullish(),
  phones: z
    .array(z.object({ phoneNumber: z.string().nullish(), isPrimary: z.boolean() }))
    .nullish(),
});

const vendorCustomerList = z.object({
  total: z.number().int(),
  data: z.array(vendorCustomer),
});

type VendorCustomer = z.infer<typeof vendorCustomer>;

function toCustomer(vendor: VendorCustomer): Customer {
  return {
    id: vendor.id,
    customerNumber: vendor.customerNumber,
    customerType: vendor.customerType,
    firstName: vendor.person?.firstName ?? null,
    lastName: vendor.person?.lastName ?? null,
    companyName: vendor.company?.name ?? null,
    dateOfBirth: vendor.person?.dateOfBirth ?? null,
    emails: (vendor.emails ?? []).map((entry) => ({
      email: entry.email,
      isPrimary: entry.isPrimary,
    })),
    phones: (vendor.phones ?? []).flatMap((entry) =>
      entry.phoneNumber ? [{ number: entry.phoneNumber, isPrimary: entry.isPrimary }] : [],
    ),
  };
}

/**
 * Customer reads against Axess. Every call uses the caller's own access token, which
 * Axess scopes to the tenant it was issued for.
 */
export class AxessCustomers {
  private readonly http;

  constructor(baseUrl: string, fetchImpl: typeof fetch = globalThis.fetch) {
    this.http = createClient<paths>({ baseUrl, fetch: fetchImpl });
  }

  /** Exact, case-insensitive email match. UpdateData is always false so reads never trigger provider refreshes. */
  async searchByEmail(accessToken: string, email: string): Promise<CustomerList> {
    const { status, data } = await this.authed(accessToken, (headers) =>
      this.http.GET('/api/v2/customers', {
        headers,
        params: { query: { Email: email, UpdateData: false, PageSize: 10 } },
      }),
    );
    if (status < 200 || status >= 300) {
      throw new AxessApiError(status);
    }
    const parsed = vendorCustomerList.safeParse(data);
    if (!parsed.success) {
      throw new AxessResponseError('customer list');
    }
    return {
      total: parsed.data.total,
      data: parsed.data.data.map(toCustomer),
    };
  }

  /** First page of customers for the caller's tenant, no email filter. */
  async listCustomers(accessToken: string, pageSize: number): Promise<CustomerList> {
    const { status, data } = await this.authed(accessToken, (headers) =>
      this.http.GET('/api/v2/customers', {
        headers,
        params: { query: { UpdateData: false, PageSize: pageSize } },
      }),
    );
    if (status < 200 || status >= 300) {
      throw new AxessApiError(status);
    }
    const parsed = vendorCustomerList.safeParse(data);
    if (!parsed.success) {
      throw new AxessResponseError('customer list');
    }
    return { total: parsed.data.total, data: parsed.data.data.map(toCustomer) };
  }

  /** Resolves to null when Axess reports the customer does not exist. */
  async getCustomer(accessToken: string, customerId: string): Promise<Customer | null> {
    const { status, data } = await this.authed(accessToken, (headers) =>
      this.http.GET('/api/v2/customers/{customerId}', {
        headers,
        params: { path: { customerId }, query: { UpdateData: false } },
      }),
    );
    if (status === 404) {
      return null;
    }
    if (status < 200 || status >= 300) {
      throw new AxessApiError(status);
    }
    const parsed = vendorCustomer.safeParse(data);
    if (!parsed.success) {
      throw new AxessResponseError('customer');
    }
    return toCustomer(parsed.data);
  }

  /** Runs one call with the caller's bearer token. A 401 is returned to the caller as-is. */
  private async authed(
    accessToken: string,
    call: (headers: Record<string, string>) => Promise<{ data?: unknown; response: Response }>,
  ): Promise<{ status: number; data: unknown }> {
    const { data, response } = await call({ Authorization: `Bearer ${accessToken}` });
    return { status: response.status, data };
  }
}
