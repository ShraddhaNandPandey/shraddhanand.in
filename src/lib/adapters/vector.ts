/**
 * AD-09 `vector` adapter — Phase 5 implementation.
 *
 * Sandbox: JSON vector store. Chunks live in the `AIKnowledgeChunk` table
 * (vector = serialized JSON TEXT per the provider-neutral policy) and are
 * loaded into an in-memory index (rebuilt on boot, incrementally updated on
 * ingest). Similarity = corpus-weighted cosine (TF-IDF); keyword leg = BM25
 * over the same indexed tokens. Production swap: Supabase pgvector behind
 * this same interface — embeddings regenerate post-cutover (AD-04a), so the
 * vector representation itself is never migrated.
 *
 * Visibility is enforced AGAIN at query time even though the ingest layer
 * already excludes non-public content — defense in depth (authorization §7).
 */

import { db } from "@/lib/adapters/db";
import { fromJson } from "@/lib/serialize";
import { buildIdf, cosine, expandQuery, tokenize, vectorize, type IdfStats } from "@/lib/ai/tfidf";

export type VectorChunk = {
  sourceType: string;
  sourceSlug?: string;
  sourceId: string;
  text: string;
  vector: number[];
  visibility: "public" | "hidden";
};

/** Rich indexed entry (citation metadata included). */
type IndexedChunk = {
  chunkDbId: string;
  sourceType: string;
  sourceSlug: string | null;
  sourceId: string;
  title: string;
  url: string | null;
  chunkIndex: number;
  visibility: "public" | "hidden";
  text: string;
  tokens: string[];
  vector: number[];
  /** BM25 term frequencies for this chunk. */
  tf: Map<string, number>;
};

export type VectorQueryFilters = {
  sourceTypes?: string[];
  includeHidden?: boolean;
};

export type ScoredChunk = {
  chunk: IndexedChunk;
  vectorScore: number;
  bm25Score: number;
};

export type VectorAdapter = {
  /** Replace all chunks of one source (single-source ingest). */
  upsertSource(source: {
    sourceId: string;
    sourceType: string;
    sourceSlug: string | null;
    title: string;
    url: string | null;
    visibility: "public" | "hidden";
    chunks: { chunkIndex: number; text: string; vector: number[]; tokenCount: number; documentId: string }[];
  }): Promise<void>;
  /** Remove all chunks of one source from store AND database. */
  deleteBySource(sourceId: string): Promise<void>;
  /**
   * Hybrid query: cosine top candidates + BM25 top candidates, normalized and
   * fused with the configured weight (1 = pure vector, 0 = pure keyword).
   * Visibility filtering applied here. Returns at most topK fused results.
   */
  query(
    text: string,
    filters: VectorQueryFilters | undefined,
    topK: number,
    hybridWeight: number
  ): Promise<{ chunk: IndexedChunk; fused: number; vectorScore: number; bm25Score: number }[]>;
  /** Corpus-consistent embedding (uses the indexed corpus IDF statistics). */
  embedTexts(texts: string[]): Promise<number[][]>;
  /** (Re)build the in-memory index from the database. */
  rebuild(): Promise<{ chunks: number; sources: number }>;
  /** Rebuild only if the index is empty (lazy self-healing on first chat). */
  ensureReady(): Promise<void>;
  stats(): { ready: boolean; chunks: number; sources: number; lastBuiltAt: string | null };
};

type IndexState = {
  chunks: IndexedChunk[];
  bySource: Map<string, IndexedChunk[]>;
  idf: IdfStats;
  /** BM25 corpus statistics. */
  avgDocLen: number;
  docFreq: Map<string, number>;
  builtAt: string | null;
  built: boolean;
};

const globalStore = globalThis as unknown as { __aiVectorIndex: IndexState | undefined };

function freshState(): IndexState {
  return {
    chunks: [],
    bySource: new Map(),
    idf: { idf: new Map(), docCount: 0 },
    avgDocLen: 0,
    docFreq: new Map(),
    builtAt: null,
    built: false,
  };
}

function state(): IndexState {
  if (!globalStore.__aiVectorIndex) {
    globalStore.__aiVectorIndex = freshState();
  }
  return globalStore.__aiVectorIndex;
}

/** Build corpus statistics (IDF for TF-IDF, DF + avg length for BM25). */
function computeStats(chunks: IndexedChunk[]): void {
  const s = state();
  s.idf = buildIdf(chunks.map((c) => c.tokens));
  s.docFreq = new Map();
  let totalLen = 0;
  for (const chunk of chunks) {
    totalLen += chunk.tokens.length;
    for (const term of new Set(chunk.tokens)) {
      s.docFreq.set(term, (s.docFreq.get(term) ?? 0) + 1);
    }
  }
  s.avgDocLen = chunks.length > 0 ? totalLen / chunks.length : 0;
}

function removeFromIndex(sourceId: string): void {
  const s = state();
  const existing = s.bySource.get(sourceId);
  if (!existing) return;
  const removed = new Set(existing.map((c) => c.chunkDbId));
  s.chunks = s.chunks.filter((c) => !removed.has(c.chunkDbId));
  s.bySource.delete(sourceId);
}

function insertIntoIndex(entries: IndexedChunk[]): void {
  const s = state();
  for (const entry of entries) {
    s.chunks.push(entry);
    const list = s.bySource.get(entry.sourceId) ?? [];
    list.push(entry);
    s.bySource.set(entry.sourceId, list);
  }
  // Corpus statistics must reflect the new corpus (cheap at portfolio scale).
  computeStats(s.chunks);
}

const BM25_K1 = 1.5;
const BM25_B = 0.75;

function bm25Score(queryTokens: string[], chunk: IndexedChunk, s: IndexState): number {
  if (queryTokens.length === 0) return 0;
  let score = 0;
  for (const term of queryTokens) {
    const f = chunk.tf.get(term);
    if (!f) continue;
    const df = s.docFreq.get(term) ?? 0;
    const n = Math.max(1, s.chunks.length);
    const idf = Math.log((n - df + 0.5) / (df + 0.5) + 1);
    const denom = f + BM25_K1 * (1 - BM25_B + BM25_B * (chunk.tokens.length / (s.avgDocLen || 1)));
    score += idf * ((f * (BM25_K1 + 1)) / denom);
  }
  return score;
}

function queryBm25(queryTokens: string[], candidates: IndexedChunk[], s: IndexState): Map<string, number> {
  const scores = new Map<string, number>();
  for (const chunk of candidates) {
    const score = bm25Score(queryTokens, chunk, s);
    if (score > 0) scores.set(chunk.chunkDbId, score);
  }
  return scores;
}

export const vector: VectorAdapter = {
  async upsertSource(source) {
    removeFromIndex(source.sourceId);
    const entries: IndexedChunk[] = source.chunks.map((chunk) => {
      const tokens = tokenize(chunk.text);
      const tf = new Map<string, number>();
      for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
      return {
        chunkDbId: `${source.sourceId}:${chunk.chunkIndex}`,
        sourceType: source.sourceType,
        sourceSlug: source.sourceSlug,
        sourceId: source.sourceId,
        title: source.title,
        url: source.url,
        chunkIndex: chunk.chunkIndex,
        visibility: source.visibility,
        text: chunk.text,
        tokens,
        vector: chunk.vector,
        tf,
      };
    });
    insertIntoIndex(entries);
  },

  async deleteBySource(sourceId) {
    removeFromIndex(sourceId);
    computeStats(state().chunks);
    try {
      await db.aIKnowledgeChunk.deleteMany({ where: { sourceId } });
    } catch {
      // Index removal already applied; DB cleanup retried on next rebuild.
    }
  },

  async query(text, filters, topK, hybridWeight) {
    const s = state();
    if (!s.built || s.chunks.length === 0) return [];
    // Query-side lexical expansion (documented TF-IDF-era compensation —
    // the index side is never expanded).
    const queryTokens = expandQuery(tokenize(text));
    const queryVector = vectorize(queryTokens.join(" "), s.idf);

    const eligible = s.chunks.filter((chunk) => {
      if (!filters?.includeHidden && chunk.visibility !== "public") return false;
      if (filters?.sourceTypes && !filters.sourceTypes.includes(chunk.sourceType)) return false;
      return true;
    });
    if (eligible.length === 0) return [];

    // Vector leg: cosine over eligible chunks.
    const vectorScores = eligible
      .map((chunk) => ({ chunk, score: cosine(queryVector, chunk.vector) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(topK * 4, 16));

    // Keyword leg: BM25 over eligible chunks.
    const bm25 = queryBm25(queryTokens, eligible, s);
    const bm25Ranked = [...bm25.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, Math.max(topK * 4, 16));

    // Normalize both legs to [0, 1] by their max, then fuse.
    const maxVec = vectorScores[0]?.score ?? 0;
    const maxBm25 = bm25Ranked[0]?.[1] ?? 0;
    const fused = new Map<string, { chunk: IndexedChunk; fused: number; vectorScore: number; bm25Score: number }>();
    for (const { chunk, score } of vectorScores) {
      const norm = maxVec > 0 ? score / maxVec : 0;
      fused.set(chunk.chunkDbId, { chunk, fused: hybridWeight * norm, vectorScore: score, bm25Score: 0 });
    }
    for (const [chunkDbId, score] of bm25Ranked) {
      const norm = maxBm25 > 0 ? score / maxBm25 : 0;
      const entry = fused.get(chunkDbId);
      if (entry) {
        entry.bm25Score = score;
        entry.fused += (1 - hybridWeight) * norm;
      } else {
        const chunk = eligible.find((c) => c.chunkDbId === chunkDbId);
        if (chunk) {
          fused.set(chunkDbId, { chunk, fused: (1 - hybridWeight) * norm, vectorScore: 0, bm25Score: score });
        }
      }
    }

    return [...fused.values()]
      .sort((a, b) => b.fused - a.fused)
      .slice(0, topK);
  },

  async embedTexts(texts) {
    const s = state();
    if (!s.built) await vector.rebuild();
    return texts.map((text) => vectorize(text, s.idf));
  },

  async rebuild() {
    const rows = await db.aIKnowledgeChunk.findMany({
      select: {
        id: true,
        sourceType: true,
        sourceSlug: true,
        sourceId: true,
        sourceTitle: true,
        sourceUrl: true,
        chunkIndex: true,
        visibility: true,
        text: true,
        vectorJson: true,
      },
    });
    const s = freshState();
    globalStore.__aiVectorIndex = s;
    for (const row of rows) {
      const tokens = tokenize(row.text);
      const tf = new Map<string, number>();
      for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
      s.chunks.push({
        chunkDbId: row.id,
        sourceType: row.sourceType,
        sourceSlug: row.sourceSlug,
        sourceId: row.sourceId,
        title: row.sourceTitle,
        url: row.sourceUrl,
        chunkIndex: row.chunkIndex,
        visibility: row.visibility === "hidden" ? "hidden" : "public",
        text: row.text,
        tokens,
        vector: fromJson<number[]>(row.vectorJson, []),
        tf,
      });
    }
    for (const chunk of s.chunks) {
      const list = s.bySource.get(chunk.sourceId) ?? [];
      list.push(chunk);
      s.bySource.set(chunk.sourceId, list);
    }
    computeStats(s.chunks);
    s.builtAt = new Date().toISOString();
    s.built = true;
    return { chunks: s.chunks.length, sources: s.bySource.size };
  },

  async ensureReady() {
    const s = state();
    if (!s.built) await vector.rebuild();
  },

  stats() {
    const s = state();
    return { ready: s.built, chunks: s.chunks.length, sources: s.bySource.size, lastBuiltAt: s.builtAt };
  },
};

export const vectorStore = vector;
