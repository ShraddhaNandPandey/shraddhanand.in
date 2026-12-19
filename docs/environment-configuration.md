# Environment configuration guide

Every variable reflects what the code actually reads. The authoritative,
copy-pasteable inventory with placeholders lives in `.env.example` (root).

## Environments

| | Sandbox (Z.ai) | Vercel Preview | Vercel Production |
| --- | --- | --- | --- |
| Database | SQLite (`db/custom.db`, gitignored) | Supabase PostgreSQL | Supabase PostgreSQL (separate credentials) |
| Storage | local `./uploads` + `/api/media` | Supabase Storage | Supabase Storage |
| Email | console + MessageLog row | Resend (test recipient) | Resend |
| AI | `zai` (z-ai-web-dev-sdk, no key) | provider chosen by owner | provider chosen by owner |
| Site URL | `http://localhost:3000` fallback (PH-11) | preview URL | custom domain |

**Keep Preview and Production credentials separate.** Never copy sandbox `.env`
values into Vercel without verifying the destination; never expose server
secrets through `NEXT_PUBLIC_*`.

## Required in Preview AND Production

| Variable | Purpose | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for every absolute URL (AD-05 — never from headers) | no |
| `AUTH_SECRET` | Session-cookie HMAC (>= 32 chars; middleware fails closed without it) | **yes** |
| `ADMIN_SETUP_TOKEN` | One-time first-admin bootstrap (410 after use) | **yes** |
| `DATABASE_URL` | Prisma pooled connection string | **yes** |
| `DIRECT_URL` | Prisma direct connection for migrations (PostgreSQL cutover) | **yes** |
| `TRUSTED_PROXY_MODE` | `platform` on Vercel (AD-05) | no |
| `COOKIE_SAMESITE` | `lax` production; `none` only if preview-iframe admin login is needed (PH-23) | no |
| `ALLOWED_EXTRA_HOSTS` | e.g. `<project>.vercel.app` alongside the canonical origin | no |

## Feature-activation variables (production)

| Feature | Variables | Default absent behavior |
| --- | --- | --- |
| Resend email | `RESEND_API_KEY`, `EMAIL_FROM` | emails formatted + logged to MessageLog only |
| Supabase Storage | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | local-disk adapter |
| openai-compatible AI | `AI_PROVIDER=openai-compatible`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | `zai` provider; `mock` for tests |
| Embeddings (cutover) | `AI_EMBEDDING_MODEL`, `AI_EMBEDDING_DIMENSIONS` | local TF-IDF (regenerated, never migrated) |
| Cron signing (future) | `CRON_SECRET` | in-process staleness sweep |

## Rotation and hygiene

- Rotate `AUTH_SECRET` → all sessions invalidated (signature change); rotate
  `ADMIN_SETUP_TOKEN` after bootstrap; never commit either (`.env*` is
  gitignored; `.env.example` carries placeholders only).
- `AUTH_SECRET` fail-fast: production boot refuses auth operations when the
  value is missing/short (Phase 6 hardening, `src/lib/adapters/auth.ts`).
