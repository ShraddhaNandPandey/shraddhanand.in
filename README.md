# SHRADDHANAND. Portfolio Platform

Personal brand and portfolio platform for **Shraddha Nand Pandey** (AI Engineer | Researcher | Software Developer): a public website, an admin CMS, and **Ask Shraddhanand AI** — a retrieval-grounded assistant that answers only from published portfolio content with citations.

Built with Next.js 16 (App Router) · TypeScript strict · Tailwind CSS 4 · shadcn/ui · Prisma · Bun. Zero external credentials in the sandbox; production swaps are documented, gated adapter replacements.

## Architecture overview

```
├─ src/app/(public)/          15 public routes (home, projects, research, blog,
│                             resume, services, contact, ai-assistant, legal)
├─ src/app/admin/             Admin CMS — auth (login/setup) + 22 modules
│                             under the (protected) route group
├─ src/app/api/               contact · ai/chat (SSE) · ai/history ·
│                             ai/feedback · admin/upload · media serving ·
│                             analytics collect · rss.xml
├─ src/app/opengraph-image*   branded OG images (next/og, per-route)
├─ src/lib/adapters/          THE SWAP LAYER — one file per external concern:
│   ├─ db.ts                  SQLite (sandbox) ⇄ PostgreSQL (production)
│   ├─ auth.ts                scrypt passwords · HMAC-signed revocable sessions
│   ├─ storage.ts             local disk (sandbox) ⇄ Supabase Storage
│   ├─ email.ts               console + MessageLog (sandbox) ⇄ Resend
│   ├─ llm.ts                 zai (sandbox) · mock (tests) · openai-compatible
│   ├─ vector.ts              TF-IDF+BM25 hybrid in-memory index ⇄ pgvector
│   ├─ search.ts              provider-aware text search (no mode:'insensitive'
│   │                         on SQLite — cross-provider parity)
│   ├─ ratelimit.ts           in-memory limiter (single-instance control)
│   └─ request-context.ts     trusted-proxy attribution · origin allowlist ·
│                             CSRF assertions (AD-05)
├─ src/lib/ai/                ingestion · chunking · redaction · prompt ·
│                             grounded chat pipeline (server-only)
├─ src/server/actions/        admin server actions — every one calls requireAdmin()
└─ scripts/                   seed · ai-eval · ai-reindex · QA tooling
```

**Data model:** 35 Prisma models (`prisma/schema.prisma`) — provider-neutral policy (no Prisma `Json` scalars, no enums; UUID string PKs, ISO-8601 datetimes, serialized-JSON TEXT columns) so the same schema runs on SQLite and PostgreSQL (AD-04a).

**Design system:** SHRADDHANAND. brand tokens (v2 §4.2) — `#FFFFFF` surfaces, `#6425D8` primary, `#F0ECFF` tints, `#17152A` ink, `#E8E5F0` borders, dark map in `src/app/globals.css`. Accessibility: WCAG 2.1 AA verified with axe across every route (Phase 6).

## Documentation

| Guide | Purpose |
| --- | --- |
| [docs/local-setup.md](docs/local-setup.md) | Install, seed, run, test |
| [docs/environment-configuration.md](docs/environment-configuration.md) | Every env var, per environment |
| [docs/admin-bootstrap.md](docs/admin-bootstrap.md) | First admin, password change, sessions |
| [docs/ai-assistant-configuration.md](docs/ai-assistant-configuration.md) | Providers, knowledge sources, re-index, eval |
| [docs/storage-configuration.md](docs/storage-configuration.md) | Uploads in the sandbox; Supabase Storage swap |
| [docs/email-configuration.md](docs/email-configuration.md) | Console/MessageLog mode; Resend activation |
| [docs/supabase-postgres-migration.md](docs/supabase-postgres-migration.md) | The full AD-04a cutover procedure |
| [docs/vercel-deployment.md](docs/vercel-deployment.md) | Project, env vars, domains, preview/production |
| [docs/security-and-operational-limitations.md](docs/security-and-operational-limitations.md) | Security model + honest limits |

Phase reports and operational registers live in `download/`:
`PHASE2-…PHASE6` reports · `PRODUCTION-READINESS-CHECKLIST.md` · `BACKUP-AND-ROLLBACK-RUNBOOK.md` · `KNOWN-LIMITATIONS.md` · `PROJECT-PLACEHOLDERS.md` (every owner-supplied item and its status).

## Quick start (sandbox)

```bash
bun install
cp .env.example .env          # then set DATABASE_URL + AUTH_SECRET (see docs)
bun run db:generate
bun run seed                  # idempotent Fact-Freeze seed
bun run dev                   # http://localhost:3000
bun test                      # 108 tests
bun run ai:eval               # 38-case grounded-AI eval suite
bun run ai:reindex            # rebuild the AI knowledge index
```

## Testing & verification

- `bun test` — 108 tests across 11 files (auth, CSRF, uploads, contact, AI chunking/retrieval/chat flow, search behavior, admin security).
- `bun run ai:eval` — 38-case evaluation: grounding, citations, unknown-refusal, confidentiality canaries (drafts/inquiries/CRM/MDL), injection resistance.
- `bun run lint`, `bunx tsc --noEmit` — clean (`src/`).
- `scripts/phase6-axe-sweep.sh` — axe WCAG A+AA sweep (16 routes, browser-run).
- `scripts/phase6-vcp4-capture.sh` — VCP-4 visual gate captures (320/768/1024/1440 + dark + admin).
- `scripts/phase6-retrieval-benchmark.ts` — AI retrieval latency benchmark.

## Deployment

Production deployment is **gated** — see `PRODUCTION-READINESS-CHECKLIST.md` for the current PASS/FAIL/BLOCKED/NOT TESTED status of every item and `docs/supabase-postgres-migration.md` + `docs/vercel-deployment.md` for the procedures. The Phase 7 authorization (owner document) controls which irreversible steps may run and when.

## Security model (summary)

- Single admin, no public registration; one-time `/admin/setup` (HTTP 410 after first admin); scrypt password hashing; HMAC-signed, DB-backed, revocable sessions; `requireAdmin()` on every admin action/handler; edge middleware pre-gate.
- CSRF: explicit Origin/Referer validation on every mutating endpoint (SameSite-independent).
- Uploads: magic-byte MIME sniffing + allowlist (SVG excluded) + size cap; DB-validated media serving (traversal-safe).
- AI: server-only provider keys and system prompt; knowledge ingested from published content only; confidentiality canaries eval-proven; leak sanitizer; uncertainty over invention.
- Security headers: CSP, XFO SAMEORIGIN, nosniff, Referrer-Policy, Permissions-Policy (+HSTS at production); admin responses `no-store` + `X-Robots-Tag: noindex`.

Full details: `docs/security-and-operational-limitations.md`.
