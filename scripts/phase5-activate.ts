/**
 * Phase 5 one-time activation of the EXISTING sandbox database row
 * (the idempotent seed uses `update: {}` and deliberately never overwrites
 * admin-owned configuration). This script is the Phase 5 equivalent of the
 * seed's fresh-install defaults:
 *   - provider zai (probe-verified), model glm-4-plus
 *   - assistant enabled
 *   - faq added to the knowledge-source map (authorization §4)
 *   - suggested questions updated to the §14 verified set
 * Fresh installs get all of this from scripts/seed.ts directly.
 *
 * Usage: bun scripts/phase5-activate.ts
 */
import { db } from "../src/lib/adapters/db";
import { SUGGESTED_QUESTIONS } from "../src/lib/content/ai";
import { reindexSources } from "../src/lib/ai/ingest";

async function main() {
  const config = await db.aIConfiguration.findUnique({ where: { id: "ai" } });
  if (!config) {
    console.error("AIConfiguration row missing — run the seed first.");
    process.exit(1);
  }

  const knowledgeSources = JSON.parse(config.knowledgeSourcesJson || "{}") as Record<string, boolean>;
  knowledgeSources.faq = true;

  await db.aIConfiguration.update({
    where: { id: "ai" },
    data: {
      enabled: true,
      provider: "zai",
      model: "glm-4-plus",
      embeddingModel: "local-tfidf-hash-512",
      knowledgeSourcesJson: JSON.stringify(knowledgeSources),
      suggestedQuestionsJson: JSON.stringify([...SUGGESTED_QUESTIONS]),
    },
  });
  console.log("AIConfiguration activated: enabled=true, provider=zai, model=glm-4-plus, faq source added.");

  console.log("Running the initial full knowledge index build…");
  const result = await reindexSources();
  console.log(
    `Ingest complete: considered=${result.sourcesConsidered}, reindexed=${result.sourcesReindexed}, ` +
      `unchanged=${result.sourcesSkippedUnchanged}, removed=${result.sourcesRemoved}, chunks=${result.chunksWritten}, ` +
      `errors=${result.errors.length}`
  );
  if (result.errors.length > 0) console.error("Ingest errors:", result.errors);

  await db.$disconnect();
}

main().catch((error) => {
  console.error("Activation failed:", error);
  process.exit(1);
});
