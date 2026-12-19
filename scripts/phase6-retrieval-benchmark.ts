/**
 * Phase 6 performance benchmark — AI hybrid retrieval latency (real measurement).
 *
 * Runs the production retrieval path (ingest → in-memory index → hybrid
 * TF-IDF+BM25 retrieval) directly against the SQLite database, over a fixed
 * query set, and reports p50/p95/p99 latency per stage. This measures the
 * retrieval engine itself — NOT the LLM generation (which is a network call
 * to the provider and is reported separately by ai:eval timings).
 *
 * Usage: bun scripts/phase6-retrieval-benchmark.ts
 */
import { performance } from "node:perf_hooks";
import { config } from "dotenv";
config({ path: ".env", quiet: true });

const NODE_ENV = process.env.NODE_ENV ?? "development"; void NODE_ENV;

async function main() {
  const { retrieveEvidence, loadChatConfig } = await import("../src/lib/ai/chat");
  const chatConfig = await loadChatConfig();
  const queries: string[] = [
    "What is Shraddhanand's education background?",
    "Which projects has he built?",
    "What services are offered?",
    "How can I contact Shraddhanand?",
    "What is the Enterprise RAG project about?",
    "What experience does he have with LLMs?",
    "Is he available for work?",
    "What research has he done?",
    "What technologies does he know?",
    "Tell me about Vrundora",
    "What is his email address?",
    "What are the terms of service?",
    "Does the site have a privacy policy?",
    "What is spectral matching research about?",
    "How does the AI assistant work?",
    "What OCR capabilities exist?",
    "What is the document QA system?",
    "Which skills are listed on the resume?",
    "What is the FAQ about?",
    "Where did he study computer science?",
  ];

  // Warm-up: first call builds/loads the index.
  const warmStart = performance.now();
  await retrieveEvidence(queries[0], chatConfig);
  const warmMs = performance.now() - warmStart;

  const latencies: number[] = [];
  for (const q of queries) {
    const t0 = performance.now();
    await retrieveEvidence(q, chatConfig);
    latencies.push(performance.now() - t0);
  }
  latencies.sort((a, b) => a - b);
  const p = (q: number) => latencies[Math.min(latencies.length - 1, Math.floor((q / 100) * latencies.length))];

  const report = {
    benchmark: "ai-hybrid-retrieval",
    runAt: new Date().toISOString(),
    environment: "dev server host (same runtime as app), SQLite, TF-IDF+BM25 in-memory index",
    queries: queries.length,
    indexWarmupMs: Math.round(warmMs * 100) / 100,
    p50Ms: Math.round(p(50) * 100) / 100,
    p95Ms: Math.round(p(95) * 100) / 100,
    p99Ms: Math.round(p(99) * 100) / 100,
    maxMs: Math.round(latencies[latencies.length - 1] * 100) / 100,
    note: "Measures retrieval only. Sandbox corpus is small (12 knowledge sources); production pgvector will differ. LLM round-trip is excluded by design.",
  };
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error("benchmark failed:", err?.message ?? err);
  process.exit(1);
});
