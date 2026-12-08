# StyleIn Solutions — Firestore Security Specification

## 1. Data Invariants
1. **Strict Single-Tenant / Admin Ownership**: Every document in `settings`, `services`, `customers`, `invoices`, and `payments` MUST carry an `ownerId` equal to `request.auth.uid` (verified Google account).
2. **PII Isolation**: Customer records (`phone`, `email`, `address`) and company settings are strictly readable and writable ONLY by their verified owner (`existing().ownerId == request.auth.uid`) or verified admin (`javedpak@gmail.com` with `email_verified == true`).
3. **Relational Integrity**: An invoice or payment MUST reference an existing customer document in `/customers/{customerId}` owned by `request.auth.uid`. Orphaned invoices or cross-tenant references are forbidden.
4. **Immutable Audit Fields**: `ownerId`, `createdAt` (and `customerId` on invoices/payments) are immutable after creation. All `createdAt` and `updatedAt` timestamps MUST equal `request.time`.
5. **Volumetric & Schema Bounds**: Every string field enforces strict `.size()` bounds matching `firebase-blueprint.json`; `invoice.items` is strictly bounded to `1..25` items; payment `method` is restricted to `['Cash', 'Bank Transfer', 'JazzCash', 'Easypaisa']`; shadow/ghost keys are blocked via `hasOnly()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Customer Read**: Unauthenticated `get` on `/customers/cust_1` -> MUST be `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Authenticated user with `email: 'javedpak@gmail.com'` and `email_verified: false` attempting `get` on `/customers/cust_1` -> MUST be `PERMISSION_DENIED`.
3. **Cross-Tenant PII Read**: Authenticated verified user B attempting `get` on user A's `/customers/cust_1` -> MUST be `PERMISSION_DENIED`.
4. **Blanket List Scraping**: Authenticated verified user attempting `list` on `/customers` without `where('ownerId', '==', uid)` -> MUST be `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: User A creating `/customers/cust_evil` with `ownerId: 'user_B'` -> MUST be `PERMISSION_DENIED`.
6. **Shadow Field Injection on Create**: Creating `/customers/cust_2` with extra field `isAdmin: true` -> MUST be `PERMISSION_DENIED`.
7. **Shadow Field Injection on Update**: Updating `/customers/cust_1` with extra key `creditLimit: 999999` -> MUST be `PERMISSION_DENIED`.
8. **ID Poisoning Attack**: Creating `/customers/bad$id..with..slashes` or a 200-char ID -> MUST be `PERMISSION_DENIED`.
9. **Orphaned Invoice Creation**: Creating `/invoices/inv_orphan` referencing a non-existent `customerId: 'cust_missing'` -> MUST be `PERMISSION_DENIED`.
10. **Unbounded Array / Resource Exhaustion**: Creating `/invoices/inv_huge` with 30 line items (`items.size() > 25`) or a 500KB string -> MUST be `PERMISSION_DENIED`.
11. **Invalid Payment Method Enum**: Creating `/payments/pay_bad` with `method: 'Crypto'` -> MUST be `PERMISSION_DENIED`.
12. **Timestamp / Immutability Tampering**: Updating `/customers/cust_1` to alter `createdAt`, `ownerId`, or supplying client-forged `updatedAt != request.time` -> MUST be `PERMISSION_DENIED`.
