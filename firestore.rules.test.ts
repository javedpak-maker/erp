/**
 * Payload-First Security Test Specification for StyleIn Solutions Firestore Rules.
 * Verifies all 12 adversarial payloads from security_spec.md against the Eight Pillars.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Customer Read',
    collection: 'customers/cust_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isVerifiedUser() gate.',
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    collection: 'customers/cust_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'isAdmin() requires request.auth.token.email_verified == true.',
  },
  {
    id: 3,
    name: 'Cross-Tenant Customer PII Read',
    collection: 'customers/cust_userA',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by existing().ownerId == request.auth.uid.',
  },
  {
    id: 4,
    name: 'Unscoped Collection List Scraping',
    collection: 'customers',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list explicitly checks resource.data.ownerId == request.auth.uid.',
  },
  {
    id: 5,
    name: 'Owner Identity Spoofing on Create',
    collection: 'customers/cust_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'other_uid', name: 'Evil', phone: '03001111111', openingBalance: 0 },
    reason: 'isValidCustomer() enforces data.ownerId == request.auth.uid.',
  },
  {
    id: 6,
    name: 'Shadow Field Injection on Create',
    collection: 'customers/cust_shadow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'self_uid', name: 'Test', phone: '03001111111', openingBalance: 0, isAdmin: true },
    reason: 'Blocked by keys().hasOnly() allowlist in create rule.',
  },
  {
    id: 7,
    name: 'Shadow Field Injection on Update',
    collection: 'customers/cust_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { creditLimit: 999999 },
    reason: 'Blocked by affectedKeys().hasOnly() on update.',
  },
  {
    id: 8,
    name: 'Document ID Poisoning',
    collection: 'customers/invalid$id!@#',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isValidId(customerId) regex ^[a-zA-Z0-9_\\-]+$.',
  },
  {
    id: 9,
    name: 'Orphaned Invoice Creation',
    collection: 'invoices/inv_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { customerId: 'non_existent_customer' },
    reason: 'Blocked by exists() and parent customer ownerId check.',
  },
  {
    id: 10,
    name: 'Unbounded Invoice Items Array',
    collection: 'invoices/inv_huge',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { itemsCount: 30 },
    reason: 'Blocked by data.items.size() <= 25 guard.',
  },
  {
    id: 11,
    name: 'Invalid Payment Method Enum',
    collection: 'payments/pay_invalid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { method: 'Crypto', amount: 1000 },
    reason: 'Blocked by method in [Cash, Bank Transfer, JazzCash, Easypaisa].',
  },
  {
    id: 12,
    name: 'Immutable Field & Timestamp Forgery',
    collection: 'customers/cust_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'attacker', createdAt: '2020-01-01T00:00:00Z' },
    reason: 'Blocked by ownerId/createdAt immutability and updatedAt == request.time.',
  },
];
