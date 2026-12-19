/**
 * Phase 5 AI chat-flow test — SSE endpoint happy path over HTTP with the
 * deterministic mock provider (config flipped and restored). Verifies the
 * full event contract: meta → status → delta* → result → done, conversation
 * persistence and feedback round-trip.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { db } from "@/lib/adapters/db";

const BASE = "http://localhost:3000";

async function getConfig() {
  return db.aIConfiguration.findUnique({ where: { id: "ai" } });
}

let restore: { provider: string; enabled: boolean } | null = null;

afterAll(async () => {
  if (restore) {
    await db.aIConfiguration.update({ where: { id: "ai" }, data: restore });
  }
  await db.$disconnect();
});

describe("AI chat SSE flow", () => {
  test("full SSE event contract with a grounded turn (mock provider)", async () => {
    const config = await getConfig();
    expect(config).not.toBeNull();
    restore = { provider: config!.provider, enabled: config!.enabled };
    await db.aIConfiguration.update({
      where: { id: "ai" },
      data: { provider: "mock", enabled: true },
    });

    const response = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-reset-limits": "1" },
      body: JSON.stringify({ question: "What is his CGPA?" }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");

    const text = await response.text();
    const events = text.split("\n\n").filter(Boolean).map((frame) => {
      const event = frame.match(/^event: (.+)$/m)?.[1] ?? "";
      const data = frame.match(/^data: (.+)$/m)?.[1] ?? "{}";
      return { event, data: JSON.parse(data) };
    });
    const names = events.map((e) => e.event);
    expect(names[0]).toBe("meta");
    expect(names).toContain("status");
    expect(names).toContain("delta");
    expect(names).toContain("result");
    expect(names[names.length - 1]).toBe("done");

    const meta = events.find((e) => e.event === "meta")!.data as { conversationId: string };
    expect(meta.conversationId).toMatch(/[0-9a-f-]{36}/);
    const result = events.find((e) => e.event === "result")!.data as {
      kind: string;
      assistantMessageId: string;
      citations: unknown[];
    };
    // Mock provider echoes the question — the turn completes and persists.
    expect(result.kind).toBe("answer");
    expect(result.assistantMessageId).toBeTruthy();

    // The turn is persisted (user + assistant rows).
    const conversation = await db.aIConversation.findUnique({
      where: { id: meta.conversationId },
      include: { messages: true },
    });
    expect(conversation).not.toBeNull();
    expect(conversation!.messages.length).toBe(2);
    expect(conversation!.title).toContain("CGPA");

    // Feedback round-trip on the assistant message.
    const feedback = await fetch(`${BASE}/api/ai/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-reset-limits": "1" },
      body: JSON.stringify({ messageId: result.assistantMessageId, rating: "up" }),
    });
    expect(feedback.status).toBe(201);
    const row = await db.aIFeedback.findUnique({ where: { messageId: result.assistantMessageId } });
    expect(row?.rating).toBe("up");
    await db.aIFeedback.delete({ where: { messageId: result.assistantMessageId } }).catch(() => undefined);

    // Invalid rating rejected.
    const badFeedback = await fetch(`${BASE}/api/ai/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-reset-limits": "1" },
      body: JSON.stringify({ messageId: result.assistantMessageId, rating: "sideways" }),
    });
    expect(badFeedback.status).toBe(400);
  });

  test("foreign conversationId is rejected, not adopted", async () => {
    // A conversation owned by a different session key.
    const foreign = await db.aIConversation.create({ data: { sessionKey: "foreign-session-key-9" } });
    const config = await getConfig();
    await db.aIConfiguration.update({ where: { id: "ai" }, data: { provider: "mock", enabled: true } });

    const response = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-reset-limits": "1" },
      body: JSON.stringify({ question: "hello there", conversationId: foreign.id }),
    });
    const text = await response.text();
    const metaFrame = text.split("\n\n").find((f) => f.startsWith("event: meta"));
    const meta = JSON.parse(metaFrame!.match(/^data: (.+)$/m)![1]!) as { conversationId: string };
    expect(meta.conversationId).not.toBe(foreign.id); // new session-scoped conversation

    await db.aIConversation.delete({ where: { id: foreign.id } });
    void config;
  });

  test("insufficient evidence → honest uncertainty response", async () => {
    await db.aIConfiguration.update({ where: { id: "ai" }, data: { provider: "mock", enabled: true } });
    // Raise the threshold so nothing matches → deterministic refusal path.
    // Crash-proof: the original value is ALWAYS restored (a failed assertion
    // in an earlier run once left 0.99 persisted and poisoned later runs).
    const config = await getConfig();
    const originalThreshold = config!.retrievalThreshold;
    try {
      await db.aIConfiguration.update({ where: { id: "ai" }, data: { retrievalThreshold: 0.99 } });

      const response = await fetch(`${BASE}/api/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-test-reset-limits": "1" },
        body: JSON.stringify({ question: "What is his favourite movie?" }),
      });
      const text = await response.text();
      expect(text).toContain("don't have enough verified information");
      const resultFrame = text.split("\n\n").find((f) => f.startsWith("event: result"));
      const result = JSON.parse(resultFrame!.match(/^data: (.+)$/m)![1]!) as { kind: string };
      expect(result.kind).toBe("insufficient-evidence");
    } finally {
      await db.aIConfiguration.update({ where: { id: "ai" }, data: { retrievalThreshold: originalThreshold } });
    }
  });
});
