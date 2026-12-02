import { randomUUID } from 'node:crypto';
import type { Customer, CustomerList, CustomerName } from './schemas.js';

/**
 * POC STUB. The Axess sales spec has no create, update or delete endpoints, so these writes
 * are kept in memory. They reset on restart, are shared by every caller, and are layered on
 * top of whatever Axess returns. Replace this class when the real write endpoints exist.
 */
export class CustomerOverlay {
  private readonly created = new Map<string, Customer>();
  private readonly renamed = new Map<string, CustomerName>();
  private readonly deleted = new Set<string>();

  isDeleted(id: string): boolean {
    return this.deleted.has(id);
  }

  findCreated(id: string): Customer | undefined {
    return this.created.get(id);
  }

  /** Applies name overrides and removes deleted customers from an Axess list. */
  applyToList(remote: CustomerList): CustomerList {
    const kept = remote.data.filter((customer) => !this.deleted.has(customer.id));
    const removedFromPage = remote.data.length - kept.length;
    const data = [
      ...this.created.values(),
      ...kept.map((customer) => this.withOverrides(customer)),
    ];
    return { total: remote.total + this.created.size - removedFromPage, data };
  }

  withOverrides(customer: Customer): Customer {
    const override = this.renamed.get(customer.id);
    return override ? { ...customer, ...override } : customer;
  }

  create(name: CustomerName): Customer {
    const id = randomUUID();
    const customer: Customer = {
      id,
      customerNumber: `POC-${id.slice(0, 8)}`,
      customerType: 'NATURAL',
      firstName: name.firstName,
      lastName: name.lastName,
      companyName: null,
      dateOfBirth: null,
      emails: [],
      phones: [],
    };
    this.created.set(id, customer);
    return customer;
  }

  rename(customer: Customer, name: CustomerName): Customer {
    const updated = { ...customer, ...name };
    if (this.created.has(customer.id)) {
      this.created.set(customer.id, updated);
    } else {
      this.renamed.set(customer.id, name);
    }
    return updated;
  }

  remove(id: string): void {
    this.created.delete(id);
    this.deleted.add(id);
  }
}
