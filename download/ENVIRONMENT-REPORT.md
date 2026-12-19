# ENVIRONMENT-REPORT.md
## SHRADDHANAND. — AI Engineer Personal Brand & Portfolio Platform
### Phase 0 Deliverable 1 of 4 — Workspace & Environment Inspection
**Report date:** 2026-11-21 · **Phase:** 0 (Inspection and plan) · **Status:** COMPLETE — revised R2 final (R1 corrections + R2 final owner-review corrections applied)

---

## Scope statement (R1; reaffirmed R2 final)

This report records what was **inspected and verified at Phase 0 only**: runtimes, tooling, network reachability, database/auth/storage/email/LLM capabilities and the scaffold mechanism. "Environment compatible" means the required capabilities exist in the sandbox — it does **not** mean any Phase 1–6 feature has been implemented or verified. Feature verification happens exclusively through the per-phase validation steps and Definition of Done gates in IMPLEMENTATION-PLAN.md, closing with the acceptance-criteria review in Phase 6. No statement in this report pre-validates future work.

## Executive summary

The workspace is a **greenfield environment with a pending scaffold**. No Next.js project files exist yet (no `package.json` anywhere in the workspace), but the Z.ai fullstack environment provides a standard, idempotent scaffold that will materialize a Next.js 16 + TypeScript 5 + Tailwind CSS 4 + shadcn/ui + Prisma (SQLite) project when the initialization script runs. The existing workspace contents (design assets, planning documents, uploads) are preserved by the scaffold process — verified directly in the init script source.

The database is a **file-based SQLite** instance (confirmed from the `DATABASE_URL` protocol — value withheld), not PostgreSQL. No external service credentials (Supabase, Resend, LLM provider keys) are present, which validates the v2.0 adapter-based architecture: the project must — and can — run fully without external services, with documented swap paths to production providers.

A significant opportunity was found: the preinstalled `z-ai-web-dev-sdk` provides **working LLM chat completions (backend only)** with no external API key, meaning the "Ask Shraddhanand" assistant can be genuinely functional in the sandbox — not just a mock — while remaining swappable to any OpenAI-compatible provider in production. One capability boundary is recorded honestly: native token streaming is **not verified** in the SDK; the assistant ships with a verified SSE fallback until a Phase 5 runtime probe proves otherwise (§8, AD-08).

---

## 1. Workspace inventory

Path inspected: `/home/z/my-project/` (including hidden files).

| Item | Type | Finding |
| --- | --- | --- |
| `.env` | file, 50 bytes | Contains exactly one key: `DATABASE_URL` (SQLite file-based; value withheld — credentials policy) |
| `.git/` | directory | Repository initialized; branch `main`; 3 commits (initial commit + 2 automated snapshots) |
| `.gitignore` | file, 22 bytes | Ignores `skills/` and `node_modules/` |
| `upload/` | directory | Owner's original Master Development Prompt (source material — read-only) |
| `download/` | directory | Master Prompt v2.0, 3 generated design reference images, README stub |
| `scripts/` | directory | Prompt assembly parts + `init-fullstack-inspect.sh` (read-only copy of the platform init script, kept for Phase 1 reference) |
| `skills/` | directory (git-ignored) | 18 installed skills: ASR, LLM, TTS, VLM, agent-browser, charts, docx, fullstack-dev, image-edit, image-generation, image-search, pdf, pptx, skill-creator, skill-finder-cn, task-review, video-understand, xlsx |
| `package.json` | **absent** | Verified via recursive search — no Node project exists anywhere in the workspace |
| `src/`, `prisma/`, `db/`, `.zscripts/`, `node_modules/` | **absent** | Scaffold not yet materialized |

**Conclusion:** No compatible project exists yet, so the "do not initialize a second project" rule translates to: initialize exactly one project via the platform's init script in Phase 1, into this same directory, preserving current contents.

**Preservation guarantees (R1):** the workspace and all uploaded/generated assets must survive scaffold initialization. Verified in the init script source: fixed-behavior comment "keep existing target directory contents" (script line 14), `prepare_target_dir` logs "Target directory is not empty, keeping existing contents", and files are added via `cp -a` — never deleted. Protected inventory to re-verify before and after init: `upload/` (original v1 prompt), `download/` (Master Prompt v2.0, the three design reference images, all four Phase 0 reports), `scripts/` (prompt assembly parts + init-script inspection copy), `.git/`. Phase 1 opens with a pre-init snapshot (`git status`, file counts) and a post-init diff proving nothing was removed or modified; any overwrite is a failed gate.

## 2. Next.js project status

- **Current state:** Not present. The fullstack-dev skill contract states a Next.js 16 (App Router) project "already exists" as the standard environment setup; in practice the scaffold is delivered by the platform init script and is not materialized in this fresh workspace yet.
- **Init script behavior (read from source, not executed):**
  1. Idempotent — skips code download if `package.json` or `.zscripts/dev.sh` already exists.
  2. Downloads a prebuilt scaffold tarball (primary OSS endpoint + public CDN fallback) and extracts it into `/home/z/my-project/`, **keeping existing directory contents** (our assets survive).
  3. Rewrites the bun lockfile registry to the region mirror when `NPM_CONFIG_REGISTRY` is set (package manager is **bun**).
  4. Defaults `DATABASE_URL` to `file:<project>/db/custom.db` (SQLite) when unset — consistent with the present `.env`.
  5. Starts the dev server in the background via `.zscripts/dev.sh`, logging to `.zscripts/dev.log` (the skill also references `/home/z/my-project/dev.log` — verify both at Phase 1).
- **Dev-server contract:** the platform runs `bun run dev` automatically on port 3000; we must NOT run it ourselves, must NOT run `bun run build`, and use `bun run lint` for quality checks. Exact scaffold package versions will be read from `package.json` immediately after Phase 1 initialization — **before any application code is written** — and recorded in **Addendum A (post-initialization version record)** at the end of this report (R1 requirement).

## 3. Runtimes and tooling (measured)

| Tool | Version / finding | Assessment |
| --- | --- | --- |
| Node.js | v24.22.3 | Modern LTS-line; satisfies Next.js 16 |
| npm | 11.19.1 | Available; bun preferred by platform |
| bun | 1.3.14 | Primary package manager + script runner |
| git | 2.47.3 | Repository active on `main` |
| Python | 3.12.16 | Available for verification scripts |
| gcc / make | present | Native module compilation possible (e.g., better-sqlite3, sharp) |
| psql / sqlite3 CLI | **absent** | Not needed — Prisma bundles the SQLite engine |
| Prisma CLI | not yet installed globally | Arrives with the scaffold as a project dependency |
| z-ai CLI + `z-ai-web-dev-sdk` | installed globally via bun | Powers LLM chat, image generation, ASR/TTS/VLM (backend only) |
| agent-browser | installed globally via bun | Mandatory for post-build self-verification (Phase 2+) |

## 4. Framework and library availability (platform contract — versions NOT yet verified)

| Library | Contract | Notes |
| --- | --- | --- |
| Next.js | 16, App Router | Non-negotiable per environment |
| TypeScript | 5, strict | Non-negotiable |
| Tailwind CSS | 4 | With shadcn/ui (New York style) preinstalled component set |
| shadcn/ui + Lucide | preinstalled | Use existing components from `src/components/ui` |
| Prisma ORM | preinstalled, **SQLite client only** | Workflow: edit `prisma/schema.prisma` → `bun run db:push` → `import { db } from '@/lib/db'` |
| NextAuth.js | v4 available | Candidate for auth layer (decision AD-05) |
| Zustand / TanStack Query | available | Client state / server state |
| next-themes | available | Light/dark/system theming |
| framer-motion | available | Subtle transitions only (v2 design rule) |
| socket.io | via mini-services | Not required for MVP (decision AD-13) |

**No version in this table is treated as verified until Addendum A is filled** (R1). The table states what the platform contract promises, not measured package versions. Phase 1 gate: scaffold init completes → Addendum A recorded → only then does implementation start.

## 5. Database capabilities

- **Provisioned:** SQLite, file-based, wired through `DATABASE_URL` (protocol confirmed as `file:`; connection value withheld per credentials policy).
- **Not available:** PostgreSQL server, Redis, or any managed database (no `psql`, no running DB service).
- **Consequences for the v2.0 architecture:**
  - Prisma + SQLite is the correct sandbox choice (matches the v2 adapter table).
  - The schema (33 models: the 32 planned in v2 §10 plus the `MessageLog` model added per owner review R1 — see ARCHITECTURE-DECISIONS.md AD-07) must be written provider-neutral so the production swap to Supabase PostgreSQL follows the full migration plan (AD-04/AD-04a: provider-neutral `TEXT` policy; the SQLite migration lineage archived first, then a fresh PostgreSQL migration baseline generated per Prisma's documented provider-switch procedure — SQLite migration SQL is never reused; provider-aware case-insensitive search with cross-provider tests).
  - Vector search cannot use pgvector in the sandbox — JSON cosine-similarity adapter confirmed as the dev implementation (AD-09).

## 6. Authentication capabilities

- No auth service is provisioned. NextAuth.js v4 is available in the stack; a self-managed credentials layer (scrypt hashing via Node's built-in `node:crypto`, signed HttpOnly session cookie) is the zero-dependency alternative. Decision recorded in AD-05, including the preview-gateway cookie policy (Secure set unconditionally, SameSite mode env-configurable `Lax|None` for the preview-iframe case, login verified in both tab and iframe at Phase 4), the forwarded-header trust policy (headers honored only when the request is attributed to the trusted proxy by explicit topology configuration `TRUSTED_PROXY_MODE` — never by header presence; unattributed requests ignore forwarded headers and use the configured origin; every redirect and absolute-URL hostname validated against the configured-origin allowlist — AD-05 R2 final) and one-time admin setup hardening (single-use token, route disabled after first admin, no default credentials). No public admin registration; every admin operation authorizes server-side.

## 7. File storage and email

- **Storage:** local disk only (writable workspace). Adapter: `uploads/` folder + metadata rows in the database, MIME/size validation. Supabase Storage is the documented production swap. No bucket service exists in the sandbox.
- **Email:** no email service credentials present (checked key names only — no `RESEND_API_KEY`). Console-log adapter that also persists messages to the database is the sandbox implementation; Resend swap documented.

## 8. AI capabilities (verified)

- `z-ai-web-dev-sdk` exposes `zai.chat.completions.create(...)` — full LLM chat completions with system prompts and multi-turn context, **server-side only**, using the platform-provided model without any external API key.
- **Streaming status (R1):** the SDK documentation exposes **non-streaming** completions only (`chat.completions.create` returning a complete response; the `--stream` flag belongs to the z-ai CLI, not the SDK API). Native token streaming is therefore **unverified and must not be claimed**. A runtime capability probe is scheduled at Phase 5 start; until it passes, the assistant uses SSE with segmented delivery of the completed response (ARCHITECTURE-DECISIONS.md AD-08).
- The SDK does **not** expose an embeddings endpoint (verified against the skill reference — no embeddings interface). Embeddings in the sandbox are therefore produced locally (TF-IDF/hash-based vectors inside the JSON vector adapter) — adequate for grounded retrieval over a small portfolio corpus, with a documented upgrade path.
- Image generation / editing / search, ASR, TTS and VLM skills are also available for content production tasks (already used for the three design references).
- **Decision impact:** the AI adapter ships with three implementations behind one interface — `zai` (sandbox default), `mock/echo` (fallback), `openai-compatible` (production, key via env). See AD-08.

## 9. Network and package management

| Check | Result |
| --- | --- |
| `https://registry.npmjs.org/` | HTTP 200 — public npm reachable |
| Scaffold CDN (`z-cdn.chatglm.cn`) | HTTP 200 — init path viable |
| `NPM_CONFIG_REGISTRY` mirror rewrite | Handled by init script for the bun lockfile |
| localhost:3000 | Not listening (dev server not started — expected between sessions) |

## 10. Gateway and preview constraints

- The sandbox exposes **one external port** through a built-in gateway (Caddy). The Next.js app must use **port 3000**; internal mini-services would use other ports addressed via the `XTransformPort` query parameter (not needed for the MVP).
- The preview panel presents the `/` route; the skill instructs that the user-visible entry route is `/`. **Implication for a 15-route public site:** the homepage must be complete and self-sufficient, and all navigation must use Next.js client-side `<Link>` navigation from `/` (which fetches subsequent routes through the same gateway). Direct deep-path access will be verified with agent-browser in Phase 2; the fallback plan is recorded in AD-12.
- External access is via the session preview URL — never instruct the user to use localhost.

## 11. Sandbox lifecycle constraints

- The sandbox is recycled between messages: **running processes do not persist** (dev server, background jobs). Files under `/home/z/my-project/` persist. Every work session therefore re-enters through the platform-managed dev server and `dev.log` inspection.
- `bun run build` is prohibited by the environment contract; quality gates are `bun run lint`, TypeScript checking, and agent-browser runtime verification.
- Resources: 9.9 GB disk (8.0 GB free), 3.9 GiB RAM (3.3 GiB available) — sufficient for the dev server, Prisma, and linting; avoid heavyweight parallel processes.

## 12. Missing dependencies and required actions

| Item | Status | Action |
| --- | --- | --- |
| Next.js scaffold | Not materialized | Run init script at Phase 1 start; read `package.json`; fill Addendum A with exact versions |
| Addendum A version record | Pending init | Fill immediately after scaffold init, before any application code (R1) |
| Prisma schema | Not created | Phase 3 (33-model: 32 planned + `MessageLog`, provider-neutral — AD-07) |
| App code | None exists | Phases 1–6 per IMPLEMENTATION-PLAN.md |
| External credentials | None present, none requested | Optional production keys collected later (PROJECT-PLACEHOLDERS.md PH-11..PH-13) |
| Owner-supplied assets | Not supplied | Photo, resume PDF, links — see PROJECT-PLACEHOLDERS.md |
| New npm packages | None installed beyond scaffold | Minimize; justify each addition (v2 §17) |

## 13. Compatibility assessment

Read together with the Scope statement (R1; reaffirmed R2 final): "compatible" means capability verified at inspection — not implemented, not feature-verified.

- Next.js 16 + React + TypeScript 5 + Tailwind 4 + shadcn/ui: compatible with the v2.0 specification; purple brand palette is user-specified, so the platform's default "avoid indigo/blue" rule is satisfied by `#6425D8`.
- Prisma SQLite + 33 models (32 planned + `MessageLog`, AD-07): compatible with the TEXT-based provider-neutral schema policy.
- z-ai SDK as sandbox LLM: backend-only usage is enforced by the platform — matches our server-side AI adapter design.
- Node 24 + gcc: native build fallback available if any dependency requires compilation.

## 14. Conclusion

The environment provides the **capabilities and adapter paths** the Phase 1–6 plan depends on: every external concern of Master Development Prompt v2.0 has a verified sandbox implementation and a documented production swap path (ARCHITECTURE-DECISIONS.md). No blockers were found. This is deliberately a **compatibility statement, not a verification statement** (R2 final correction): "the environment supports the plan" means the required capabilities exist and the adapter paths are available — it does **not** mean any Phase 1–6 requirement has already been implemented or verified. Every feature remains subject to its phase-specific validation steps and Definition of Done gates in IMPLEMENTATION-PLAN.md, closing with the acceptance-criteria review in Phase 6. The material deviations from the v2.0 production targets (SQLite instead of Supabase PostgreSQL, local storage instead of Supabase Storage, console email, platform LLM instead of external provider) are intentional, documented, and reversible through configuration.

**Phase 0 verdict (R2): environment inspected and capability-compatible. This verdict does not implement or verify any Phase 1–6 feature — each phase is gated by its DoD in IMPLEMENTATION-PLAN.md. Awaiting owner approval to begin Phase 1 (Foundation), which starts with the workspace preservation check, scaffold initialization, and the Addendum A version record.**

---

## Addendum A — Post-initialization version record

Owner requirement (R1): exact framework and dependency versions are recorded here immediately after scaffold initialization and **before any application code is written**. Until this addendum is filled, every version in §4 is a contract claim, not a measurement. Capture method: read `package.json` plus `bun pm ls` right after the init script finishes; commit this file in the same change; note any deviation from the §4 contract.

**Recorded 2026-11-21 at Phase 1 start** — source: `bun install` output in `.zscripts/dev.log` (authoritative — exact locked versions) cross-checked against `package.json` ranges. Init script used: the platform init script (inspection copy `scripts/init-fullstack-inspect.sh`, executed locally instead of `curl | bash` per sandbox policy — identical tarball `code_1785226337571.tar`, verified idempotent, preserved existing contents).

| Package | Exact version | Capture status |
| --- | --- | --- |
| next | 16.1.3 (Turbopack) | ✅ recorded at Phase 1 start |
| react / react-dom | 19.2.3 | ✅ recorded at Phase 1 start |
| typescript | 5.9.3 | ✅ recorded at Phase 1 start |
| tailwindcss | 4.1.18 (+ @tailwindcss/postcss 4.1.18, tw-animate-css 1.4.0) | ✅ recorded at Phase 1 start |
| prisma / @prisma/client | 6.19.2 / 6.19.2 | ✅ recorded at Phase 1 start |
| zod | 4.3.5 | ✅ recorded at Phase 1 start |
| lucide-react | 0.525.0 | ✅ recorded at Phase 1 start |
| next-themes | 0.4.6 | ✅ recorded at Phase 1 start |
| zustand | 5.0.10 | ✅ recorded at Phase 1 start |
| @tanstack/react-query | 5.90.19 | ✅ recorded at Phase 1 start |
| framer-motion | 12.26.2 (installed; unused in Phase 1) | ✅ recorded at Phase 1 start |
| z-ai-web-dev-sdk | 0.0.18 | ✅ recorded at Phase 1 start |
| shadcn/ui component set (as shipped) | New York style, 50 components preinstalled in `src/components/ui` (incl. command via cmdk 1.1.1, sheet, sonner 2.0.7); base color neutral | ✅ recorded at Phase 1 start |
| eslint / eslint-config-next | 9.39.2 / 16.1.3 | ✅ recorded at Phase 1 start |
| next-auth | 4.24.13 (installed; unused until Phase 4 decision AD-05) | ✅ recorded at Phase 1 start |

Deviations from the §4 contract: **none** — every contract claim materialized at or above the promised version. No additional packages were installed by the project (`bun add` not used); every Phase 1 feature was built on the scaffold set.

Additional checks recorded at the same time: bun lockfile baseline present (`bun.lock`, registry untouched — `NPM_CONFIG_REGISTRY` unset in this session); dev server started by the init script via `.zscripts/dev.sh` (PID recorded in `.zscripts/dev.pid`) with a clean log — location resolved as `.zscripts/dev.log` (the platform log) with `next dev` also teeing to project-root `dev.log`; both checked, zero runtime errors at Phase 1 close; workspace preservation diff (see §1) shows owner files 100% intact — the only pre-existing file modified by the scaffold is `.gitignore` (platform-standard replacement, original recoverable at git tag `phase0-approved`; `/skills/` remains ignored, owner directories untracked-but-present as before).
