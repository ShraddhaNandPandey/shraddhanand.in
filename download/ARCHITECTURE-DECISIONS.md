# ARCHITECTURE-DECISIONS.md
## SHRADDHANAND. — AI Engineer Personal Brand & Portfolio Platform
### Phase 0 Deliverable 3 of 4 — Architecture Evaluation & Decision Records
**Report date:** 2026-11-21 · **Phase:** 0 (Inspection and plan) · **Status:** COMPLETE — revised R2 final (R1 corrections + R2 final owner-review corrections applied)

Each decision records: Context → Decision → Alternatives considered → Consequences/swap path. Decisions are grounded in verified findings from ENVIRONMENT-REPORT.md.

---

## Adapter configuration: v2.0 plan vs. verified environment

| Concern | v2.0 sandbox plan | Verified environment | Validated decision |
| --- | --- | --- | --- |
| Database | Environment Prisma database (SQLite if PostgreSQL unavailable) | SQLite file via `DATABASE_URL` (protocol verified); no PostgreSQL server | **Prisma + SQLite (AD-04)** |
| Vector search | JSON cosine-similarity adapter | No pgvector; no embeddings endpoint | **JSON vector store + local TF-IDF embeddings (AD-08/09)** |
| Authentication | Credentials auth, hashed passwords, server sessions | No auth service; NextAuth v4 available | **Custom credentials layer, scrypt + signed cookie (AD-05)** |
| File storage | Local disk adapter | Local disk only | **`uploads/` + DB metadata (AD-06)** |
| Email | Console adapter | No `RESEND_API_KEY` | **Console + durable `MessageLog` model (AD-07)** |
| LLM | Mock/echo adapter or configured OpenAI-compatible endpoint | `z-ai-web-dev-sdk` chat completions available, backend-only, no key required; native streaming unverified | **z-ai SDK as sandbox default; SSE segmented-delivery fallback; mock as last resort (AD-08)** |

Conclusion: the application runs end-to-end with **zero external credentials**, and every external concern remains swappable by configuration — the core v2.0 architecture requirement is met.

---

## AD-01 — Greenfield scaffold via platform init script
- **Context:** No `package.json` exists anywhere in the workspace; the platform's init script materializes the standard Next.js 16 scaffold into the current directory while preserving existing contents (verified in script source: "keeping existing contents").
- **Decision:** Run the platform init script once at Phase 1 start, into `/home/z/my-project/`. Do not create any second project, do not use `create-next-app`, do not alter scaffold configuration beyond the design system.
- **Alternatives:** Manual `create-next-app` (rejected — fights the platform's dev-server contract and gateway wiring); waiting for pre-provisioned project (none exists).
- **Consequences:** Scaffold versions become the pinned baseline; init is idempotent and safe to re-run; existing assets (upload/download/scripts/skills) are untouched.

## AD-02 — bun as package manager
- **Context:** Platform runs scripts with bun (1.3.14); init script rewrites bun lockfile registry entries to the region mirror.
- **Decision:** bun for install/script execution (`bun run lint`, `bun run db:push`, `bun run ai:eval`); npm available but not primary. Dependencies: add only with justification (v2 §17), prefer scaffold-included packages.
- **Alternatives:** npm/yarn/pnpm (rejected — breaks platform conventions and lockfile handling).
- **Consequences:** Fast installs; lockfile managed by platform mirror logic; `bun run build` remains prohibited (environment contract).

## AD-03 — Framework versions per platform contract
- **Context:** Skill contract: Next.js 16 App Router + TypeScript 5 are non-negotiable; Tailwind 4 + shadcn/ui (New York) + Lucide preinstalled.
- **Decision:** Adopt the contract; strict TypeScript (no `any` in application code); verify exact versions from `package.json` immediately after init and record them as an addendum to ENVIRONMENT-REPORT.md §4.
- **Alternatives:** None acceptable (contract).
- **Consequences:** All code targets App Router semantics (Server Components default, route handlers, server actions).

## AD-04 — Prisma + SQLite now, PostgreSQL-ready schema
- **Context:** Verified: SQLite file database; Prisma preinstalled with SQLite client; production target is Supabase PostgreSQL.
- **Decision:** Use Prisma + SQLite in the sandbox with a **provider-neutral schema policy**: no Prisma `Json` scalars (store serialized JSON in `TEXT` columns via typed serialize/deserialize helpers), no Prisma enums (use `TEXT` + Zod-validated string unions), UUIDs as string IDs, ISO-8601 datetimes. Production swap = change datasource provider/URL and generate a fresh PostgreSQL migration baseline per AD-04a (SQLite migration lineage archived first; SQLite migration SQL is never reused); no schema redesign.
- **Alternatives:** Emulating Postgres locally (rejected — no server available, adds fragility); accepting SQLite-only schema (rejected — breaks the v2 swap requirement).
- **Consequences:** Slight query-discipline overhead (no JSON operators); guaranteed portability; `bun run db:push` for iteration, migration files curated before production.

## AD-04a — SQLite → PostgreSQL migration plan (expanded R1; corrected R2 + R2 final owner review)

The production swap is a planned, gated procedure — never assumed to be "change the provider string and done". Three tracks:

**1. Schema compatibility (design-time, enforced from Phase 3):**
- The provider-neutral policy already in force (no Prisma `Json` scalars — serialized JSON in `TEXT` via typed helpers; no Prisma enums — `TEXT` + Zod unions; UUID string PKs; ISO-8601 datetimes) maps cleanly onto both providers.
- **Case-insensitive search is provider-aware (R2 correction):** Prisma `mode: 'insensitive'` is **not supported by the SQLite connector**, so it is never called in development. All text search goes through one search-adapter module with two provider behaviors behind one interface: **SQLite (development)** — application-maintained normalized search fields (lowercased, whitespace-collapsed, written on every create/update through the adapters) queried with plain `equals`/`contains` against the normalized values, avoiding any reliance on SQLite collation quirks; **PostgreSQL (production)** — the same interface may use `mode: 'insensitive'` (ILIKE) where appropriate or keep querying the normalized columns for exact parity; the per-query choice is recorded in the adapter. **Cross-provider behavior tests:** a fixture corpus plus a fixed query set with expected result sets and ordering runs against SQLite in Phase 3 and is re-executed against the scratch PostgreSQL database during cutover validation, asserting identical results (track 3 below).
- No `AUTOINCREMENT` reliance (UUIDs); datetime read/written only through Prisma; no nested-transaction dependence.
- **Migration baseline follows Prisma's documented provider-switch procedure (R2 correction; archival step added R2 final):** `prisma migrate diff` cannot compare the SQLite and PostgreSQL providers directly, and SQLite migration SQL is never valid for PostgreSQL — **SQLite migration files are never reused, translated or copied into the PostgreSQL baseline**. Procedure: (1) finalize the provider-neutral schema in development; (2) **preserve the SQLite migration lineage before anything is cleared (R2 final)** — the existing `prisma/migrations` folder and its provider-pinned `migration_lock.toml` are archived intact inside the repository (e.g. `prisma/migrations-sqlite-archive/` with a README noting the cutover date); if development ran on `db:push` only and no migration files exist, that fact is recorded explicitly in the cutover report — the archive is kept for audit lineage only; (3) switch the datasource `provider` to `postgresql` and point `url` at the scratch PostgreSQL database; (4) clear the active `prisma/migrations` folder and its provider-pinned `migration_lock.toml`; (5) run `prisma migrate dev` to generate a **separate, fresh PostgreSQL migration baseline from the final schema** (the shadow database validates it); (6) verify the applied baseline by introspection (`prisma db pull` / `migrate diff`) against the final schema datamodel.
- **Validation before any real data moves:** the full application runs against the scratch PostgreSQL database — type check, seed, `ai:eval`, admin CRUD smoke tests, plus the cross-provider search behavior tests.

**2. Data migration (cutover-time):**
- By then the database holds only owner-authored CMS content and configuration (the seed is idempotent; nothing is fabricated). Procedure: per-table export from SQLite to JSON via a Prisma script → transform (ISO-8601 date normalization, `TEXT`-JSON columns re-serialized, foreign-key order computed) → import into PostgreSQL in FK-dependency order, upsert-on-unique-key idempotent, transactional per table.
- Vector data is **regenerated, never migrated**: embeddings are derived data, so the knowledge corpus is re-chunked and re-embedded against the production embedding model after cutover (avoids TF-IDF/provider vector mismatch).
- Media files move from `uploads/` to Supabase Storage with database storage-key updates inside the same cutover window.

**3. Validation and rollback:**
- Post-import checks: row-count parity per table, spot checksums on key rows, referential-integrity queries, seed idempotency re-run, `ai:eval` against the migrated corpus, the **cross-provider search behavior tests** (track 1), and an agent-browser public + admin regression on the PostgreSQL-backed build.
- Cutover sequence: freeze writes → deploy the PostgreSQL build with the new `DATABASE_URL` → apply migration → import data → run validation → open traffic. Expected window: minutes (portfolio-scale data).
- Rollback: the previous build and the SQLite file are retained unchanged for a defined window; the import is re-runnable idempotently.

## AD-05 — Authentication: credentials layer with scrypt + signed sessions
- **Context:** No auth service provisioned; NextAuth v4 available; requirement: single admin, no public registration, server-side authorization everywhere.
- **Decision:** Self-managed credentials auth in the `auth` adapter: passwords hashed with Node built-in `node:crypto` **scrypt** (zero additional dependencies, memory-hard); session = signed, HttpOnly, Secure cookie (JWT via `jose` or iron-session — finalize at Phase 4); first admin created through a one-time setup flow (`ADMIN_SETUP_TOKEN`), never via committed defaults; `requireAdmin()` guard invoked in every admin route handler and server action; session listing/revocation stored in the database.
- **Cookie security through the preview gateway (R1):** the gateway terminates TLS and proxies to the app over HTTP on port 3000, so the `Secure` attribute is set **unconditionally** (all browser access — preview URL and production — is HTTPS) instead of being inferred from the app socket; cookies are host-only (no `Domain` attribute) and scope to the served hostname. `SameSite=Lax` is the default. Because the preview panel may embed the site in an iframe — a third-party context where Lax cookies are not sent — the session-cookie mode is env-configurable (`COOKIE_SAMESITE=Lax|None`; `None` requires `Secure`), and Phase 4 verification includes admin login from both a standalone preview tab and inside the preview iframe via agent-browser. When `None` is active, CSRF defense does not rely on SameSite: explicit Origin validation plus Next.js server-action protections are enforced on every mutating endpoint.
- **Forwarded-header trust: explicit trusted-proxy attribution (R2 final review):** `X-Forwarded-Proto`, `X-Forwarded-Host` and the raw `Host` header are client-forgeable and are **never trusted merely because they are present**. Whether they may be consulted at all is decided by explicit per-environment configuration derived from the actual deployment topology — `TRUSTED_PROXY_MODE`, documented in `.env.example` alongside `COOKIE_SAMESITE`: **`gateway`** (sandbox reality — the platform exposes exactly one external ingress, the Caddy gateway, which terminates TLS and proxies to the app on port 3000; the app server is not independently reachable from outside, so every externally routed request arrives via the gateway); **`platform`** (Vercel — the platform terminates TLS and owns/rewrites the forwarded headers per its documented behavior, so client-supplied values cannot reach the app intact); **`cidr`** (documented self-host swap — trust only connections whose source address is inside `TRUSTED_PROXY_CIDRS`, e.g. loopback `127.0.0.1/32, ::1/128` for a local reverse proxy, with the app additionally bound to loopback so only the proxy can connect); **`none`** (app directly exposed — forwarded headers never honored). Structural controls (bind address, single-ingress topology) reinforce the configuration in every mode. **Attribution fallback:** if a request cannot be reliably attributed to the trusted proxy under the active mode, all forwarded headers are ignored for that request — `Secure` remains unconditional (HTTPS is the only access path) and any absolute URL is built from the configured site origin (`NEXT_PUBLIC_SITE_URL`) instead of any header value. **Hostname allowlist (preserved):** even for attributed requests, every hostname used for redirects, cookie scope, canonical URLs or any other absolute URL is validated against an explicit allowlist — the configured origin, plus the preview gateway host in the sandbox — with a non-allowlisted host falling back to the configured origin instead of being echoed; redirects are relative wherever possible. The exact forwarded-header set the sandbox gateway actually emits is verified empirically at Phase 4 and recorded, not assumed. Phase 4 agent-browser verification therefore includes: (a) admin login from a standalone tab and the preview iframe (cookie bullet above); (b) a host-validation check — a request carrying a non-allowlisted `Host`/`X-Forwarded-Host` never produces a redirect or absolute URL from it; (c) a proxy-attribution check — a request not attributable to the trusted proxy (e.g. direct socket access with forged headers) has its forwarded headers ignored and receives absolute URLs from the configured origin.
- **One-time admin setup hardening (R1):** the setup route exists only while the `AdminUser` table is empty and answers 410 permanently once the first admin is created; `ADMIN_SETUP_TOKEN` is generated fresh per session by the platform/owner, never committed to the repository, never written to logs, and consumed atomically inside the same transaction that creates the admin; setup attempts are rate-limited with uniform error responses (no token-validity oracle); the password policy (minimum 12 characters) is enforced with Zod and hashed with a per-password salt; completion writes an `AuditLog` entry and permanently disables the route; no default or seed credentials exist anywhere in the codebase. A lost token is recoverable only through the documented owner-verified database intervention in the admin bootstrap guide.
- **Alternatives:** NextAuth v4 (viable, more machinery than needed for one admin; revisit only if multi-user roles arrive); Supabase Auth (production swap path, documented).
- **Consequences:** Minimal dependency surface; full control of session semantics; authorization logic centralized in one adapter module.

## AD-06 — Storage: local disk adapter with validated uploads
- **Context:** No bucket service in sandbox; local disk is writable and persistent.
- **Decision:** `storage` adapter writing to `uploads/<folder>/` (gitignored) with database `MediaAsset` metadata rows; validation by MIME sniffing + extension + size caps; images re-processed on ingest where possible; safe deletion checks references first. Production swap: Supabase Storage by re-implementing the adapter.
- **Alternatives:** Base64 in SQLite (rejected — v2 forbids large binaries in the database); direct client uploads (rejected — security).
- **Consequences:** Served through a Next.js route handler with caching headers; path traversal protections mandatory.

## AD-07 — Email: console adapter + durable `MessageLog` (resolved per owner review, R1)
- **Context:** No email credentials; contact pipeline must still be verifiable end-to-end. The v2 §10 data model (32 models) contains **no email-log model**, while the adapter needs durable delivery logging — the inconsistency is resolved by adding the model to the schema plan, as sanctioned by this review.
- **Decision:** `email` adapter with two implementations: `console` (sandbox default — logs the formatted transactional email AND persists a durable row) and `resend` (production, activated by `RESEND_API_KEY` + `EMAIL_FROM`). Templates: inquiry-received, admin-notification, inquiry-reply. Durable logging uses a dedicated **`MessageLog`** model added to the Prisma schema plan — 33 models total; the +1 over v2 §10 is an approved deviation recorded here. Fields: id, template, recipient, subject, inquiryId (nullable FK), provider (`console`|`resend`), status (`queued`|`sent`|`failed`|`logged-only`), providerMessageId (nullable), error (nullable), sentAt, createdAt/updatedAt. In production the same rows record Resend outcomes (provider message id, failures) — one durable log for both modes.
- **Alternatives:** Reusing `Inquiry`/`InquiryNote` (rejected — delivery metadata is not CRM content and would pollute the CRM); `AnalyticsEvent` (rejected — wrong semantics and retention); skipping the log until production (rejected — hides pipeline defects).
- **Consequences:** Contact flow fully testable in Phase 3; production activation is config-only; all "32-model" references across documents are updated to 33.

## AD-08 — AI: provider interface with z-ai SDK as sandbox default (streaming corrected per owner review, R1)
- **Context:** Verified: `z-ai-web-dev-sdk` provides working chat completions (backend-only, no key, platform-provided model). **Native token streaming is NOT verified:** the SDK documentation exposes only non-streaming `chat.completions.create(...)` (the `--stream` flag belongs to the z-ai CLI, not the SDK API); no embeddings endpoint; production wants provider-independent LLM usage.
- **Decision:** One `llm` adapter interface (`chatStream(messages, options)` returning an AsyncIterable, `embed(texts)`) with three implementations: **`zai`** (sandbox default — real GLM responses, backend-only), **`mock`** (deterministic chunked echo used when the SDK is unavailable or disabled — proves the site never breaks), **`openai-compatible`** (production — standard SSE token streaming per provider documentation, provider/model/key from env). **Streaming strategy (R1):** the SSE transport to the browser streams in all cases — that part is ours. For the provider leg, a **runtime capability probe** runs at Phase 5 start (an actual SDK request attempting native streaming). Only if the probe passes does the `zai` implementation use native token streaming; otherwise — and as the documented default until then — it uses **segmented delivery**: obtain the complete response, then emit it over SSE in small segments with a typing indicator, preserving the progressive-UX contract of v2 §8.5. Acceptance criterion 23 ("AI chat streams responses") is satisfied by SSE delivery in either mode. Embeddings: sandbox uses a local TF-IDF/hash vectorizer (deterministic, dependency-free); production uses the provider's embedding model. The system prompt is server-assembled and never exposed to the client.
- **Alternatives:** Claiming token streaming without verification (rejected — owner instruction); mock-only in sandbox (rejected — wastes a working LLM and weakens eval realism); client-side SDK (forbidden by platform and by security).
- **Consequences:** The signature feature is genuinely functional at Phase 5 with honest behavior; the probe result is recorded in the Phase 5 report and this register; upgrading to native streaming later is a one-line provider-leg change; eval suite exercises real grounding; provider selection is configuration.
- **Phase 5 probe result (2026-11-21) — NATIVE TOKEN STREAMING VERIFIED:** an actual runtime probe (`scripts/phase5-streaming-probe.ts`, result persisted in `scripts/phase5-probe-result.json`) sent `stream: true` to the installed SDK (0.0.18): the backend returned a live `ReadableStream` of SSE frames — 17 events, 16 token chunks, usage `{prompt_tokens, completion_tokens, total_tokens}` in the final frame, model **glm-4-plus**, first token ≈ 489 ms. The `zai` adapter therefore streams natively; the segmented-delivery fallback is retained per-request (if a future SDK stops returning a stream, the adapter degrades transparently — the interface yields structured `LlmStreamEvent`s: delta + final usage). Interface evolution note: the Phase 3/4 stub interface (`AsyncIterable<string>`) never shipped a consumer, so the Phase 5 finalization to `AsyncIterable<LlmStreamEvent>` is recorded here as the intended finalization, not a break.

## AD-09 — Vector search: JSON store + hybrid retrieval
- **Context:** No pgvector; corpus is small (portfolio content, bounded and admin-curated).
- **Decision:** `vector` adapter storing chunks (text, TF-IDF vector as serialized JSON, source type/slug/visibility metadata) in a TEXT column; in-memory index rebuilt on boot with incremental updates on ingest; query = cosine top-k + keyword (BM25-lite) fallback, score-fused, top 4–6 above threshold; visibility filtering respected at query time; production swap: Supabase pgvector with the same interface.
- **Phase 5 implementation note (2026-11-21):** chunk storage uses a dedicated **`AIKnowledgeChunk`** table (35th model — recorded deviation, mirroring the sanctioned `MessageLog` addition of AD-07) rather than a single JSON column on `AIKnowledgeDocument`: per-chunk metadata (source id, chunk index, content version, visibility, public URL) and row-level replace-by-source are required for safe re-indexing and stale-content removal. Vectors remain serialized JSON in a TEXT column per the provider-neutral policy (AD-04a). Full BM25 (k1=1.5, b=0.75) is implemented over the indexed tokens, fused with corpus-IDF cosine by the admin-configurable weight. Query-side lexical expansion (a curated portfolio-domain synonym map) partially compensates for the missing neural semantic matching and is documented as such wherever retrieval quality is discussed (also PH-25).
- **Alternatives:** SQLite FTS5 only (insufficient semantic matching); external vector service (rejected — adds credentials/infra).
- **Consequences:** Retrieval is fully local and testable; corpus size keeps in-memory cost negligible; `ai:eval` quantifies retrieval quality and gates Phase 5.

## AD-10 — State and data-fetching discipline
- **Context:** App Router with Server Components default; v2 §17 requires business logic out of UI.
- **Decision:** Server Components by default; client islands only for nav interactions, palette, theme, forms, chat, filters; Zustand for cross-island UI state (widget open/palette), TanStack Query only where client-side server-state caching pays for itself; localStorage strictly for UI preferences (theme, widget dismissal, palette history) — never content (v2 rule).
- **Alternatives:** Full client-side SPA (rejected — SEO and spec); server actions everywhere (used where forms benefit, same validation discipline).
- **Consequences:** Fast public pages; small hydration footprint; predictable data ownership.

## AD-11 — Theming: next-themes with token remapping
- **Context:** v2 §4.2/4.8 requires light default, dark + system modes, no flash, CSS-variable tokens.
- **Decision:** `next-themes` (class strategy) with the v2 dark mapping table; all colors consumed via CSS variables; inline blocking script for first-paint correctness; contrast verified for both themes during Phase 1.
- **Alternatives:** Hand-rolled theme manager (rejected — reinvents solved problems).
- **Consequences:** Platform-standard, zero-flash theming; dark mode ships at Phase 1, not as an afterthought.

## AD-12 — Routing and preview reality
- **Context:** 15 public + 23 admin routes required by spec; the platform preview presents `/` and instructs that navigation must originate from the app entry; single-port gateway.
- **Decision:** Build the real route structure per v2 §6 (no route compression, no hash-spa). Ensure `/` (homepage) is complete and self-sufficient at Phase 1; every inter-page link uses `next/link` client-side navigation (subsequent routes resolve through the same gateway). Phase 2 includes an explicit agent-browser checkpoint: verify direct deep-path loads through the preview URL. Contingency if direct paths ever fail: keep spec routes for real deployments and add a preview-mode redirect map — recorded, not implemented, unless proven necessary.
- **Alternatives:** Single-page section site (rejected — violates spec, SEO, admin isolation); immediate contingency build (rejected — premature without evidence).
- **Consequences:** Spec-compliant IA; preview experience works from the entry route; risk R-02 tracked with a concrete checkpoint.

## AD-13 — No mini-services for the MVP
- **Context:** Platform supports socket.io mini-services on separate ports via `XTransformPort`; the MVP needs SSE streaming only, same-origin.
- **Decision:** All features (chat streaming, contact, uploads) run inside the Next.js app on port 3000. Mini-service pattern documented for future real-time needs; not used in Phases 1–6.
- **Alternatives:** Separate chat service (rejected — unnecessary moving part; SSE suffices).
- **Consequences:** Simpler gateway path, fewer processes to manage across sandbox restarts.

## AD-14 — Rate limiting and abuse controls: in-memory, single instance
- **Context:** Single-process dev server; durable stores unavailable.
- **Decision:** Sliding-window rate limiter (per-IP) held in process memory for auth, contact, and AI endpoints; global daily AI cap; input caps (2,000 chars); honeypot + time-trap on contact. Production note: replace with durable store when horizontally scaled — recorded in the production swap guide.
- **Alternatives:** No limiting until production (rejected — security checklist requires it); external limiter service (rejected — credentials).
- **Consequences:** Controls are live from Phase 3/5; documented limitation for multi-instance production.

## Version pinning & dependency policy
- Baseline = scaffold `package.json` at Phase 1 init (versions recorded as an addendum).
- Planned additions are minimal: `jose` (session signing) at Phase 4; `rss`/`feed` generation via a small utility or hand-written XML; `next-themes` if not preinstalled. Everything else comes from the scaffold (shadcn/ui set, Lucide, Zod, Prisma, TanStack Query, Zustand, framer-motion).
- No new dependency may be added without: justification, license check, maintenance status check, and a note in the Phase report.

## Deferred decisions (explicitly not frozen at Phase 0)
- Exact shadcn component list per screen (Phase 1–2 during build).
- Font finalization (Geist/Satoshi availability check in scaffold; fallback Inter Tight — Phase 1).
- Session implementation detail: `jose` JWT vs iron-session cookie (Phase 4, AD-05).
- OG image template composition (Phase 6, after design stabilizes).

**Status (R2 final): architecture validated against the real environment; corrections applied across R1 and the R2 owner-review rounds — `MessageLog` added to the schema plan (AD-07), streaming claims corrected with a documented fallback (AD-08), SQLite→PostgreSQL migration on Prisma's documented provider-switch procedure with the SQLite migration lineage archived first and a fresh PostgreSQL baseline generated from the final schema, plus provider-aware search with cross-provider tests (AD-04a), preview-gateway cookie policy defined, forwarded-header trust gated on explicit trusted-proxy attribution (`TRUSTED_PROXY_MODE` per deployment topology; headers never trusted by mere presence; unattributed requests fall back to the configured origin) with configured-origin allowlist validation for every redirect and absolute URL, and one-time admin setup hardened (AD-05). Owner-supplied placeholder values (LinkedIn URL, email address, activity descriptions, Vrundora stack context) are reconciled verbatim in PROJECT-PLACEHOLDERS.md §A2. No blockers. Awaiting owner approval to begin Phase 1.**
