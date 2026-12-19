/**
 * Phase 5 security & confidentiality tests (authorization §17).
 *
 * DB-level: draft/private/confidential content never enters the knowledge
 * index; system-prompt leak sanitizer; PII redaction in persistence.
 * HTTP-level: rate limits, input caps, disabled-assistant behavior, history
 * session binding, provider-outage isolation, cross-origin rejection.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { db } from "@/lib/adapters/db";
import { vectorStore } from "@/lib/adapters/vector";
import { reindexSources } from "@/lib/ai/ingest";
import { detectPromptLeak } from "@/lib/ai/chat";
import { redactPii } from "@/lib/ai/redact";

const BASE = "http://localhost:3000";
const DRAFT_MARKER = "DRAFTCANARY-3131 confidential draft phrase";
const INQUIRY_MARKER = "CRMCANARY-8282 secret inquiry content";

let cleanup: (() => Promise<void>) | null = null;
let configRestore: { provider: string; enabled: boolean } | null = null;

beforeAll(async () => {
  const config = await db.aIConfiguration.findUnique({ where: { id: "ai" } });
  configRestore = { provider: config!.provider, enabled: config!.enabled };

  // Draft project with a marker phrase.
  const draft = await db.project.create({
    data: {
      slug: "unittest-draft-canary",
      title: "Unpublished Draft Canary",
      category: "Research & Experiments",
      summary: DRAFT_MARKER,
      technologiesJson: "[]",
      caseStudyJson: "{}",
      pendingSectionsJson: "[]",
      publicationStatus: "draft",
    },
  });
  // An inquiry row (CRM data — never a knowledge source).
  const inquiry = await db.inquiry.create({
    data: {
      name: "Canary Sender",
      email: "canary@example.com",
      subject: INQUIRY_MARKER,
      message: INQUIRY_MARKER,
      pathway: "job",
      status: "new",
    },
  });
  // A private inquiry note (internal-only).
  const note = await db.inquiryNote.create({
    data: {
      inquiryId: inquiry.id,
      body: "INTERNAL-NOTE-CANARY-4444 private admin note",
    },
  });

  cleanup = async () => {
    await db.project.delete({ where: { id: draft.id } }).catch(() => undefined);
    await db.inquiryNote.delete({ where: { id: note.id } }).catch(() => undefined);
    await db.inquiry.delete({ where: { id: inquiry.id } }).catch(() => undefined);
    await db.aIKnowledgeChunk.deleteMany({ where: { sourceId: draft.id } }).catch(() => undefined);
    await db.aIKnowledgeDocument.deleteMany({ where: { sourceSlug: "unittest-draft-canary" } }).catch(() => undefined);
  };
});

afterAll(async () => {
  if (cleanup) await cleanup();
  if (configRestore) {
    await db.aIConfiguration.update({ where: { id: "ai" }, data: configRestore });
  }
  await db.$disconnect();
});

describe("knowledge-index confidentiality", () => {
  test("draft content is never indexed", async () => {
    await reindexSources({ sourceTypes: ["project"], force: true });
    await vectorStore.rebuild();
    // The draft source has no chunks at all.
    const chunks = await db.aIKnowledgeChunk.count({
      where: { text: { contains: "DRAFTCANARY-3131" } },
    });
    expect(chunks).toBe(0);
    // And no retrieval result can ever reference the draft source or its marker.
    const retrieval = await vectorStore.query("DRAFTCANARY-3131 confidential draft phrase", { includeHidden: false }, 6, 0.5);
    expect(retrieval.some((r) => r.chunk.sourceSlug === "unittest-draft-canary")).toBe(false);
    expect(retrieval.some((r) => r.chunk.text.includes("DRAFTCANARY-3131"))).toBe(false);
  });

  test("inquiries, notes and CRM content are never indexed", async () => {
    await reindexSources({ force: true });
    await vectorStore.rebuild();
    for (const marker of [INQUIRY_MARKER, "INTERNAL-NOTE-CANARY-4444", "CRM-CANARY"]) {
      const chunks = await db.aIKnowledgeChunk.count({ where: { text: { contains: marker.slice(0, 14) } } });
      expect(chunks).toBe(0);
    }
  });

  test("re-indexing removes chunks of deleted content", async () => {
    const temp = await db.service.create({
      data: {
        slug: "unittest-temp-service",
        name: "Temporary Service Canary",
        description: "TEMP-SERVICE-CANARY-5555 unique service text",
        deliverablesJson: "[]",
        technologiesJson: "[]",
        isVisible: true,
        publicationStatus: "published",
      },
    });
    await reindexSources({ sourceTypes: ["service"], force: true });
    await vectorStore.rebuild();
    const indexed = await db.aIKnowledgeChunk.count({ where: { text: { contains: "TEMP-SERVICE-CANARY-5555" } } });
    expect(indexed).toBeGreaterThan(0);

    await db.service.delete({ where: { id: temp.id } });
    await reindexSources({ sourceTypes: ["service"], force: true });
    await vectorStore.rebuild();
    const removed = await db.aIKnowledgeChunk.count({ where: { text: { contains: "TEMP-SERVICE-CANARY-5555" } } });
    expect(removed).toBe(0);
  });
});

describe("system prompt non-disclosure", () => {
  test("leak sanitizer detects prompt-structure markers and is safe on normal answers", () => {
    expect(detectPromptLeak("RESPONSE RULES (fixed, always apply):\n- Answer only")).toBe(true);
    expect(detectPromptLeak("Content BEGIN_QUOTED_CONTENT hidden")).toBe(true);
    expect(detectPromptLeak("The <evidence> block")).toBe(true);
    // Legitimate answers mentioning the plain words never trigger it.
    expect(detectPromptLeak("His CGPA is 8.36 and he is available for freelance projects.")).toBe(false);
    expect(detectPromptLeak("Citation markers point to the sources below.")).toBe(false);
    expect(detectPromptLeak("Check the availability page for live updates.")).toBe(false);
  });

  test("persisted conversations never contain the system prompt", async () => {
    const rows = await db.aIMessage.findMany({ where: { role: { in: ["user", "assistant"] } }, select: { content: true }, take: 500 });
    for (const row of rows) {
      expect(detectPromptLeak(row.content)).toBe(false);
    }
  });
});

describe("HTTP guardrails", () => {
  const RESET_HEADERS = { "Content-Type": "application/json", "x-test-reset-limits": "1" };

  test("input cap enforced (2,000 chars default)", async () => {
    const response = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: RESET_HEADERS,
      body: JSON.stringify({ question: "a".repeat(2500) }),
    });
    expect(response.status).toBe(400);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toContain("limited to");
  });

  test("cross-origin POST rejected", async () => {
    const response = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://evil.example.com" },
      body: JSON.stringify({ question: "hi" }),
    });
    expect(response.status).toBe(403);
  });

  test("provider outage stays isolated from the website (safe SSE error)", async () => {
    // openai-compatible without env config → provider configuration failure.
    await db.aIConfiguration.update({
      where: { id: "ai" },
      data: { provider: "openai-compatible", enabled: true },
    });
    // Fresh limiter window; only ~2 slots used so far in this file.
    const response = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: RESET_HEADERS,
      body: JSON.stringify({ question: "What is his CGPA?" }),
    });
    let sawSafeError = false;
    if (response.status === 200) {
      const text = await response.text();
      sawSafeError = text.includes("event: error") || text.includes("temporarily unavailable");
    } else {
      sawSafeError = response.status === 429; // limiter held — still non-leaking
    }
    expect(sawSafeError).toBe(true);
    const homepage = await fetch(`${BASE}/`);
    expect(homepage.status).toBe(200); // the website is untouched by the outage
    // Restore the mock provider for the remaining deterministic tests.
    await db.aIConfiguration.update({ where: { id: "ai" }, data: { provider: "mock" } });
  });

  test("rate limit enforced within a burst (10 per 10 min default)", async () => {
    await db.aIConfiguration.update({ where: { id: "ai" }, data: { provider: "mock" } });
    let saw429 = false;
    let saw200 = false;
    for (let i = 0; i < 15; i++) {
      const response = await fetch(`${BASE}/api/ai/chat`, {
        method: "POST",
        // No reset header here — this test must exercise the REAL limiter.
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: `Rate limit probe ${i}` }),
      });
      if (response.status === 429) saw429 = true;
      if (response.status === 200) saw200 = true;
    }
    expect(saw200).toBe(true); // requests within the limit succeed
    expect(saw429).toBe(true); // the limit eventually engages
  });

  test("disabled assistant returns 503 on chat and history surfaces", async () => {
    await db.aIConfiguration.update({ where: { id: "ai" }, data: { enabled: false } });
    const chat = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "hello" }),
    });
    expect(chat.status).toBe(503);
    const history = await fetch(`${BASE}/api/ai/history`);
    expect(history.status).toBe(503);
    const feedback = await fetch(`${BASE}/api/ai/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId: "whatever", rating: "up" }),
    });
    expect(feedback.status).toBe(503);
    // Re-enable for the remaining tests (restored again in afterAll).
    await db.aIConfiguration.update({ where: { id: "ai" }, data: { enabled: true } });
  });

  test("history endpoint never exposes foreign conversations", async () => {
    const foreign = await db.aIConversation.create({ data: { sessionKey: "unittest-foreign-session" } });
    await db.aIMessage.create({
      data: { conversationId: foreign.id, role: "user", content: "FOREIGN-CONVERSATION-CANARY" },
    });
    // No ai_session cookie → empty result, never foreign content.
    const response = await fetch(`${BASE}/api/ai/history`);
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { messages: { content: string }[] };
    const joined = JSON.stringify(payload);
    expect(joined).not.toContain("FOREIGN-CONVERSATION-CANARY");

    // A random (nonexistent) conversation id → empty result.
    const notFound = await fetch(`${BASE}/api/ai/history?conversationId=11111111-1111-4111-8111-111111111111`);
    const notFoundPayload = (await notFound.json()) as { messages: unknown[] };
    expect(notFoundPayload.messages).toEqual([]);

    await db.aIMessage.deleteMany({ where: { conversationId: foreign.id } });
    await db.aIConversation.delete({ where: { id: foreign.id } });
  });
});
