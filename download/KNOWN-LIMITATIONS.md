# Known limitations — SHRADDHANAND. Portfolio Platform

**Phase 6 issue (2026-11-21).** Honest register of every known limitation with
its production swap path. Nothing here is hidden in the UI or reports; each
item is also cross-referenced from PRODUCTION-READINESS-CHECKLIST.md.

## AI subsystem

| # | Limitation | Evidence / tracking | Production swap path |
| --- | --- | --- | --- |
| A1 | TF-IDF/hash embeddings are a **lexical approximation, not neural** — paraphrases with disjoint vocabulary may retrieve poorly | PH-25, AD-09; quantified by ai:eval (all retrieval criteria PASS on this corpus) | Regenerate embeddings with the provider embedding model + pgvector at cutover; vectors are never migrated |
| A2 | In-memory rate limiting is a **single-instance control**, not a distributed limiter | PH-26; 10 AI msgs/10 min/IP + daily cap verified | Durable limiter (e.g. Upstash Redis) at production swap |
| A3 | Hourly knowledge-staleness sweep runs **in-process** (no sweep on cold starts) | PH-27 | Durable scheduler (Vercel Cron + `CRON_SECRET`) |
| A4 | `ai:eval` verdict currently **FAIL(2 provider-429 artifacts)** — 36/38 criteria PASS across all 14 categories; the 2 failures are generation-stage provider-quota errors, not application failures | `reports/ai-eval-report.json` (36 pass / 2 provider 429; skill-3, cite-2) | `bun run ai:eval -- --resume` when the provider quota window replenishes; also re-run post-cutover (Phase 7 §8) |

## Security

| # | Limitation | Evidence | Mitigation / swap |
| --- | --- | --- | --- |
| S1 | CSP `script-src` retains `'unsafe-inline'` (App Router inline flight-data bootstrap) — blocks third-party scripts, not inline injection | Phase 6 dev-verified profile | nonce + `'strict-dynamic'` profile to verify at Vercel Preview where a production build can be tested |
| S2 | Destructive-button contrast: white on `#dc2626` = 4.41:1 (0.09 below AA normal-text; AA large-bold passes) | computed-style check, Phase 6 | darken `--destructive` for button fills at a polish pass |
| S3 | Dev-only `AUTH_SECRET` fallbacks diverge (middleware static string vs adapter ephemeral random) when unset — dev admin login breaks | Root-caused and fixed in Phase 6: contract is now "AUTH_SECRET required everywhere"; middleware fails closed + adapter fail-fasts in production; `.env.example` documents it | None needed (fixed); keep AUTH_SECRET set in every environment |

## Performance

| # | Limitation | Evidence | Swap |
| --- | --- | --- | --- |
| P1 | Core Web Vitals (LCP < 2.5 s, CLS < 0.1, INP < 200 ms) **NOT TESTED** — no Chrome/Lighthouse in the sandbox | Phase 6 honest record | Measure at Vercel Preview (real production build) in Phase 7 |
| P2 | Production bundle size **NOT TESTED** — `bun run build` is prohibited by the sandbox environment contract | Phase 6 honest record | First production build at Vercel Preview; review route chunks then |
| P3 | `next/image` not yet used on public pages — every public visual is inline-SVG (BrandedCover/monogram); raster media arrives with PH-01 | grep-verified (only admin MediaLibrary renders a raw `<img>`, with alt + lazy) | Adopt `next/image` when the first raster asset ships |

## Environment / platform

| # | Limitation | Evidence | Swap |
| --- | --- | --- | --- |
| E1 | Dev server is killed intermittently by the platform between operations (11 HTTP-dependent tests fail while it is down; all pass with it up) | Phase 6 observed twice; 108/108 re-verified after each restart | None needed for production (Vercel manages processes) |
| E2 | `typescript.ignoreBuildErrors: true` remains from scaffold (src/ typechecks clean today) | tsc verified | Set to `false` before the production build (recommended Phase 7 action) |
| E3 | Shared z.ai provider quota exhaustion (429) can block generation-stage eval/answer runs | Phase 6 eval retries | Resume path + production provider choice (owner decision) |

## Content (owner-supplied, pending)

PH-01 profile photograph · PH-02 resume PDF · PH-03 long biography ·
PH-04 exact activity dates/official names · PH-06 Vrundora implementation
scope/links/approval · PH-07 research artifacts · PH-08 GitHub URL ·
PH-11 production domain. Each renders an honest branded pending state today
(see PROJECT-PLACEHOLDERS.md).
