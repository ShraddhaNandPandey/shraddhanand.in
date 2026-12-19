/**
 * AD-08 `llm` adapter — Phase 5 activation.
 *
 * Three providers behind one interface:
 *   - `zai` (sandbox default): z-ai-web-dev-sdk, backend-only, no key.
 *     NATIVE TOKEN STREAMING verified at Phase 5 start by an actual runtime
 *     probe (scripts/phase5-streaming-probe.ts → ReadableStream of SSE
 *     frames, 16 token chunks, usage in the final event, model glm-4-plus).
 *     The probe result is recorded in the Phase 5 report; if a future SDK
 *     stops streaming, the adapter degrades per-request to non-streaming +
 *     segmented delivery without changing the interface.
 *   - `openai-compatible` (production): standard SSE token streaming per
 *     provider docs; base URL/model/key from environment (server-only).
 *   - `mock`: deterministic, obviously-labeled echo used for graceful
 *     fallback and tests — NEVER presented as a grounded answer.
 *
 * Embeddings: `embed` delegates to the vector store's corpus-consistent
 * TF-IDF vectorizer (AD-09). Local TF-IDF vectors are a lexical
 * approximation, NOT equivalent to neural embeddings — stated wherever
 * retrieval quality is discussed.
 *
 * Interface evolution note (recorded): `chatStream` now yields structured
 * `LlmStreamEvent`s (delta + usage) so real provider usage accounting
 * (probe-verified) reaches the persistence layer. The Phase 3/4 stub
 * interface never shipped a consumer, so this is a finalization, not a break.
 */

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ChatOptions = {
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
};

export type LlmProvider = "zai" | "mock" | "openai-compatible";

export type LlmStreamEvent =
  | { type: "delta"; text: string }
  | { type: "usage"; promptTokens?: number; completionTokens?: number; model?: string };

export type LlmAdapter = {
  /** Full completion (used by the segmented-delivery fallback and eval tooling). */
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<{ text: string; model?: string; usage?: { promptTokens?: number; completionTokens?: number } }>;
  /** Stream of deltas + final usage event. SSE transport streams in all cases. */
  chatStream(messages: ChatMessage[], options?: ChatOptions): AsyncIterable<LlmStreamEvent>;
  /** Corpus-consistent embedding (sandbox TF-IDF; production provider model). */
  embed(texts: string[]): Promise<number[][]>;
};

/* ---------------------------------- zai ---------------------------------- */

type ZaiModule = {
  default: {
    create(): Promise<{
      chat: { completions: { create: (body: Record<string, unknown>) => Promise<unknown> } };
    }>;
  };
};

async function zaiClient() {
  const mod = (await import("z-ai-web-dev-sdk")) as unknown as ZaiModule;
  return mod.default.create();
}

function extractSseJson(payload: string): unknown | null {
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

function readFrameChoices(frame: unknown): { delta?: string; message?: string } {
  const f = frame as { choices?: { delta?: { content?: string }; message?: { content?: string } }[] };
  return {
    delta: f?.choices?.[0]?.delta?.content,
    message: f?.choices?.[0]?.message?.content,
  };
}

function readFrameUsage(frame: unknown): { promptTokens?: number; completionTokens?: number; model?: string } | undefined {
  const f = frame as { usage?: { prompt_tokens?: number; completion_tokens?: number }; model?: string };
  if (!f?.usage) return undefined;
  return { promptTokens: f.usage.prompt_tokens, completionTokens: f.usage.completion_tokens, model: f.model };
}

async function* iterateReadableStream(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      yield decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

async function* zaiStream(
  messages: ChatMessage[],
  options?: ChatOptions
): AsyncGenerator<LlmStreamEvent> {
  const signal = options?.signal;
  const client = await zaiClient();
  const body = {
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
    stream: true,
    thinking: { type: "disabled" },
    ...(options?.maxTokens ? { max_tokens: options.maxTokens } : {}),
    ...(typeof options?.temperature === "number" ? { temperature: options.temperature } : {}),
  };
  let returned: unknown;
  try {
    returned = await client.chat.completions.create(body);
  } catch (error) {
    throw new LlmProviderError(String((error as Error)?.message ?? error));
  }

  if (returned instanceof ReadableStream || (returned && typeof (returned as ReadableStream).getReader === "function")) {
    // Native token streaming (probe-verified capability).
    let buffer = "";
    let usageEmitted = false;
    for await (const raw of iterateReadableStream(returned as ReadableStream<Uint8Array>)) {
      if (signal?.aborted) return;
      buffer += raw;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        const frame = extractSseJson(data);
        if (!frame) continue;
        const { delta, message } = readFrameChoices(frame);
        const text = delta ?? message ?? "";
        if (text) yield { type: "delta", text };
        const usage = readFrameUsage(frame);
        if (usage) {
          yield { type: "usage", ...usage };
          usageEmitted = true;
        }
      }
    }
    if (!usageEmitted) yield { type: "usage" };
    return;
  }

  // Backend ignored stream:true — completed JSON: segmented delivery fallback.
  const payload = returned as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; model?: string };
  const text = payload?.choices?.[0]?.message?.content ?? "";
  const CHUNK = 48;
  for (let i = 0; i < text.length; i += CHUNK) {
    if (signal?.aborted) return;
    yield { type: "delta", text: text.slice(i, i + CHUNK) };
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
  yield {
    type: "usage",
    promptTokens: payload?.usage?.prompt_tokens,
    completionTokens: payload?.usage?.completion_tokens,
    model: payload?.model,
  };
}

class LlmProviderError extends Error {}

const zaiAdapter: LlmAdapter = {
  async chat(messages, options) {
    const client = await zaiClient();
    const response = (await client.chat.completions.create({
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      stream: false,
      thinking: { type: "disabled" },
      ...(options?.maxTokens ? { max_tokens: options.maxTokens } : {}),
      ...(typeof options?.temperature === "number" ? { temperature: options.temperature } : {}),
    })) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; model?: string };
    return {
      text: response?.choices?.[0]?.message?.content ?? "",
      model: response?.model,
      usage: response?.usage
        ? { promptTokens: response.usage.prompt_tokens, completionTokens: response.usage.completion_tokens }
        : undefined,
    };
  },
  chatStream: zaiStream,
  async embed(texts) {
    const { vectorStore } = await import("@/lib/adapters/vector");
    return vectorStore.embedTexts(texts);
  },
};

/* ------------------------------- openai-compatible ------------------------------- */

const OPENAI_TIMEOUT_MS = 60000;

async function openaiBody(messages: ChatMessage[], options?: ChatOptions, stream = false) {
  const baseUrl = (process.env.AI_BASE_URL || "").replace(/\/+$/, "");
  const apiKey = process.env.AI_API_KEY || "";
  const model = process.env.AI_MODEL || "";
  if (!baseUrl || !apiKey || !model) {
    throw new LlmProviderError("openai-compatible provider is not fully configured (AI_BASE_URL, AI_API_KEY, AI_MODEL).");
  }
  return { baseUrl, apiKey, model, body: { model, messages, stream, ...(options?.maxTokens ? { max_tokens: options.maxTokens } : {}), ...(typeof options?.temperature === "number" ? { temperature: options.temperature } : {}) } };
}

async function* openaiStream(messages: ChatMessage[], options?: ChatOptions): AsyncGenerator<LlmStreamEvent> {
  const { baseUrl, apiKey, body } = await openaiBody(messages, options, true);
  const timeoutSig = AbortSignal.timeout(OPENAI_TIMEOUT_MS);
  const combinedSignal = options?.signal ? AbortSignal.any([timeoutSig, options.signal]) : timeoutSig;
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
    signal: combinedSignal,
  });
  if (!response.ok || !response.body) throw new LlmProviderError(`Provider request failed with status ${response.status}.`);
  let buffer = "";
  let usageEmitted = false;
  for await (const raw of iterateReadableStream(response.body)) {
    if (options?.signal?.aborted) return;
    buffer += raw;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      const frame = extractSseJson(data);
      if (!frame) continue;
      const { delta } = readFrameChoices(frame);
      if (delta) yield { type: "delta", text: delta };
      const usage = readFrameUsage(frame);
      if (usage) {
        yield { type: "usage", ...usage };
        usageEmitted = true;
      }
    }
  }
  if (!usageEmitted) yield { type: "usage" };
}

const openaiCompatibleAdapter: LlmAdapter = {
  async chat(messages, options) {
    const { baseUrl, apiKey, body } = await openaiBody(messages, options, false);
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
    });
    if (!response.ok) throw new LlmProviderError(`Provider request failed with status ${response.status}.`);
    const payload = (await response.json()) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; model?: string };
    return {
      text: payload?.choices?.[0]?.message?.content ?? "",
      model: payload?.model,
      usage: payload?.usage
        ? { promptTokens: payload.usage.prompt_tokens, completionTokens: payload.usage.completion_tokens }
        : undefined,
    };
  },
  chatStream: openaiStream,
  async embed(texts) {
    const { vectorStore } = await import("@/lib/adapters/vector");
    return vectorStore.embedTexts(texts);
  },
};

/* ---------------------------------- mock ---------------------------------- */

function mockAnswer(messages: ChatMessage[]): string {
  const last = [...messages].reverse().find((m) => m.role === "user");
  return last
    ? "[mock provider] This is a deterministic test response, not a grounded answer. Echo of your question: " +
        last.content.slice(0, 200)
    : "[mock provider] No user message provided.";
}

async function* mockStream(messages: ChatMessage[], options?: ChatOptions, chunkSize = 24): AsyncGenerator<LlmStreamEvent> {
  const answer = mockAnswer(messages);
  for (let i = 0; i < answer.length; i += chunkSize) {
    if (options?.signal?.aborted) return;
    yield { type: "delta", text: answer.slice(i, i + chunkSize) };
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  // Deterministic usage estimate (~4 chars/token) for accounting tests.
  yield { type: "usage", promptTokens: Math.ceil(mockPromptLength(messages) / 4), completionTokens: Math.ceil(answer.length / 4), model: "mock" };
}

function mockPromptLength(messages: ChatMessage[]): number {
  return messages.reduce((sum, m) => sum + m.content.length, 0);
}

const mockAdapter: LlmAdapter = {
  async chat(messages) {
    return { text: mockAnswer(messages), model: "mock" };
  },
  chatStream: mockStream,
  async embed(texts) {
    const { vectorStore } = await import("@/lib/adapters/vector");
    return vectorStore.embedTexts(texts);
  },
};

/* ------------------------------- resolution ------------------------------- */

export function currentProvider(): LlmProvider {
  const raw = (process.env.AI_PROVIDER || "").toLowerCase();
  return raw === "zai" || raw === "openai-compatible" ? (raw as LlmProvider) : "mock";
}

/** envProviderOverride: DB AIConfiguration.provider wins; env is a fallback. */
export function resolveLlm(provider: string | null | undefined): { adapter: LlmAdapter; provider: LlmProvider } {
  const normalized = (provider ?? "").toLowerCase();
  if (normalized === "zai") return { adapter: zaiAdapter, provider: "zai" };
  if (normalized === "openai-compatible") return { adapter: openaiCompatibleAdapter, provider: "openai-compatible" };
  if (normalized === "mock") return { adapter: mockAdapter, provider: "mock" };
  return { adapter: mockAdapter, provider: "mock" };
}

export function llm(provider?: string): LlmAdapter {
  return resolveLlm(provider ?? currentProvider()).adapter;
}

export const llmAdapter = { currentProvider, resolve: resolveLlm, llm };
export { LlmProviderError };
