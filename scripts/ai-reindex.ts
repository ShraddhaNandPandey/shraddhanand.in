/**
 * AI knowledge re-index CLI (ops tool; the admin UI exposes the same action).
 * Re-collects all eligible published sources, re-chunks changed content,
 * removes stale chunks and rebuilds the in-memory vector index.
 *
 * Usage: bun scripts/ai-reindex.ts [--force]
 */
import { reindexSources } from "../src/lib/ai/ingest";
import { vectorStore } from "../src/lib/adapters/vector";

async function main() {
  const force = process.argv.includes("--force");
  console.log(`Re-indexing knowledge (force=${force})…`);
  const result = await reindexSources({ force });
  console.log(
    `considered=${result.sourcesConsidered} reindexed=${result.sourcesReindexed} ` +
      `unchanged=${result.sourcesSkippedUnchanged} removed=${result.sourcesRemoved} chunks=${result.chunksWritten}`
  );
  if (result.errors.length > 0) {
    console.error("Errors:", result.errors);
    process.exitCode = 1;
  }
  const stats = vectorStore.stats();
  console.log(`Index: ${stats.chunks} chunks across ${stats.sources} sources (ready=${stats.ready})`);
  await import("../src/lib/adapters/db").then(({ db }) => db.$disconnect());
}

main().catch((error) => {
  console.error("Re-index failed:", error);
  process.exit(1);
});
