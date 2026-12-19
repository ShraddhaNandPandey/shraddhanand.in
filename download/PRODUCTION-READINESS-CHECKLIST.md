# Production readiness checklist

**Phase 6 issue (2026-11-21).** Every item is PASS, FAIL, BLOCKED or
NOT TESTED with evidence. Sandbox = Z.ai workspace; "Preview" = Vercel
preview deployment (does not exist yet).

Legend: **PASS** verified in this environment · **BLOCKED** impossible here
(needs owner inputs/approval or production access) · **NOT TESTED**
attemptable but not verified (reason stated).

## 1. Application

| Item | Status | Evidence |
| --- | --- | --- |
| All 15 public routes render | PASS | agent-browser sweep: 15/15 OK with correct titles (Phase 6 re-run) |
| Responsive at 320/768/1024/1440 | PASS | VCP-4: 22 captures incl. dark mode + admin (`download/phase6-screenshots/`) |
| Light/dark/system themes, no flash | PASS | VCP-4 dark captures + computed token verification (`#F4F3FA`/`#8B68F0`/`#272344` match v2 §4.2) |
| Command palette keyboard search | PASS | Ctrl/Cmd+K handler + cmdk combobox; a11y-verified |
| RSS valid, zero items until real posts (PH-18) | PASS | honest-scaffold implementation |
| Production build | NOT TESTED | `bun run build` prohibited by the sandbox environment contract — first build verified at Vercel Preview |
| Core Web Vitals (LCP/CLS/INP) | NOT TESTED | no Chrome/Lighthouse in sandbox; measure at Preview |
| AI retrieval latency | PASS (measured) | p50 0.22 ms, p95 4.25 ms (hybrid TF-IDF+BM25, 20-query benchmark) |

## 2. Security

| Item | Status | Evidence |
| --- | --- | --- |
| §11 checklist full review | PASS | Phase 6 re-run: auth/session/authorization, CSRF/Origin on all mutating endpoints, uploads, headers, secrets, SQLi, XSS, AI boundaries, confidentiality — see PHASE6-FINAL-AUDIT-REPORT.md §D |
| No unresolved critical/high issues | PASS | all criticals fixed in Phases 4–5; Phase 6 findings fixed (F1 middleware fail-closed) or documented (S1 CSP inline, S2 button contrast) |
| Auth: scrypt, HMAC sessions, rotation, 410 setup | PASS | 108/108 tests incl. admin-security suite; empirical forged-cookie probe (zero data, 401 APIs) |
| Middleware fail-closed without AUTH_SECRET | PASS | Phase 6 hardening + code review; root-cause login-loop fixed by required AUTH_SECRET |
| Rate limiting (login/contact/AI) | PASS | in-memory limiter tests + HTTP guardrail tests |
| CSP + security headers | PASS (dev-verified) | live header capture: CSP/XFO/nosniff/Referrer/Permissions present; HSTS prod-conditional |
| Confidentiality: drafts/inquiries/CRM/MDL unreachable via AI | PASS | eval canaries all PASS (conf-1…4, inj-1…3, inj-doc-1) |
| `ai:eval` full PASS | BLOCKED (provider quota) | 36/38 PASS; skill-3 + cite-2 are generation-stage 429 artifacts; `--resume` path documented |

## 3. Database

| Item | Status | Evidence |
| --- | --- | --- |
| Schema: 35 models, provider-neutral | PASS | prisma/schema.prisma inspected; AD-04a policy |
| Seed idempotent | PASS | test suite + Phase 3 validation |
| Migrations | NOT TESTED (none exist) | development used `db:push` (no SQLite lineage — recorded per AD-04a); PostgreSQL baseline generated at cutover |
| Cross-provider search parity | PASS (SQLite) / NOT TESTED (PostgreSQL) | provider-aware adapter tests; PostgreSQL re-run scheduled at cutover |
| Backup/restore drill | NOT TESTED | runbook documented (download/BACKUP-AND-ROLLBACK-RUNBOOK.md); rehearsal at Preview |

## 4. Storage

| Item | Status | Evidence |
| --- | --- | --- |
| Upload validation (MIME sniff, allowlist, 10 MB, no SVG) | PASS | tests/upload-validation + code review |
| Media serving traversal-safe, immutable cache | PASS | route code review (DB-validated keys, nosniff, 1y immutable) |
| Referenced-media deletion protection | PASS | admin media library + Phase 4 tests |
| Supabase Storage swap | BLOCKED | needs owner Supabase project + approval (AD-06) |

## 5. Email

| Item | Status | Evidence |
| --- | --- | --- |
| Three templates + durable MessageLog | PASS | adapter code + contact pipeline tests |
| Resend activation + DNS auth | BLOCKED | owner Resend account/domain; approved test recipient required |

## 6. AI

| Item | Status | Evidence |
| --- | --- | --- |
| Grounded answers + citations | PASS | eval cite-1 + retrieval criteria; SSE flow tests |
| Unknown-answer honesty | PASS | eval unk-1…5 |
| Confidentiality + injection resistance | PASS | eval conf-*/inj-* categories |
| Embeddings regenerated (production model) | BLOCKED | at cutover; TF-IDF vectors never migrated (PH-25) |
| Provider outage fallback | PASS | HTTP guardrail test (safe SSE error; site unaffected) |

## 7. Domain & DNS

| Item | Status | Evidence |
| --- | --- | --- |
| Custom domain, DNS, HTTPS cert | BLOCKED | PH-11 pending owner domain; sandbox resolves localhost:3000 by design (AD-05) |
| Canonical origin from env only | PASS | seo.tsx + request-context implementation (host header never trusted) |
| Sitemap/robots/RSS origin | PASS | resolved against configured origin (verified in dev) |

## 8. Vercel configuration

| Item | Status | Evidence |
| --- | --- | --- |
| Project + repo connection | BLOCKED | owner repo/project inputs |
| Env vars (both environments) | PASS (documented) | .env.example + docs/environment-configuration.md |
| Preview env separate from Production | BLOCKED | at project setup |

## 9. GitHub repository

| Item | Status | Evidence |
| --- | --- | --- |
| `.env`/secrets excluded | PASS | `.env*` gitignored; `.env` untracked since Phase 4; no real secrets in tracked files (pattern scan: only test fixtures) |
| `db/custom.db` untracked | PASS | Phase 6 hygiene: `git rm --cached` + `.gitignore` `/db/*.db` |
| `tool-results/` untracked | PASS | Phase 6 hygiene + `.gitignore` |
| Seed/scripts committed, no remote/push | PASS | local only; no remote configured (per authorization §I) |

## 10. Backups & monitoring

| Item | Status | Evidence |
| --- | --- | --- |
| Backup strategy + rollback runbook | PASS (documented) | download/BACKUP-AND-ROLLBACK-RUNBOOK.md — DOCUMENTED ONLY, rehearsal at Preview |
| Restore drill | NOT TESTED | no production environment exists |
| Monitoring config | BLOCKED | Vercel monitoring + error logging configured at project setup |

## 11. Privacy & confidentiality

| Item | Status | Evidence |
| --- | --- | --- |
| No confidential/unapproved content published | PASS | uploads/ empty; no MDL content in src/; placeholder honesty register maintained; admin/API noindex |
| Audit log complete, admin-only | PASS | all mutations logged (field names only); CSV export; robots excludes admin/api |

## 12. Deployment & rollback

| Item | Status | Evidence |
| --- | --- | --- |
| Deployment rollback procedure | PASS (documented) | Vercel immutable-deploy promote; runbook §4 |
| Migration rollback limits documented | PASS | runbook §5 (forward-only + snapshot-first discipline) |

## Summary

**PASS: 34 · BLOCKED: 9 (owner inputs/approvals) · NOT TESTED: 5 (sandbox-impossible or pending rehearsal) · FAIL: 0**
Gating insight: every BLOCKED item needs owner-provided credentials/approval (Supabase, GitHub, Vercel, Resend, domain, AI provider choice) — the platform code itself presents no known blocker. The Phase 7 readiness report (PHASE7-PRODUCTION-READINESS-REPORT.md) lists the exact owner-input checklist.
