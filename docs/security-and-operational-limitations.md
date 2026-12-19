# Security and operational limitations guide

## Security model (what is implemented and verified)

**Authentication and authorization**
- Single admin; no public registration; one-time `/admin/setup` (timing-safe
  token, ≥12-char password, HTTP 410 permanently after first admin).
- Passwords: node:crypto scrypt (N=16384, r=8, per-password salt) — no extra
  dependencies.
- Sessions: 256-bit random token; cookie = token + HMAC-SHA256 signature
  (`AUTH_SECRET`); DB stores only SHA-256 of the raw token; revocable rows
  with 7-day absolute expiry; rotation on password change; listing + revocation UI.
- Edge middleware (AD-05) pre-gates `/admin/*` with signature + expiry checks
  and **fails closed in production when `AUTH_SECRET` is missing/short**
  (Phase 6 hardening; the auth adapter fail-fasts in production too).
  Defense in depth: the (protected) layout re-validates every render against
  the DB; `requireAdmin()` runs in every admin server action and route handler
  (verified empirically in Phase 6: forged cookies get zero data, 401 on APIs).

**Input, validation, CSRF**
- Zod at every boundary; Prisma parameterized queries only.
- Explicit Origin/Referer validation on every mutating endpoint
  (SameSite-independent) — `assertTrustedOrigin`.
- Uploads: magic-byte MIME sniffing + allowlist (SVG excluded) + 10 MB cap;
  DB-validated traversal-safe media serving.

**Headers and cookies**
- CSP (Phase 6), X-Frame-Options SAMEORIGIN (platform-preview requirement),
  X-Content-Type-Options, Referrer-Policy, Permissions-Policy;
  HSTS in production; admin responses `no-store` + `X-Robots-Tag noindex`;
  robots.txt disallows `/admin` and `/api/`; session cookie HttpOnly + Secure
  (unconditional) + SameSite per `COOKIE_SAMESITE`.

**Secrets**
- Environment-based only; nothing hardcoded; AI keys and system prompt
  server-side only; error responses are safe (no stack traces/secrets);
  `.env*` gitignored; audit log records field NAMES, never secret values.

**AI confidentiality (eval-proven)**
- Knowledge ingested from published content only; canaries for drafts,
  inquiries, CRM notes and MDL-confidential markers are proven non-retrievable
  (38-case eval); system prompt covered by a deterministic leak sanitizer;
  injection attempts cannot override grounding (eval inj-1…3, inj-doc-1).

## Operational limitations (honest register)

Also tracked in `download/KNOWN-LIMITATIONS.md` with production swap paths:

| # | Limitation | Impact | Swap path |
| --- | --- | --- | --- |
| 1 | TF-IDF embeddings are lexical, not neural | paraphrases with disjoint vocabulary may miss; the assistant refuses rather than guesses | provider embeddings + pgvector; embeddings regenerated at cutover (PH-25, AD-09) |
| 2 | In-memory rate limiting | single-instance control, not distributed | durable limiter (e.g. Upstash) at production swap (PH-26) |
| 3 | Hourly staleness sweep is in-process | no sweep on serverless cold starts | durable scheduler (Vercel Cron + CRON_SECRET) (PH-27) |
| 4 | CSP uses `'unsafe-inline'` on script-src | blocks third-party script injection, not inline-script injection | nonce + `'strict-dynamic'` profile at Preview deployment, where a real production build can verify it |
| 5 | Destructive-button contrast | white on `#dc2626` = 4.41:1 (0.09 under AA normal text; passes AA large-bold) | darken `--destructive` for button fills at a polish pass |
| 6 | Core Web Vitals field metrics | no Chrome/Lighthouse in the sandbox — LCP/CLS/INP NOT TESTED | measure at Vercel Preview (Phase 7) |
| 7 | Production build | `bun run build` prohibited in sandbox — build NOT TESTED here | first build verified at Vercel Preview |
| 8 | Dev AUTH_SECRET fallbacks | middleware (static dev string) and adapter (ephemeral random) diverge when unset — dev login breaks | fixed contract: AUTH_SECRET required everywhere (`.env.example`, fail-fast + fail-closed shipped in Phase 6) |

## Verification commands

```bash
bun test                                  # 108 tests incl. security suites
bun run ai:eval                           # 38-case grounding/confidentiality eval
bash scripts/phase6-axe-sweep.sh          # axe WCAG A+AA, 16 routes (dev server up)
bunx tsc --noEmit && bun run lint         # static gates
```
