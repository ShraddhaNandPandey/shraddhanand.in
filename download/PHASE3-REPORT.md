# PHASE 3 REPORT — Database and Backend (Remediation Execution)
## SHRADDHANAND. — AI Engineer Personal Brand & Portfolio Platform

**Report date:** 2026-11-21 · **Phase:** 3 (Database and backend) · **Status:** COMPLETE — all DoD checks passed · **Execution mode:** remediation

## 0. Why this phase ran under the Phase 4 authorization

The Phase 4 authorization opened with six mandatory preconditions. Verification found the workspace at **end of Phase 2** (git `42125a0`), not end of Phase 3: the Prisma schema was still the scaffold `User`/`Post` pair, `admin-guard.ts` was the Phase 1 stub, no API routes existed, and no Phase 3 report was present. Phase 3 had never been executed in this workspace. Because the Master Prompt forbids skipping a phase's DoD gate (§17) and Phase 4 depends on the Phase 3 schema + adapters (IMPLEMENTATION-PLAN §C), the only compliant route to Phase 4 was to execute Phase 3 first. This report records that remediation; the Phase 4 report covers the CMS work and cross-references this document.

## 1. Prisma schema — 34 models, provider-neutral (AD-04/AD-04a)

- Pushed clean (`bun run db:push`), Prisma Client regenerated (v6.19.2).
- **Policy enforced:** no `Json` scalars (serialized JSON in TEXT columns via typed helpers `src/lib/serialize.ts`), no Prisma enums (TEXT + Zod unions), UUID string PKs, Prisma `DateTime` only, publication states `draft|published|archived` (+`scheduled` for blog), soft deletion (`deletedAt`) on content tables, explicit referential actions (Cascade on owned children, Restrict on media references, SetNull on optional references).
- **Model count reconciliation:** 32 planned in Master Prompt v2 §10 + `MessageLog` (AD-07, owner-approved) + `AdminSession` (AD-05 — DB-backed session listing/revocation requires a session table the §10 list did not enumerate) = **34 models**. Both additions are recorded as sanctioned deviations in ARCHITECTURE-DECISIONS.md AD-05/AD-07 and here.
- **Migration lineage (AD-04a R2 final):** development runs `db:push` only — **no `prisma/migrations` folder exists to archive**; this fact is recorded explicitly for the cutover report, per the AD-04a requirement that a `db:push`-only lineage be stated rather than silently assumed. SQLite migration SQL is never reused for PostgreSQL; the fresh PostgreSQL baseline is generated from the final schema at cutover.

## 2. Adapters (v2 §5.2 narrow interfaces, `src/lib/adapters/`)

| Adapter | Implementation in this phase |
| --- | --- |
| `db` | Prisma client singleton + `DATABASE_PROVIDER` detection |
| `search` | **Provider-aware** (AD-04a R2): normalized-text strategy on SQLite (`contains` over normalized values, `mode:'insensitive'` never called), `mode:'insensitive'` on PostgreSQL; per-provider strategy recorded; in-memory normalized matcher for small lists |
| `storage` | Local disk `uploads/<folder>/<uuid>.<ext>`; magic-byte MIME sniffing (declared type never trusted); 10 MB cap; allowlist PNG/JPEG/WebP/GIF/PDF (SVG excluded — script-injection risk); traversal-safe storage keys; checksum; PNG/JPEG dimension probe |
| `email` | Console adapter (sandbox) + Resend path (production via `RESEND_API_KEY`); every send persists a durable `MessageLog` row; delivery failures never break the inquiry pipeline (AD-07) |
| `auth` | scrypt hashing (node:crypto, per-password salt), HMAC-signed opaque session cookies, DB-backed sessions — detailed in the Phase 4 report |
| `llm` | Interface + deterministic mock + local hash vectorizer; `zai`/`openai-compatible` implementations are Phase 5 (AD-08) |
| `vector` | Interface only — intentionally not implemented (Phase 4 authorization forbids starting the retrieval engine; AD-09 is Phase 5) |
| `ratelimit` | In-memory sliding window (AD-14), bounded map, test helper |
| `request-context` | **AD-05 R2 final policy**: `TRUSTED_PROXY_MODE` (`gateway`/`platform`/`cidr`/`none`), fail-closed attribution, configured-origin allowlist, relative-only redirects with protocol-relative/backslash/dot-dot rejection, `assertTrustedOrigin` CSRF defense, `absoluteUrl` always from `NEXT_PUBLIC_SITE_URL` |

**Empirical gateway verification (AD-05, recorded):** the platform gateway sets `X-Forwarded-For` to `{remote_host}` (overwrite semantics, single entry — client-supplied chains cannot survive; no rate-limit bucket bypass), sets `X-Forwarded-Proto`/`X-Real-IP`, and passes the client-controlled `Host` through — which is exactly why the host allowlist is enforced before any Host use. `TRUSTED_PROXY_XFF_STRATEGY=first` matches the observed single-entry overwrite.

## 3. Seed — idempotent, Fact Freeze only

`scripts/seed.ts` (run `bun scripts/seed.ts`): Profile (identity, PH-01 `photoStatus="pending"`, PH-08 GitHub `null` — never invented), SiteSettings, 18 navigation items (header per §6.4 + footer columns), 10 HomeSection rows (`writing` disabled — PH-18), both Fact Freeze projects (MDL `confidential` flag preserved; Vrundora pending-section registry), the research entry (independent, pending detail sections — PH-07), 4 services (no pricing), 4 experience roles + 3 education entries (dates verbatim), 9 skill categories + 42 skills (exact Fact Freeze grouping), AIConfiguration (assistant disabled — Phase 5), 12 AIKnowledgeDocument visibility rows (no chunks).

**Idempotency proven:** two consecutive runs produce identical final counts (`{"profile":1,"siteSettings":1,"navigation":18,"homeSections":10,"projects":2,"research":1,"services":4,"experience":4,"education":3,"skillCategories":9,"skills":42,"adminUsers":0,"blogPosts":0,"testimonials":0,"faqs":0,"inquiries":0,"aiConfig":1,"knowledge":12}`). **No admin credentials are seeded** — the first admin arrives via the one-time setup flow (AD-05); no blog posts, testimonials, FAQs or inquiries are fabricated (PH-18/14/15; §10 seed rule).

## 4. Contact pipeline end-to-end (Phase 3 DoD)

`POST /api/contact`: Origin/CSRF assertion → per-IP sliding-window rate limit (5/10 min, AD-14) → Zod validation → honeypot rejection → 3-second time-trap → SiteSettings gate → Inquiry persistence → admin notification + sender confirmation via the email adapter (each writes a durable `MessageLog` row) → `contact_submit` analytics event. The ContactForm now performs real submissions; success/failure messages state exactly what happened (no fake success — that Phase 2 honesty requirement is preserved by making the behaviour real rather than by relabeling it).

## 5. Media upload API + serving

`POST /api/admin/upload` — `requireAdmin()` before any processing, Origin check, multipart parse, storage-adapter validation (sniffed MIME authoritative; deliberate allowlisted-mismatch rejection), MediaAsset row with checksum + dimensions. `GET /api/media/[key]` — serves only keys matching a live MediaAsset row, traversal-checked, sniffed content type, `X-Content-Type-Options: nosniff`, immutable caching.

## 6. Analytics collection (real data only)

`POST /api/analytics/collect` + `PageViewTracker` (public layout): page_view/contact/resume events, random localStorage session key — **no cookies, no fingerprinting, no cross-site tracking**; disabled entirely when SiteSettings.analyticsEnabled is false (double-checked server-side). The dashboard will show only these real events (Phase 4 §8 module 20).

## 7. Tests — 59 passing

`bun test tests/` — **59 pass, 0 fail** (canonical full-suite run on a fresh server):

- `tests/search-behavior.test.ts` — fixture corpus + fixed query set with documented expected result sets (provider-independent assertions; SQLite leg passes now; the same file re-executes against scratch PostgreSQL at cutover per AD-04a)
- `tests/upload-validation.test.ts` — MIME sniffing, spoof rejection (text-as-PNG, declared-mismatch), size cap, folder allowlist, dotfile rejection, traversal-key rejection, PNG dimension parse
- `tests/request-context.test.ts` — host allowlist (incl. non-allowlisted host never echoed), all four `TRUSTED_PROXY_MODE` behaviors incl. CIDR boundary correctness, redirect safety (`//evil`, `\evil`, `..`, `javascript:`), configured-origin absolute URLs, Origin/CSRF acceptance/rejection
- `tests/password.test.ts` — scrypt roundtrip, wrong-password failure, salting uniqueness, password never recoverable from hash
- `tests/contact-validation.test.ts` — rate limiter (limit/slide/isolation), Zod schema, honeypot, time-trap window
- `tests/contact-api.test.ts` — live HTTP integration: 201+Inquiry persisted, honeypot 422+nothing stored, time-trap 422, field errors, MessageLog durability (≥2 rows per send, console provider, valid statuses), foreign-origin 403

Operational note recorded: the contact rate-limit budget (5/10 min per IP, by design) is shared by all unattributed clients; the canonical green run executes the full suite once on a fresh server, and subsequent same-window HTTP submissions can legitimately observe 429.

## 8. Lint / TypeScript / runtime

- `bun run lint` — clean. `bunx tsc --noEmit` — 0 errors in the app graph (3 pre-existing scaffold errors in `examples/`+`skills/` remain documented and untouched).
- `dev.log` — no runtime errors after restart; `/` and public routes 200.
- **Secrets hygiene:** `.env` was found git-**tracked** (containing only the local SQLite URL); it was untracked (`git rm --cached`) so real secrets can never be committed. `AUTH_SECRET` and `ADMIN_SETUP_TOKEN` are generated fresh (openssl, never printed or committed) and live in `.env.local` (gitignored via the scaffold's `.env*` rule). `.env.example` documents every variable for both sandbox and production modes (v2 §5.3 matrix).

## 9. Phase 3 DoD — verdict

| DoD item | Evidence |
| --- | --- |
| Full data flow works in sandbox mode with zero external credentials | Contact pipeline test suite + seed + adapters, all local |
| Adapters each export the documented narrow interface | `src/lib/adapters/*` (§2 table) |
| `.env.example` covers both modes | §5.3 matrix complete, production swap values documented |
| Schema push clean | `db:push` success, 34 models |
| Seed idempotent | Two-run proof with identical counts |
| Contact submission persists + logs | `tests/contact-api.test.ts` 7/7 |
| Upload rejects oversized/wrong-MIME | `tests/upload-validation.test.ts` |
| Cross-provider search tests pass on SQLite | `tests/search-behavior.test.ts` (PG leg re-runs at cutover) |
| Lint + dev.log clean | §8 |

**Phase 3 DoD: PASSED.** Phase 4 proceeds on this foundation.
