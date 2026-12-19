# Admin bootstrap guide

The admin account model is **single-owner**: there is no public registration,
no password reset by email, and no default credentials anywhere (verified by
`tests/admin-security.test.ts`).

## First admin (one-time setup)

1. Generate a strong setup token and configure it as `ADMIN_SETUP_TOKEN`
   (>= 16 chars) in the environment secret store — never in source control.
2. Open `/admin/setup` while the `AdminUser` table is still empty.
3. Provide name, email and a password of at least 12 characters.
4. The endpoint verifies the token with a timing-safe comparison, creates the
   admin (scrypt-hashed password) and writes an audit row — atomically in one
   transaction. From then on `/admin/setup` returns **HTTP 410 permanently**
   (tested for GET and POST).

## Password change

Admin → Security → "Change password": requires the current password, enforces
12+ characters, re-hashes with scrypt, updates `passwordChangedAt` and
**revokes every other session** (rotation). Audited as `auth.password_change`.

## Sessions

- Lifetime: 7 days absolute expiry; cookie is HttpOnly, Secure (unconditional),
  host-only, SameSite from `COOKIE_SAMESITE`.
- Every session row records creation, last-seen (throttled to 1/min), IP and
  user agent (only when proxy attribution is trustworthy).
- Admin → Security lists all sessions with revoke buttons; password change
  revokes all others; logout revokes the current row.

## Sandbox helper (NOT for production)

`scripts/reset-admin-password.ts` resets the sandbox admin's password for
automated walkthroughs (credentials land in a 0600 temp file; delete it after
use — the Phase 6 walkthrough did exactly this). Production owners never use
this script: the one-time setup flow is the only path.
