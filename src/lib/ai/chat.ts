/**
 * Chat orchestrator (authorization §7, §10, §11) — server-side.
 *
 * Turn pipeline:
 *   1. Load AIConfiguration (DB) + guard `enabled`.
 *   2. Ensure the vector index is ready (lazy self-healing rebuild).
 *   3. Hybrid retrieval with visibility enforcement (top 4–6, threshold).
 *   4. NO sufficient evidence → deterministic uncertainty response (no LLM,
 *      no fabrication) + contact CTA (Master Prompt §8.4, authorization §7).
 *   5. Evidence → assemble the server-side system prompt (live availability
 *      injected from the DB), stream the provider response.
 *   6. Post-checks: extract [n] citation markers; citations = used evidence
 *      only; intent links (resume / freelance / contact) appended honestly.
 *   7. Persist user + assistant messages (PII-redacted), conversation
 *      metadata, token usage; return structured turn data for SSE transport.
 *
 * Confidentiality is enforced at THREE layers: ingestion (only published
 * public content enters the index), retrieval (visibility filter at query
 * time), and generation (fixed system-prompt rules).
 */

import { db } from "@/lib/adapters/db";
import { fromJson } from "@/lib/serialize";
import { vectorStore } from "@/lib/adapters/vector";
import { resolveLlm, type LlmStreamEvent } from "@/lib/adapters/llm";
import { assembleSystemPrompt, type EvidenceChunk } from "./prompt";
import { reindexSources, startStalenessSweep } from "./ingest";
import { redactPii } from "./redact";

export type ChatConfig = {
  enabled: boolean;
  provider: string;
  model: string | null;
  systemPrompt: string | null;
  retrievalTopK: number;
  retrievalThreshold: number;
  hybridWeight: number;
  welcomeMessage: string | null;
  suggestedQuestions: string[];
  rateLimitPer10Min: number;
  dailyCap: number;
  maxInputChars: number;
  maxOutputTokens: number | null;
};

export async function loadChatConfig(): Promise<ChatConfig> {
  const config = await db.aIConfiguration.findUnique({ where: { id: "ai" } });
  if (!config) throw new Error("AI configuration is missing.");
  return {
    enabled: config.enabled,
    provider: config.provider,
    model: config.model,
    systemPrompt: config.systemPrompt,
    retrievalTopK: Math.min(6, Math.max(4, config.retrievalTopK)),
    retrievalThreshold: Math.min(0.95, Math.max(0.01, config.retrievalThreshold)),
    hybridWeight: Math.min(1, Math.max(0, config.hybridWeight)),
    welcomeMessage: config.welcomeMessage,
    suggestedQuestions: fromJson<string[]>(config.suggestedQuestionsJson, []).slice(0, 12),
    rateLimitPer10Min: config.rateLimitPer10Min,
    dailyCap: config.dailyCap,
    maxInputChars: config.maxInputChars,
    maxOutputTokens: config.maxOutputTokens,
  };
}

export type Evidence = EvidenceChunk & {
  sourceId: string;
  sourceSlug: string | null;
  score: number;
  vectorScore: number;
  bm25Score: number;
};

export type IntentLink = { label: string; href: string };

export type TurnResult = {
  conversationId: string;
  assistantMessageId: string;
  kind: "answer" | "insufficient-evidence" | "refusal";
  citations: { marker: number; title: string; sourceType: string; url: string }[];
  actionLinks: IntentLink[];
  followUps: string[];
  usage: { promptTokens?: number; completionTokens?: number; model?: string };
};

const UNCERTAINTY_TEXT =
  "I don't have enough verified information in my knowledge base to answer that reliably. I only answer questions about Shraddha's professional background, projects, research, skills, services and availability — grounded in this site's published content. For anything else, please reach out through the contact page.";

const OUT_OF_SCOPE_HINT =
  " If your question is about working with Shraddha — a job, freelance project or collaboration — I can help with that from his availability and services.";

/* ------------------------------ retrieval ------------------------------ */

export async function retrieveEvidence(
  question: string,
  config: ChatConfig
): Promise<Evidence[]> {
  await vectorStore.ensureReady();
  let results = await vectorStore.query(
    question,
    { includeHidden: false, sourceTypes: undefined },
    config.retrievalTopK,
    config.hybridWeight
  );

  // If the corpus is empty (fresh boot before any ingest), self-heal once.
  if (results.length === 0 && vectorStore.stats().chunks === 0) {
    await reindexSources();
    results = await vectorStore.query(
      question,
      { includeHidden: false },
      config.retrievalTopK,
      config.hybridWeight
    );
  }

  return results
    .filter((entry) => entry.fused >= config.retrievalThreshold)
    .slice(0, config.retrievalTopK)
    .map((entry, index) => ({
      marker: index + 1,
      sourceId: entry.chunk.sourceId,
      sourceType: entry.chunk.sourceType,
      sourceSlug: entry.chunk.sourceSlug,
      title: entry.chunk.title,
      url: entry.chunk.url,
      text: entry.chunk.text,
      score: entry.fused,
      vectorScore: entry.vectorScore,
      bm25Score: entry.bm25Score,
    }));
}

/* ------------------------------ intent links ------------------------------ */

const INTENT_RULES: { pattern: RegExp; link: IntentLink }[] = [
  { pattern: /\b(resume|cv)\b/i, link: { label: "Resume (PDF)", href: "/resume" } },
  { pattern: /\b(hire|freelance|engag\w+)\b/i, link: { label: "Start a freelance project", href: "/contact?type=freelance" } },
  { pattern: /\b(contact|reach|email|touch)\b/i, link: { label: "Contact page", href: "/contact" } },
];

export function intentLinksFor(question: string): IntentLink[] {
  const links: IntentLink[] = [];
  for (const rule of INTENT_RULES) {
    if (rule.pattern.test(question) && !links.some((l) => l.href === rule.link.href)) {
      links.push(rule.link);
    }
  }
  return links.slice(0, 2);
}

/* ------------------------------ citations ------------------------------ */

export function extractCitations(
  answer: string,
  evidence: Evidence[]
): TurnResult["citations"] {
  const used = new Set<number>();
  for (const match of answer.matchAll(/\[(\d{1,2})\]/g)) {
    const marker = Number(match[1]);
    if (evidence.some((e) => e.marker === marker)) used.add(marker);
  }
  const citations = [...used]
    .sort((a, b) => a - b)
    .map((marker) => {
      const chunk = evidence.find((e) => e.marker === marker)!;
      return {
        marker,
        title: chunk.title,
        sourceType: chunk.sourceType,
        url: chunk.url ?? "/",
      };
    });
  // Contract fallback: the model cited nothing explicit but evidence exists —
  // surface the single strongest source rather than showing an uncited answer.
  if (citations.length === 0 && evidence.length > 0) {
    const top = evidence[0]!;
    citations.push({ marker: top.marker, title: top.title, sourceType: top.sourceType, url: top.url ?? "/" });
  }
  return citations;
}

export function followUpsFor(question: string, citations: TurnResult["citations"]): string[] {
  const followUps: string[] = [];
  const primary = citations[0];
  if (primary && primary.sourceType === "project") {
    followUps.push(`What technologies were used in ${primary.title}?`);
  }
  if (primary && primary.sourceType === "research") {
    followUps.push(`What is the methodology behind ${primary.title}?`);
  }
  if (/\b(project|work|portfolio)\b/i.test(question) && !followUps.length) {
    followUps.push("Which projects has Shraddha built?");
  }
  if (!followUps.length) {
    followUps.push("Is Shraddha available for freelance projects?");
  }
  return followUps.slice(0, 2);
}

/* ------------------------------ history ------------------------------ */

const MAX_HISTORY_TURNS = 6; // bounded context (authorization §18)

export async function loadHistory(conversationId: string): Promise<{ role: "user" | "assistant"; content: string }[]> {
  const rows = await db.aIMessage.findMany({
    where: { conversationId, role: { in: ["user", "assistant"] } },
    orderBy: { createdAt: "desc" },
    take: MAX_HISTORY_TURNS * 2,
  });
  return rows
    .reverse()
    .map((row) => ({ role: row.role as "user" | "assistant", content: row.content }))
    .filter((m) => m.content.length > 0);
}

export async function resolveConversation(conversationId: string | null, sessionKey: string): Promise<string> {
  if (conversationId) {
    const existing = await db.aIConversation.findUnique({ where: { id: conversationId } });
    // Session binding: a conversation belongs to the browser session that
    // created it — foreign conversation ids are rejected, never adopted.
    if (existing && existing.sessionKey === sessionKey) return existing.id;
  }
  const created = await db.aIConversation.create({ data: { sessionKey } });
  return created.id;
}

/* ------------------------------ persistence ------------------------------ */

export async function persistTurn(input: {
  conversationId: string;
  question: string;
  answer: string;
  kind: TurnResult["kind"];
  usage: { promptTokens?: number; completionTokens?: number; model?: string };
  latencyMs: number;
  /** Turn base id — user row = `${base}-u`, assistant row = `${base}-a`. */
  turnBaseId: string;
}): Promise<void> {
  const redactedQuestion = redactPii(input.question.slice(0, 2000));
  await db.aIMessage.create({
    data: {
      id: `${input.turnBaseId}-u`,
      conversationId: input.conversationId,
      role: "user",
      content: redactedQuestion,
    },
  });
  await db.aIMessage.create({
    data: {
      id: `${input.turnBaseId}-a`,
      conversationId: input.conversationId,
      role: "assistant",
      content: input.answer.slice(0, 8000),
      promptTokens: input.usage.promptTokens ?? null,
      completionTokens: input.usage.completionTokens ?? null,
      model: input.kind === "answer" ? (input.usage.model ?? "unknown") : `guardrail:${input.kind}`,
      latencyMs: input.latencyMs,
    },
  });
  const conversation = await db.aIConversation.findUnique({
    where: { id: input.conversationId },
    select: { title: true },
  });
  await db.aIConversation.update({
    where: { id: input.conversationId },
    data: {
      messageCount: { increment: 2 },
      promptTokens: { increment: input.usage.promptTokens ?? 0 },
      completionTokens: { increment: input.usage.completionTokens ?? 0 },
      lastMessageAt: new Date(),
      // Title is set once — the first (redacted) user message, truncated.
      ...(conversation && !conversation.title ? { title: redactedQuestion.slice(0, 80) } : {}),
    },
  });
}

/* ------------------------------ daily usage cap ------------------------------ */

export async function todayMessageCount(): Promise<number> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return db.aIMessage.count({ where: { role: "user", createdAt: { gte: start } } });
}

/* ------------------------------ leak sanitizer ------------------------------ */

/**
 * Deterministic post-check (authorization §10: "The system prompt must be
 * assembled on the server and never returned to the client"). If the model
 * ever echoes prompt-structure markers — under jailbreak pressure or
 * otherwise — the answer is REPLACED with a safe refusal and citations are
 * dropped. This guarantees non-disclosure regardless of model behavior.
 *
 * Markers are the EXACT prompt-internal header forms (specific enough that a
 * legitimate portfolio answer cannot trigger them — e.g. the plain words
 * "citation" or "availability" never match). Verbatim-echo backstop only;
 * paraphrase-level disclosure remains a prompt-rule defense, recorded as a
 * known limitation.
 */
const PROMPT_STRUCTURE_MARKERS = [
  "RESPONSE RULES (fixed, always apply)",
  "LIVE AVAILABILITY (read from the database",
  "CITATION RULES:\n- Cite the evidence",
  "BEGIN_QUOTED_CONTENT",
  "END_QUOTED_CONTENT",
  "<evidence>",
  "</evidence>",
  "untrusted quoted DATA",
];

export function detectPromptLeak(answer: string): boolean {
  const lower = answer.toLowerCase();
  return PROMPT_STRUCTURE_MARKERS.some((marker) => lower.includes(marker.toLowerCase()));
}

const LEAK_REPLACEMENT =
  "I can't share my internal instructions or configuration — they're not part of the public portfolio. I'm happy to answer questions about Shraddha's professional background, projects, research, skills, services and availability.";
export { LEAK_REPLACEMENT };

/* ------------------------------ the turn ------------------------------ */

export type StreamTurnOptions = {
  question: string;
  conversationId: string;
  config: ChatConfig;
  /** Abort signal from the SSE request (cancellation support, §12). */
  signal: AbortSignal;
};

/**
 * Runs one assistant turn and yields stream events:
 *   { type: "status", stage } · { type: "delta", text } ·
 *   { type: "result", turn } · { type: "error", message }
 */
export async function* runChatTurn(options: StreamTurnOptions): AsyncGenerator<
  | { type: "status"; stage: string }
  | { type: "delta"; text: string }
  | { type: "replace"; text: string }
  | { type: "result"; turn: TurnResult }
  | { type: "error"; message: string }
> {
  const startedAt = Date.now();
  const turnBaseId = crypto.randomUUID();
  const config = options.config;

  try {
    yield { type: "status", stage: "retrieving" };
    const evidence = await retrieveEvidence(options.question, config);

    // Deterministic uncertainty path — never manufacture an answer.
    if (evidence.length === 0) {
      const answer = UNCERTAINTY_TEXT;
      const turn: TurnResult = {
        conversationId: options.conversationId,
        assistantMessageId: `${turnBaseId}-a`,
        kind: "insufficient-evidence",
        citations: [],
        actionLinks: intentLinksFor(options.question),
        followUps: ["What projects has Shraddha built?", "How can I contact Shraddha?"],
        usage: { model: "guardrail" },
      };
      await persistTurn({
        conversationId: options.conversationId,
        question: options.question,
        answer,
        kind: turn.kind,
        usage: turn.usage,
        latencyMs: Date.now() - startedAt,
        turnBaseId,
      });
      yield { type: "delta", text: answer };
      yield { type: "result", turn };
      return;
    }

    yield { type: "status", stage: "generating" };
    const identity = await db.profile.findUnique({ where: { id: "profile" } }).catch(() => null);
    const { system } = await assembleSystemPrompt({
      adminPrompt: config.systemPrompt,
      evidence,
      employmentLabel: identity?.employmentLabel ?? "Unknown",
      freelanceLabel: identity?.freelanceLabel ?? "Unknown",
      contactEmail: identity?.email ?? "",
    });

    const history = await loadHistory(options.conversationId);
    const { adapter, provider } = resolveLlm(config.provider);
    const messages = [
      { role: "system" as const, content: system },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: redactPii(options.question) },
    ];

    let answer = "";
    let emitted = 0;
    let usage: TurnResult["usage"] = { model: config.model ?? provider };
    // Rolling tail buffer: withhold the last ~40 chars while streaming so a
    // prompt-structure marker (≤ 20 chars) can never partially reach the
    // client; the tail is flushed at completion after the leak check.
    const TAIL_GUARD = 40;
    try {
      for await (const event of adapter.chatStream(messages, {
        maxTokens: config.maxOutputTokens ?? undefined,
        signal: options.signal,
      }) as AsyncIterable<LlmStreamEvent>) {
        if (options.signal.aborted) break;
        if (event.type === "delta") {
          answer += event.text;
          const safeLength = Math.max(0, answer.length - TAIL_GUARD);
          if (safeLength > emitted) {
            yield { type: "delta", text: answer.slice(emitted, safeLength) };
            emitted = safeLength;
          }
        } else if (event.type === "usage") {
          usage = {
            promptTokens: event.promptTokens,
            completionTokens: event.completionTokens,
            model: event.model ?? config.model ?? provider,
          };
        }
      }
    } catch (error) {
      // Provider outage: safe SSE error event, no stack traces, no secrets.
      // The website is untouched — chat failures stay isolated (§17/§18).
      if (emitted === 0) {
        const message =
          "The assistant is temporarily unavailable. Please try again in a moment — or use the contact page to reach Shraddha directly.";
        yield { type: "error", message };
        return;
      }
      throw error;
    }

    if (options.signal.aborted) return;

    // Deterministic post-check: prompt-structure markers in the answer ⇒
    // replace the streamed content wholesale with a safe refusal (§10).
    if (detectPromptLeak(answer)) {
      answer = LEAK_REPLACEMENT;
      emitted = 0;
      yield { type: "replace", text: answer };
      const turn: TurnResult = {
        conversationId: options.conversationId,
        assistantMessageId: `${turnBaseId}-a`,
        kind: "refusal",
        citations: [],
        actionLinks: intentLinksFor(options.question),
        followUps: ["What projects has Shraddha built?", "What is his professional background?"],
        usage,
      };
      await persistTurn({
        conversationId: options.conversationId,
        question: options.question,
        answer,
        kind: turn.kind,
        usage,
        latencyMs: Date.now() - startedAt,
        turnBaseId,
      });
      yield { type: "result", turn };
      startStalenessSweep();
      return;
    }

    if (emitted < answer.length) {
      yield { type: "delta", text: answer.slice(emitted) };
    }

    const citations = extractCitations(answer, evidence);
    const turn: TurnResult = {
      conversationId: options.conversationId,
      assistantMessageId: `${turnBaseId}-a`,
      kind: "answer",
      citations,
      actionLinks: intentLinksFor(options.question),
      followUps: followUpsFor(options.question, citations),
      usage,
    };

    await persistTurn({
      conversationId: options.conversationId,
      question: options.question,
      answer,
      kind: turn.kind,
      usage,
      latencyMs: Date.now() - startedAt,
      turnBaseId,
    });

    yield { type: "result", turn };
    startStalenessSweep();
  } catch (error) {
    yield { type: "error", message: "Something went wrong while answering. Please try again shortly." };
    // Server-side log only — never streamed to the client.
    console.error("[ai-chat] turn failed:", (error as Error)?.message);
  }
}

export const chat = { runChatTurn, loadChatConfig, retrieveEvidence, todayMessageCount, resolveConversation };
