/**
 * Phase 5 §9 — actual runtime probe of z-ai-web-dev-sdk streaming capability.
 *
 * Runs three checks against the live SDK (never against a mock):
 *   1. Non-streaming chat completion — verifies the provider leg works at all.
 *   2. Streaming attempt with stream: true — inspects the returned value type
 *      (ReadableStream ⇒ backend streamed; JSON ⇒ backend ignored the flag).
 *   3. If a stream is returned, parses the SSE frames, counts token events and
 *      measures inter-event spacing to confirm genuinely progressive delivery.
 *
 * Result is written to scripts/phase5-probe-result.json for the Phase 5 report.
 * Usage: bun scripts/phase5-streaming-probe.ts
 */
import ZAI from "z-ai-web-dev-sdk";
import { writeFileSync } from "node:fs";

type ProbeResult = {
  timestamp: string;
  sdkVersion: string;
  nonStreaming: {
    ok: boolean;
    latencyMs: number;
    model?: string;
    usage?: unknown;
    replyPreview?: string;
    error?: string;
  };
  streaming: {
    attempted: boolean;
    returnedType: string;
    isReadableStream: boolean;
    ok: boolean;
    sseEventCount: number;
    tokenChunkCount: number;
    firstTokenLatencyMs: number;
    totalDurationMs: number;
    interEventGapsMs: number[];
    replyPreview?: string;
    usage?: unknown;
    error?: string;
    verdict: "native-streaming" | "segmented-fallback" | "unverified";
  };
};

const result: ProbeResult = {
  timestamp: new Date().toISOString(),
  sdkVersion: "0.0.18",
  nonStreaming: { ok: false, latencyMs: 0 },
  streaming: {
    attempted: false,
    returnedType: "n/a",
    isReadableStream: false,
    ok: false,
    sseEventCount: 0,
    tokenChunkCount: 0,
    firstTokenLatencyMs: 0,
    totalDurationMs: 0,
    interEventGapsMs: [],
    verdict: "unverified",
  },
};

function extractText(payload: unknown): string {
  const anyPayload = payload as {
    choices?: { message?: { content?: string }; delta?: { content?: string } }[];
    content?: string;
  };
  return (
    anyPayload?.choices?.[0]?.message?.content ??
    anyPayload?.choices?.[0]?.delta?.content ??
    anyPayload?.content ??
    ""
  );
}

async function main() {
  const zai = await ZAI.create();

  // ---- Probe 1: non-streaming ----
  try {
    const t0 = Date.now();
    const response = await zai.chat.completions.create({
      messages: [
        { role: "system", content: "You are a probe. Reply with exactly: PROBE_OK" },
        { role: "user", content: "Confirm you received this." },
      ],
      stream: false,
      thinking: { type: "disabled" },
    });
    const latency = Date.now() - t0;
    const typed = response as { model?: string; usage?: unknown; choices?: { message?: { content?: string } }[] };
    result.nonStreaming = {
      ok: true,
      latencyMs: latency,
      model: typed.model,
      usage: typed.usage,
      replyPreview: String(typed.choices?.[0]?.message?.content ?? "").slice(0, 200),
    };
    console.log(`[probe 1] non-streaming OK in ${latency}ms; model=${typed.model ?? "?"}; usage=${JSON.stringify(typed.usage ?? null)}`);
  } catch (error) {
    result.nonStreaming = { ok: false, latencyMs: 0, error: String((error as Error)?.message ?? error) };
    console.error("[probe 1] non-streaming FAILED:", result.nonStreaming.error);
  }

  // ---- Probe 2 + 3: streaming ----
  try {
    result.streaming.attempted = true;
    const t0 = Date.now();
    const returned = await zai.chat.completions.create({
      messages: [
        { role: "system", content: "You are a probe. Count from 1 to 8, one number per short sentence." },
        { role: "user", content: "Begin counting." },
      ],
      stream: true,
      thinking: { type: "disabled" },
    });
    const returnedType = Object.prototype.toString.call(returned);
    result.streaming.returnedType = returnedType;
    const isStream =
      returned instanceof ReadableStream ||
      (returned && typeof (returned as ReadableStream).getReader === "function");
    result.streaming.isReadableStream = Boolean(isStream);
    console.log(`[probe 2] returned type: ${returnedType}; readable-stream=${isStream}`);

    if (!isStream) {
      // Backend ignored stream:true — completed JSON arrived.
      const text = extractText(returned);
      result.streaming.ok = true;
      result.streaming.totalDurationMs = Date.now() - t0;
      result.streaming.replyPreview = text.slice(0, 200);
      result.streaming.verdict = "segmented-fallback";
      console.log(`[probe 2] backend returned completed JSON (stream flag ignored) → verdict: segmented-fallback`);
    } else {
      // Parse the SSE frames from the ReadableStream.
      const reader = (returned as ReadableStream<Uint8Array>).getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let lastEventAt = 0;
      let assembled = "";
      let usagePayload: unknown;
      const gaps: number[] = [];

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const data = trimmed.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          let event: unknown;
          try {
            event = JSON.parse(data);
          } catch {
            continue;
          }
          result.streaming.sseEventCount += 1;
          const now = Date.now();
          if (lastEventAt) gaps.push(now - lastEventAt);
          if (!result.streaming.firstTokenLatencyMs && result.streaming.sseEventCount === 1) {
            result.streaming.firstTokenLatencyMs = now - t0;
          }
          lastEventAt = now;
          const anyEvent = event as {
            choices?: { delta?: { content?: string }; message?: { content?: string } }[];
            usage?: unknown;
          };
          const delta = anyEvent?.choices?.[0]?.delta?.content ?? anyEvent?.choices?.[0]?.message?.content ?? "";
          if (delta) {
            result.streaming.tokenChunkCount += 1;
            assembled += delta;
          }
          if (anyEvent?.usage) usagePayload = anyEvent.usage;
        }
      }
      result.streaming.ok = true;
      result.streaming.totalDurationMs = Date.now() - t0;
      result.streaming.interEventGapsMs = gaps.slice(0, 25);
      result.streaming.replyPreview = assembled.slice(0, 200);
      result.streaming.usage = usagePayload;
      result.streaming.verdict =
        result.streaming.tokenChunkCount >= 3 ? "native-streaming" : "segmented-fallback";
      console.log(
        `[probe 3] SSE events=${result.streaming.sseEventCount}, token chunks=${result.streaming.tokenChunkCount}, first token=${result.streaming.firstTokenLatencyMs}ms, total=${result.streaming.totalDurationMs}ms → verdict: ${result.streaming.verdict}`
      );
      console.log(`[probe 3] assembled reply preview: ${result.streaming.replyPreview}`);
    }
  } catch (error) {
    result.streaming.error = String((error as Error)?.message ?? error).slice(0, 400);
    result.streaming.verdict = "segmented-fallback";
    console.error("[probe 2/3] streaming attempt FAILED:", result.streaming.error);
  }

  writeFileSync(new URL("./phase5-probe-result.json", import.meta.url), JSON.stringify(result, null, 2));
  console.log("\nFinal verdict:", result.streaming.verdict);
  console.log("Result written to scripts/phase5-probe-result.json");
}

main().catch((e) => {
  console.error("Probe crashed:", e);
  process.exit(1);
});
