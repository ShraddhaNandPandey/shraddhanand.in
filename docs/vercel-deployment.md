# Vercel deployment guide

Production deployment is **owner-gated** (Phase 7 §15): the steps below are
the prepared procedure, not an authorization to execute.

## Project setup

1. Owner connects the GitHub repository to the correct Vercel project (verify
   project identity — never assume an existing project belongs to this
   portfolio). Production branch: `main`.
2. Two environments: **Preview** (every branch/PR) and **Production**.
   Keep their variables separate (secrets differ).

## Environment variables

Configure per docs/environment-configuration.md:

- Production: `DATABASE_URL` (pooled), `DIRECT_URL` (migrations),
  `NEXT_PUBLIC_SITE_URL` (custom domain), `AUTH_SECRET`, `ADMIN_SETUP_TOKEN`,
  `TRUSTED_PROXY_MODE=platform`, `COOKIE_SAMESITE`, `ALLOWED_EXTRA_HOSTS`,
  storage settings (Supabase), Resend settings, AI provider settings.
- Preview: same shape, **separate credentials** (scratch database, no public
  email, AI provider per owner decision).
- Never expose server secrets via `NEXT_PUBLIC_*`.

## Build

- Output: `output: "standalone"` (next.config.ts) — Vercel handles it natively.
- `typescript.ignoreBuildErrors` is currently true (scaffold default). The
  recommended Phase 7 action is setting it to `false` for the production
  build once Preview verifies green (src/ typechecks clean today).
- `bun run build` is prohibited in the Z.ai sandbox by the environment
  contract — the first real production build happens on Vercel Preview
  (recorded as NOT TESTED in the readiness checklist with this reason).

## Domains and HTTPS (owner-approved only)

1. Add the custom domain to the Vercel project; follow the rendered DNS
   instructions (A/CNAME). **Do not modify existing DNS without owner
   approval.**
2. Verify: DNS records, assignment, HTTPS certificate issue, canonical origin
   (equals `NEXT_PUBLIC_SITE_URL`), redirect behavior (www/apex → canonical),
   hostname allowlist (`ALLOWED_EXTRA_HOSTS` for the vercel.app preview host),
   trusted-proxy behavior with `TRUSTED_PROXY_MODE=platform`, Secure cookies,
   sitemap/robots/RSS URLs reflecting the new origin.

## Admin bootstrap on production

Use the one-time `/admin/setup` flow with a fresh `ADMIN_SETUP_TOKEN`
(docs/admin-bootstrap.md). Verify login, session expiry, logout, revocation
and the endpoint's HTTP 410 afterwards. Never put the token in logs, repos or
deployment output.

## Post-deploy smoke tests

Run the §12 smoke list from the Phase 7 authorization (public routes, admin,
backend, AI) against **Preview first**, then Production. Do not announce
success until the actual deployed application passes. Rollback: redeploy the
previous immutable deployment from the Vercel dashboard (see runbook).
