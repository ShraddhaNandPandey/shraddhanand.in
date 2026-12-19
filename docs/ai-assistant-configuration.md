# AI assistant configuration guide

Ask Shraddhanand AI is a retrieval-grounded assistant: it answers **only**
from ingested published content, cites its sources, and refuses to invent.

## Providers

| Provider | Where | Config | Streaming |
| --- | --- | --- | --- |
| `zai` | Sandbox default | none (z-ai-web-dev-sdk, server-side) | native token streaming (probe-verified, glm-4-plus — `PHASE5-STREAMING-PROBE.json`) |
| `mock` | Tests only | none | deterministic canned turns; never presented as a real grounded answer |
| `openai-compatible` | Production | `AI_PROVIDER=openai-compatible` + `AI_BASE_URL` + `AI_API_KEY` + `AI_MODEL` (server-side only, never echoed) | per provider |

Provider selection is admin-controlled (Admin → AI Assistant) and env-backed.
Provider outage degrades to a safe SSE error event; the public site never
breaks (HTTP guardrail tests).

## Knowledge sources

Admin → AI Assistant controls per-source toggles. Sources are ingested from
**published/approved content only**: profile, projects, research, experience,
education, skills, services, FAQ, blog posts, and the resume PDF (once PH-02
is uploaded and the toggle enabled; text extracted via `pdftotext`, 40 KB cap).

Excluded **by construction and by eval canary**: draft/unpublished content,
inquiries + CRM notes, admin data, and any MDL-confidential material.

## Ingestion pipeline

`src/lib/ai/ingest.ts` → normalize → strip markup/hidden metadata → chunk
(400–800 tokens, ~15% overlap) → `AIKnowledgeChunk` rows with 8 metadata
fields (source type/title/URL-slug/source id/visibility/publication status/
chunk index/content version) → versioned re-index hooks fire on every content
change; `bun run ai:reindex` rebuilds safely (out-of-scope sources are
protected — the Phase 5 critical bug fix).

## Vectors and retrieval

- Sandbox: local TF-IDF/hash vectorizer (`local-tfidf-hash-512`) + BM25
  (k1=1.5, b=0.75), fused by an admin-configurable weight; JSON vectors in
  TEXT columns; in-memory index rebuilt at boot, incremental updates.
- This is a documented lexical approximation (PH-25) — NOT neural-quality
  semantic matching; the assistant prefers honest refusal over guessing.
- Production: embeddings are **regenerated** with the provider embedding
  model (never migrate TF-IDF vectors); pgvector is the documented swap (AD-09).
- Measured latency (Phase 6 benchmark, sandbox corpus): p50 0.22 ms,
  p95 4.25 ms for hybrid retrieval.

## Guardrails

- System prompt assembled server-side only; never disclosed (leak sanitizer +
  eval criterion).
- Input cap 2,000 chars; 10 msgs / 10 min / IP; global daily cap; per-question
  retrieval with relevance threshold (top 4–6); citations map to the exact
  evidence used.
- Insufficient evidence → explicit "no sufficient verified information"
  response — never invention (eval categories unk-1…5, conf-1…4, inj-1…3).

## Eval suite

`bun run ai:eval` runs 38 golden cases over 14 categories with 6 metrics
(retrieval hit, grounding, citation correctness, unknown handling,
confidentiality refusal, injection resistance). Verdict PASS requires every
criterion green AND zero provider errors. `--resume` carries forward passed
cases. Latest full-run report: `download/PHASE5-AI-EVAL-REPORT.json`
(36/38 — the 2 failures were provider-429 artifacts, retried via
`scripts/phase5-eval-retry.sh`).
