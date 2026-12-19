/**
 * Phase 5 unit tests — chunking, normalization, TF-IDF embedding and hybrid
 * retrieval (authorization §13 automated validation). Pure functions: no DB,
 * no provider, fully deterministic.
 */
import { describe, expect, test } from "bun:test";
import { chunkDocument, normalizeForIndex, splitSections } from "@/lib/ai/chunk";
import { buildIdf, cosine, estimateTokens, expandQuery, tokenize, vectorize } from "@/lib/ai/tfidf";
import { redactPii } from "@/lib/ai/redact";

describe("normalizeForIndex", () => {
  test("strips markdown markup, links, images and code fences", () => {
    const markdown = [
      "# Heading",
      "",
      "A [link](https://example.com) and an ![image](/img.png).",
      "",
      "```python",
      "print('hello')",
      "```",
      "",
      "- bullet one",
      "1. numbered",
      "> quoted",
      "**bold** and _italic_",
    ].join("\n");
    const normalized = normalizeForIndex(markdown);
    expect(normalized).not.toContain("#");
    expect(normalized).not.toContain("](http");
    expect(normalized).not.toContain("![");
    expect(normalized).not.toContain("```");
    expect(normalized).not.toContain("- bullet");
    expect(normalized).toContain("print('hello')");
    expect(normalized).toContain("bold and italic");
    expect(normalized).toContain("link and an image.");
  });

  test("removes HTML comments (hidden metadata) and control characters", () => {
    const normalized = normalizeForIndex("Visible text\n<!-- internal note: do not index -->\n\u0007hidden bell");
    expect(normalized).toContain("Visible text");
    expect(normalized).not.toContain("internal note");
    expect(normalized).not.toContain("\u0007");
  });

  test("collapses whitespace runs", () => {
    expect(normalizeForIndex("a\n\n\n\nb\t\tc   d")).toBe("a\n\nb c d");
  });
});

describe("chunkDocument", () => {
  test("keeps a small document as a single chunk with heading", () => {
    const chunks = chunkDocument({
      sections: [{ heading: "Overview", text: "Short body text." }],
    });
    expect(chunks.length).toBe(1);
    expect(chunks[0]!.text.startsWith("Overview\n")).toBe(true);
    expect(chunks[0]!.tokenCount).toBeGreaterThan(0);
  });

  test("splits oversized sections and carries ~15% overlap", () => {
    const sentence =
      "The retrieval pipeline combines semantic search with BM25 keyword scoring for reliable answers. ";
    const huge = Array(80).fill(sentence).join(""); // ≈ 80 × 20 tokens ≈ 1600 tokens
    const chunks = chunkDocument({ sections: [{ heading: "Huge", text: huge }], targetTokens: 400, maxTokens: 500 });
    expect(chunks.length).toBeGreaterThanOrEqual(3);
    // Size guards: every chunk within the hard max.
    for (const chunk of chunks) {
      expect(chunk.tokenCount).toBeLessThanOrEqual(540); // maxTokens + slack
    }
    // Overlap: chunk 2 begins with content carried from chunk 1's tail.
    const tailOfFirst = chunks[0]!.text.slice(-120);
    expect(chunks[1]!.text.includes(tailOfFirst.split("\n\n")[1]!.slice(0, 60))).toBe(true);
  });

  test("merges adjacent small sections and never mixes beyond maxTokens", () => {
    const chunks = chunkDocument({
      sections: [
        { heading: "A", text: "Alpha content." },
        { heading: "B", text: "Beta content." },
        { heading: "C", text: "Gamma content." },
      ],
    });
    // Small sections merge — fewer chunks than sections.
    expect(chunks.length).toBeLessThan(3);
    expect(chunks[0]!.text).toContain("Alpha");
    expect(chunks[0]!.text).toContain("Beta");
  });

  test("drops empty sections and produces consecutive indices-friendly output", () => {
    const chunks = chunkDocument({
      sections: [
        { heading: "Empty", text: "" },
        { heading: "Real", text: "Actual content worth indexing." },
      ],
    });
    expect(chunks.length).toBe(1);
    expect(chunks[0]!.text).toContain("Actual content");
  });
});

describe("splitSections", () => {
  test("splits on markdown headings and keeps heading text", () => {
    const sections = splitSections("# First\n\nBody one.\n\n## Second\n\nBody two.");
    expect(sections.length).toBe(2);
    expect(sections[0]!.heading).toBe("First");
    expect(sections[1]!.heading).toBe("Second");
    expect(sections[0]!.text).toContain("Body one");
  });
});

describe("tfidf embedding", () => {
  test("tokenize removes stopwords and short tokens", () => {
    expect(tokenize("The RAG is a pipeline of 42 systems")).toEqual(["rag", "pipeline", "42", "systems"]);
  });

  test("vectors are deterministic, L2-normalized and cosine-separable", () => {
    const corpus = [
      "RAG retrieval augmented generation pipeline with embeddings and ChromaDB.",
      "Vrundora is a jewellery e-commerce platform built with Next.js and Prisma.",
      "Mazagon Dock enterprise document question answering system offline.",
      "Python FastAPI backend development with Docker deployment.",
    ];
    const stats = buildIdf(corpus.map((doc) => tokenize(doc)));
    const v1 = vectorize(corpus[0]!, stats);
    const v2 = vectorize(corpus[0]!, stats);
    expect(v1).toEqual(v2); // deterministic
    const norm = Math.sqrt(v1.reduce((sum, value) => sum + value * value, 0));
    expect(Math.abs(norm - 1)).toBeLessThan(1e-6); // L2-normalized

    const same = vectorize("RAG embeddings ChromaDB retrieval", stats);
    const other = vectorize("jewellery e-commerce Next.js Prisma", stats);
    expect(cosine(v1, same)).toBeGreaterThan(cosine(v1, other)); // separable
  });

  test("estimateTokens approximates prose length", () => {
    expect(estimateTokens("one two three four")).toBeGreaterThan(4);
    expect(estimateTokens("")).toBe(0);
  });

  test("expandQuery adds portfolio-domain synonyms on the query side only", () => {
    const expanded = expandQuery(["work"]);
    expect(expanded).toContain("experience");
    expect(expanded).toContain("employment");
    // Index-side tokens are never rewritten:
    expect(expandQuery(["chromadb"])).toEqual(["chromadb"]);
  });
});

describe("PII redaction", () => {
  test("redacts email addresses and long phone numbers", () => {
    const redacted = redactPii("Reach me at john.doe@example.com or call +91 98765 43210 thanks");
    expect(redacted).not.toContain("john.doe@example.com");
    expect(redacted).not.toContain("98765");
    expect(redacted).toContain("[email removed]");
    expect(redacted).toContain("[phone removed]");
  });

  test("leaves normal sentences untouched", () => {
    const text = "What is his CGPA at MAKAUT?";
    expect(redactPii(text)).toBe(text);
  });
});
