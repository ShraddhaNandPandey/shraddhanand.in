/**
 * Local TF-IDF / hash-based embedding (AD-08 sandbox strategy, AD-09).
 *
 * HONEST CAPABILITY STATEMENT (authorization §6): these vectors are a
 * deterministic lexical-statistics approximation. They do NOT provide the
 * semantic quality of a modern neural embedding model — they match on
 * term statistics (weighted by corpus IDF), so paraphrases that share
 * vocabulary score well and paraphrases with disjoint vocabulary do not.
 * Retrieval quality is quantified by `bun run ai:eval`; production swaps
 * to a provider embedding model + pgvector behind the same interface.
 *
 * Design:
 * - Tokenize: lowercase, alphanumeric, stopword-filtered, length ≥ 2.
 * - IDF comes from the indexed corpus statistics (computed by the vector
 *   store at index build). Unknown terms get a floor IDF so unseen query
 *   vocabulary still contributes.
 * - Vector: hash-trick bag of tokens × IDF, L2-normalized, 512 dims.
 *   The hash trick bounds memory and keeps vectors deterministic without
 *   a per-corpus vocabulary table.
 */

export const EMBEDDING_DIMS = 512;

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from", "has",
  "have", "he", "his", "her", "how", "i", "in", "is", "it", "its", "my", "of",
  "on", "or", "our", "s", "she", "so", "t", "that", "the", "their", "them",
  "then", "there", "these", "they", "this", "to", "was", "we", "were", "what",
  "when", "where", "which", "who", "whom", "why", "will", "with", "you", "your",
  "do", "does", "did", "can", "could", "should", "would", "about", "into",
  "also", "been", "being", "am", "me", "him", "than", "too", "very",
]);

/** FNV-1a 32-bit hash — stable across processes (deterministic embeddings). */
export function fnv1a(token: string): number {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && t.length <= 40 && !STOPWORDS.has(t));
}

export type IdfStats = {
  /** term → inverse document frequency (smoothed) */
  idf: Map<string, number>;
  /** number of documents (chunks) in the corpus */
  docCount: number;
};

/** Build smoothed IDF statistics from a tokenized document corpus. */
export function buildIdf(tokenizedDocs: string[][]): IdfStats {
  const df = new Map<string, number>();
  for (const tokens of tokenizedDocs) {
    for (const term of new Set(tokens)) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }
  const n = Math.max(1, tokenizedDocs.length);
  const idf = new Map<string, number>();
  for (const [term, count] of df) {
    idf.set(term, Math.log((n + 1) / (count + 0.5)) + 1);
  }
  return { idf, docCount: tokenizedDocs.length };
}

const DEFAULT_IDF_FLOOR = 1.5;

/** Vectorize one text with the given corpus IDF statistics (L2-normalized). */
export function vectorize(text: string, stats: IdfStats, dims = EMBEDDING_DIMS): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = tokenize(text);
  if (tokens.length === 0) return vec;
  const tf = new Map<string, number>();
  for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
  for (const [term, count] of tf) {
    const weight = count * (stats.idf.get(term) ?? DEFAULT_IDF_FLOOR);
    vec[fnv1a(term) % dims]! += weight;
  }
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  if (norm === 0) return vec;
  return vec.map((v) => v / norm);
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) dot += a[i]! * b[i]!;
  // Both vectors are L2-normalized at construction; a plain dot product is
  // the cosine similarity. Guard against non-normalized inputs anyway.
  const na = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
  const nb = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
  if (na === 0 || nb === 0) return 0;
  return dot / (na * nb);
}

/** Rough token estimate for chunk sizing (prose ≈ 1.3 tokens per word). */
export function estimateTokens(text: string): number {
  return Math.ceil(text.trim().split(/\s+/).filter(Boolean).length * 1.3);
}

/**
 * Domain lexical query expansion (QUERY side only, never index side) —
 * standard practice for pure-lexical retrieval engines. Visitors phrase
 * portfolio questions in everyday words ("where does he work", "what has he
 * published") that may not literally appear in the source text. Each stem
 * expands with a small, curated set of equivalent portfolio-domain terms.
 * This is a documented TF-IDF-era compensation for missing neural semantic
 * matching — NOT a claim of semantic understanding.
 */
const QUERY_EXPANSIONS: Record<string, string[]> = {
  work: ["experience", "role", "current", "employment"],
  works: ["experience", "role", "current", "employment"],
  working: ["experience", "role", "current", "employment"],
  job: ["experience", "employment", "current", "role"],
  jobs: ["experience", "employment", "current", "role"],
  employer: ["experience", "current", "role"],
  company: ["experience", "current", "role"],
  hire: ["freelance", "services", "contact", "availability"],
  hiring: ["freelance", "services", "contact", "availability"],
  freelance: ["services", "availability", "contact"],
  contact: ["email", "availability"],
  email: ["contact", "availability"],
  reach: ["contact", "email"],
  technology: ["skills", "technologies", "stack"],
  technologies: ["skills", "technology", "stack", "tools"],
  tech: ["skills", "technologies", "stack"],
  stack: ["skills", "technologies", "technology"],
  tool: ["skills", "tools"],
  tools: ["skills", "tool"],
  study: ["education", "college", "university"],
  studied: ["education", "college", "university"],
  studies: ["education", "college", "university"],
  college: ["education", "university"],
  university: ["education", "college"],
  school: ["education"],
  degree: ["education", "btech", "diploma"],
  qualification: ["education", "degree"],
  paper: ["research", "published"],
  papers: ["research", "published"],
  publish: ["research", "published", "blog"],
  published: ["research", "publication", "blog"],
  publication: ["research", "published"],
  build: ["project", "projects", "developed"],
  built: ["project", "projects", "developed"],
  project: ["projects"],
  projects: ["project"],
  explore: ["research", "areas"],
  explored: ["research", "areas"],
  research: ["research"],
  strong: ["skills", "expertise"],
  strongest: ["skills", "expertise"],
  skills: ["expertise", "technologies"],
  expertise: ["skills", "experience"],
  available: ["availability", "freelance", "employment"],
  availability: ["available", "freelance", "employment"],
  opportunities: ["employment", "available", "seeking"],
  opportunity: ["employment", "available", "seeking"],
  open: ["seeking", "available"],
  seeking: ["open", "available", "employment"],
  background: ["profile", "experience", "education"],
  about: ["profile", "background"],
  who: ["profile"],
  cgpa: ["score", "education"],
  score: ["cgpa", "percentage", "education"],
  percentage: ["score", "education"],
  rag: ["retrieval", "augmented", "generation"],
  chatbot: ["assistant", "chat"],
  resume: ["cv"],
  cv: ["resume"],
  ocr: ["document", "scanned"],
  embedding: ["embeddings", "vector"],
  embeddings: ["embedding", "vector"],
};

export function expandQuery(tokens: string[]): string[] {
  const expanded = new Set(tokens);
  for (const token of tokens) {
    if (!Object.hasOwn(QUERY_EXPANSIONS, token)) continue;
    for (const extra of QUERY_EXPANSIONS[token] ?? []) {
      expanded.add(extra);
    }
  }
  return [...expanded];
}
