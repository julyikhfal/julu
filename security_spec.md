# Security Specification — RonaSort Firestore Rules

## 1. Data Invariants
1. **Verified Admin Only**: Only verified authenticated studio admins (`request.auth.token.email_verified == true` and either bootstrapped studio admin `cetakfotooo17@gmail.com` or an existing `/admins/{uid}` record) can read, create, update, or delete `/studioProfiles`, `/sessions`, and `/sessions/{sessionId}/photos`.
2. **Master Gate Sync**: Every `/sessions/{sessionId}/photos/{photoId}` write verifies that the parent `/sessions/{sessionId}` document exists and that `photo.sessionId == sessionId` and `photo.ownerId == parentSession.ownerId`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after document creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
4. **Strict Size & Key Bounds**: Every string has bounded `.size()`, every document enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and updates enforce `affectedKeys().hasOnly(...)`.
5. **No Self-Promotion**: Regular users cannot write to `/admins/{uid}` to grant themselves admin role.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated `get` / `list` on `/sessions` -> `PERMISSION_DENIED`.
2. Unverified email (`email_verified: false`) matching admin email -> `PERMISSION_DENIED`.
3. Non-admin user attempting to create `/admins/{uid}` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
4. Non-admin user attempting `get` on `/studioProfiles/{ownerId}` (PII email/phone) -> `PERMISSION_DENIED`.
5. Admin create `/sessions/{id}` with `ownerId` spoofed to another UID -> `PERMISSION_DENIED`.
6. Admin create `/sessions/{id}` with ghost field `{ isHack: true }` -> `PERMISSION_DENIED`.
7. Admin create `/sessions/{id}` with 2KB oversized `clientName` -> `PERMISSION_DENIED`.
8. Admin create `/sessions/{id}` with invalid `status: "hacked"` -> `PERMISSION_DENIED`.
9. Admin update `/sessions/{id}` changing `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
10. Admin create `/sessions/{id}/photos/{photoId}` where parent `/sessions/{id}` does not exist -> `PERMISSION_DENIED`.
11. Admin create `/sessions/{id}/photos/{photoId}` with mismatched `sessionId` -> `PERMISSION_DENIED`.
12. Document ID exceeding 128 chars or containing invalid symbols (`/`, `.`, spaces) -> `PERMISSION_DENIED`.
