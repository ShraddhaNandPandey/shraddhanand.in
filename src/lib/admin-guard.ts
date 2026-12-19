/**
 * Admin authentication guard — PLACEHOLDER (AD-05, Phase 4 scope).
 *
 * Phase 1 only establishes the mount point. Phase 4 replaces this stub with
 * the real implementation: scrypt credentials + signed session cookie,
 * `requireAdmin()` invoked in every admin route handler and server action,
 * one-time setup flow, session listing/revocation (see ARCHITECTURE-DECISIONS
 * AD-05). Nothing here performs authorization yet — admin UI is shell-only,
 * no data is exposed, and no client-side authorization assumption is made.
 */
export function requireAdminPlaceholder(): {
  guarded: false;
  phase: 4;
} {
  return { guarded: false, phase: 4 };
}
