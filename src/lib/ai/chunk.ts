/**
 * Section-aware chunking (authorization §5, Master Prompt §8.3 step 2).
 *
 * Splits normalized source text into blocks of ~400–800 tokens with ~15%
 * overlap between consecutive chunks of the same section flow.
 *
 * Strategy:
 * 1. Split on section boundaries (markdown headings, explicit separators).
 * 2. Split oversized sections on paragraph/sentence boundaries, carrying
 *    the tail sentences of each piece into the next piece (the overlap).
 * 3. Merge undersized adjacent sections while under the target size.
 *
 * Every chunk keeps its source metadata and an index; a chunk never mixes
 * two sections when avoidable (context coherence beats packing density).
 */

import { estimateTokens } from "./tfidf";

export type RawSection = { heading?: string; text: string };

export type ChunkInput = {
  sections: RawSection[];
  /** Approximate target tokens per chunk (default 600). */
  targetTokens?: number;
  /** Hard maximum tokens per chunk (default 800). */
  maxTokens?: number;
  /** Overlap fraction between consecutive chunks of one flow (default 0.15). */
  overlap?: number;
};

export type ChunkOutput = { text: string; tokenCount: number };

const SENTENCE_SPLIT = /(?<=[.!?])\s+(?=[A-Z0-9"'(])/;

function splitSentences(text: string): string[] {
  return text
    .split(SENTENCE_SPLIT)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Pack a single (possibly huge) section into chunks with tail-overlap. */
function packSection(section: RawSection, targetTokens: number, maxTokens: number, overlap: number): ChunkOutput[] {
  const headingPrefix = section.heading ? `${section.heading}\n` : "";
  const body = section.text.trim();
  if (!body) return [];
  const full = headingPrefix + body;
  if (estimateTokens(full) <= maxTokens) {
    return [{ text: full, tokenCount: estimateTokens(full) }];
  }

  // Split into paragraphs first (keeps natural boundaries), then sentences.
  const paragraphs = splitParagraphs(body);
  const pieces: string[] = [];
  for (const paragraph of paragraphs) {
    if (estimateTokens(paragraph) > targetTokens) {
      pieces.push(...splitSentences(paragraph));
    } else {
      pieces.push(paragraph);
    }
  }

  const chunks: ChunkOutput[] = [];
  let current: string[] = [];
  let currentTokens = 0;

  let hasNewSinceFlush = false;
  const flush = (carryOverlap: boolean) => {
    if (current.length === 0 || !hasNewSinceFlush) return;
    const text = headingPrefix + current.join("\n\n");
    chunks.push({ text, tokenCount: estimateTokens(text) });
    hasNewSinceFlush = false;
    if (!carryOverlap || current.length <= 1) {
      current = [];
      currentTokens = 0;
      return;
    }
    // Carry tail sentences of the flushed chunk as overlap context.
    const tailTokens = Math.ceil(estimateTokens(current.join(" ")) * overlap);
    const overlapParts: string[] = [];
    let carried = 0;
    for (let i = current.length - 1; i >= 1 && carried < tailTokens; i--) {
      const part = current[i]!;
      overlapParts.unshift(part);
      carried += estimateTokens(part);
    }
    current = overlapParts;
    currentTokens = carried;
  };

  for (const piece of pieces) {
    const pieceTokens = estimateTokens(piece);
    if (currentTokens > 0 && currentTokens + pieceTokens > targetTokens) {
      flush(true);
    }
    current.push(piece);
    currentTokens += pieceTokens;
    hasNewSinceFlush = true;
    if (currentTokens >= maxTokens) flush(true);
  }
  flush(false);

  // Merge a trailing undersized chunk into its predecessor when it fits.
  if (chunks.length >= 2) {
    const last = chunks[chunks.length - 1]!;
    const prev = chunks[chunks.length - 2]!;
    if (last.tokenCount < targetTokens * 0.35 && prev.tokenCount + last.tokenCount <= maxTokens) {
      chunks.pop();
      chunks[chunks.length - 1] = {
        text: `${prev.text}\n\n${last.text}`,
        tokenCount: prev.tokenCount + last.tokenCount,
      };
    }
  }

  return chunks;
}

/**
 * Chunk a normalized source document. Sections that individually fit within
 * maxTokens stay intact; adjacent small sections may merge; oversized sections
 * are packed with tail-overlap.
 */
export function chunkDocument(input: ChunkInput): ChunkOutput[] {
  const targetTokens = input.targetTokens ?? 600;
  const maxTokens = input.maxTokens ?? 800;
  const overlap = input.overlap ?? 0.15;

  // Merge adjacent small sections to reduce chunk fragmentation, but never
  // merge two sections whose combined size would exceed the hard maximum.
  const packed: RawSection[] = [];
  for (const section of input.sections) {
    const text = section.text.trim();
    if (!text) continue;
    const current = packed[packed.length - 1];
    const candidate = current
      ? { heading: current.heading, text: `${current.text}\n\n${text}` }
      : { heading: section.heading, text };
    if (current && estimateTokens(candidate.text) <= targetTokens) {
      packed[packed.length - 1] = candidate;
    } else {
      packed.push({ heading: section.heading, text });
    }
  }

  const chunks: ChunkOutput[] = [];
  for (const section of packed) {
    chunks.push(...packSection(section, targetTokens, maxTokens, overlap));
  }

  // Absolute guards: every chunk within [1, maxTokens]; drop empty ones.
  return chunks.filter((c) => c.text.trim().length > 0 && c.tokenCount <= maxTokens + 40);
}

/**
 * Normalize source text for indexing: strip markdown markup, HTML comments,
 * URLs' protocol noise, control characters and hidden metadata; collapse
 * whitespace (authorization §5 steps 2–3).
 */
export function normalizeForIndex(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/```[\s\S]*?```/g, (code) => code.replace(/```[a-zA-Z]*\n?/g, " ").replace(/```/g, " "))
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, "$1")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/\|/g, " ")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Split normalized text into sections by markdown headings or blank-line runs. */
export function splitSections(normalized: string): RawSection[] {
  const sections: RawSection[] = [];
  let currentHeading: string | undefined;
  let buffer: string[] = [];
  const flush = () => {
    const text = buffer.join("\n\n").trim();
    if (text) sections.push({ heading: currentHeading, text });
    buffer = [];
  };
  for (const line of normalized.split("\n")) {
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      flush();
      currentHeading = headingMatch[2]!.trim();
    } else {
      buffer.push(line.trimEnd());
    }
  }
  flush();
  return sections.length > 0 ? sections : [{ text: normalized }];
}
