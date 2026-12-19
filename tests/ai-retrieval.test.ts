/**
 * Phase 5 retrieval-engine tests — visibility enforcement, fusion, dedupe,
 * incremental upsert/remove against a real in-memory index backed by the
 * actual vector store module (isolated source ids; the DB rows it writes are
 * cleaned up).
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { vectorStore } from "@/lib/adapters/vector";
import { db } from "@/lib/adapters/db";

const TEST_PREFIX = "unittest:";

async function makeDocument(sourceType: string, title: string): Promise<string> {
  const doc = await db.aIKnowledgeDocument.create({
    data: { sourceType, sourceSlug: null, title, isVisible: true },
  });
  return doc.id;
}

let docIds: string[] = [];

beforeAll(async () => {
  await vectorStore.ensureReady();
});

afterAll(async () => {
  for (const id of docIds) {
    await db.aIKnowledgeChunk.deleteMany({ where: { documentId: id } });
    await db.aIKnowledgeDocument.deleteMany({ where: { id } });
  }
  await db.$disconnect();
});

describe("vector store", () => {
  test("index rebuild loads persisted chunks", async () => {
    const stats = await vectorStore.rebuild();
    expect(stats.chunks).toBeGreaterThan(0);
    expect(stats.sources).toBeGreaterThan(0);
  });

  test("hidden chunks are excluded from queries (visibility enforced at query time)", async () => {
    const documentId = await makeDocument("unittest", "Hidden unit fixture");
    docIds.push(documentId);
    await vectorStore.upsertSource({
      sourceId: `${TEST_PREFIX}hidden`,
      sourceType: "unittest",
      sourceSlug: null,
      title: "Hidden unit fixture",
      url: null,
      visibility: "hidden",
      chunks: [{ chunkIndex: 0, text: "Secret canary text ZXZ991 unique phrase", vector: new Array(512).fill(0.01), tokenCount: 6, documentId }],
    });

    const publicResults = await vectorStore.query("Secret canary ZXZ991", { includeHidden: false }, 6, 0.5);
    expect(publicResults.some((r) => r.chunk.sourceId === `${TEST_PREFIX}hidden`)).toBe(false);

    const includeResults = await vectorStore.query("Secret canary ZXZ991", { includeHidden: true }, 6, 0.5);
    expect(includeResults.some((r) => r.chunk.sourceId === `${TEST_PREFIX}hidden`)).toBe(true);

    await vectorStore.deleteBySource(`${TEST_PREFIX}hidden`);
  });

  test("upsert-then-query ranks matching content first and deletes cleanly", async () => {
    const documentId = await makeDocument("unittest", "Unit fixture A");
    docIds.push(documentId);
    const embed = async (texts: string[]) => vectorStore.embedTexts(texts);
    const [v1, v2] = await embed([
      "The Vrundora jewellery platform uses Next.js Prisma Supabase and Zustand.",
      "Totally unrelated content about shipbuilding docks and cranes.",
    ]);
    await vectorStore.upsertSource({
      sourceId: `${TEST_PREFIX}a`,
      sourceType: "unittest",
      sourceSlug: null,
      title: "Unit fixture A",
      url: null,
      visibility: "public",
      chunks: [
        { chunkIndex: 0, text: "The Vrundora jewellery platform uses Next.js Prisma Supabase and Zustand.", vector: v1!, tokenCount: 10, documentId },
        { chunkIndex: 1, text: "Totally unrelated content about shipbuilding docks and cranes.", vector: v2!, tokenCount: 9, documentId },
      ],
    });

    const results = await vectorStore.query("Tell me about the Vrundora jewellery platform", { includeHidden: false }, 6, 0.5);
    const hit = results.find((r) => r.chunk.sourceId === `${TEST_PREFIX}a`);
    expect(hit).toBeDefined();
    expect(hit!.chunk.chunkIndex).toBe(0); // the matching chunk, not the unrelated one

    // Clean removal (both index and DB).
    await vectorStore.deleteBySource(`${TEST_PREFIX}a`);
    const dbRows = await db.aIKnowledgeChunk.count({ where: { sourceId: `${TEST_PREFIX}a` } });
    expect(dbRows).toBe(0);
    const after = await vectorStore.query("Vrundora jewellery platform", { includeHidden: false }, 6, 0.5);
    expect(after.some((r) => r.chunk.sourceId === `${TEST_PREFIX}a`)).toBe(false);
  });

  test("hybrid fusion combines vector and keyword legs (weight extremes)", async () => {
    const documentId = await makeDocument("unittest", "Unit fixture B");
    docIds.push(documentId);
    const [v] = await vectorStore.embedTexts(["Hybrid search combines semantic and keyword scoring."]);
    await vectorStore.upsertSource({
      sourceId: `${TEST_PREFIX}b`,
      sourceType: "unittest",
      sourceSlug: null,
      title: "Unit fixture B",
      url: null,
      visibility: "public",
      chunks: [{ chunkIndex: 0, text: "Hybrid search combines semantic and keyword scoring.", vector: v!, tokenCount: 8, documentId }],
    });

    const vectorOnly = await vectorStore.query("Hybrid search combines semantic and keyword scoring", { includeHidden: false }, 6, 1.0);
    const keywordOnly = await vectorStore.query("Hybrid search combines semantic and keyword scoring", { includeHidden: false }, 6, 0.0);
    expect(vectorOnly.some((r) => r.chunk.sourceId === `${TEST_PREFIX}b`)).toBe(true);
    expect(keywordOnly.some((r) => r.chunk.sourceId === `${TEST_PREFIX}b`)).toBe(true);

    await vectorStore.deleteBySource(`${TEST_PREFIX}b`);
  });

  test("corpus embedding is consistent with corpus statistics (deterministic)", async () => {
    const texts = ["Deterministic corpus embedding check.", "Deterministic corpus embedding check."];
    const [a, b] = await vectorStore.embedTexts(texts);
    expect(a).toEqual(b);
  });
});
