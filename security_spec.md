# Security Specification — Лист із Нового року (CMS + CRM)

## 1. Data Invariants
1. **PII Isolation**: `/orders/{orderId}` and `/orders/{orderId}/media/{mediaId}` contain child names, parent emails, Telegram/phone numbers, and child photos. Only verified admins (`isAdmin()`) may `get`, `list`, `update`, or `delete` them.
2. **Public Submission Only**: Unauthenticated storefront visitors may only `create` an order with `status == 'new'`, `parentConsent == true`, empty `adminNotes`, empty `deliveryVideoUrl`, valid `orderNumber` (`^NY-[0-9]{6}$`), bounded `heroesNames` (1–5 strings), and exact server timestamps (`request.time`).
3. **Atomic Photo Attachment**: `/orders/{orderId}/media/photo` may only be created atomically alongside `/orders/{orderId}` (`existsAfter` check).
4. **Catalog Integrity**: `/settings/site`, `/scenarios/{scenarioId}`, and `/heroes/{heroId}` are publicly readable for the storefront, but mutations (`create`, `update`, `delete`) require verified `isAdmin()` with strict schema and size validation.
5. **No Self-Assigned Admin Roles**: `/admins/{uid}` is readable and writable exclusively by verified `isAdmin()`.
6. **Verified Email Gate**: Admin email bootstrap requires `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Order Read**: Anonymous user calls `getDoc('/orders/ord_1')` or `getDocs('/orders')`.
2. **Authenticated Non-Admin Order Read**: Signed-in non-admin Gmail user attempts to `list` `/orders`.
3. **Spoofed Unverified Admin Email**: User token has admin email but `email_verified: false`.
4. **Order Status Forgery on Create**: Public submitter creates `/orders/ord_2` with `status: 'paid'`.
5. **Shadow Field Injection on Create**: Public submitter adds ghost field `isVip: true` to `/orders/ord_3`.
6. **Missing Parent Consent**: Public submitter creates `/orders/ord_4` with `parentConsent: false`.
7. **Timestamp Forgery**: Public submitter sets `createdAt` to a backdated client timestamp instead of `request.time`.
8. **Orphaned Photo Upload**: Attacker creates `/orders/nonexistent/media/photo` without creating the parent order in the same batch.
9. **Oversized Payload / DoW Attack**: Attacker submits a 2MB string in `goodDeed` or a 1KB junk document ID.
10. **Non-Admin Price Tampering**: Non-admin user tries to `update` `/settings/site` to set `baseScenarioPrice: 1`.
11. **Self-Elevation to Admin**: Non-admin user tries to `create` `/admins/{theirUid}`.
12. **Immutable Order Number Tampering**: Even during update, changing `orderNumber` or `createdAt` on `/orders/{orderId}` is denied.
