/**
 * POST /api/ai/chat — server-side SSE chat endpoint (authorization §12).
 *
 * Security and limits:
 *  - Zod input validation; question capped at maxInputChars (default 2,000).
 *  - Per-IP sliding-window rate limit (admin-configurable, default 10/10min).
 *  - Global daily cap (durable — counted from persisted user messages).
 *  - Origin validation on every request (assertTrustedOrigin, AD-05).
 *  - Session binding: the ai_session cookie identifies the visitor; foreign
 *    conversation ids are rejected.
 *  - No stack traces, no provider secrets, no system prompt ever in responses.
 *
 * SSE events:
 *  meta        → { conversationId, sessionIsNew }
 *  status      → { stage: retrieving | generating }   (typing indicator)
 *  delta       → { text }                              (token/segment)
 *  result      → { kind, citations, actionLinks, followUps, usage }
 *  error       → { message }                           (safe, generic)
 *  done        → {}
 *
 * NOTE (honest limitation, AD-14): rate limits are in-memory sliding windows
 * in the single sandbox instance — NOT a distributed production limiter.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { loadChatConfig, resolveConversation, runChatTurn, todayMessageCount } from "@/lib/ai/chat";
import { startStalenessSweep } from "@/lib/ai/ingest";
import { rateLimit, resetRateLimits } from "@/lib/adapters/ratelimit";
import { assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SESSION_COOKIE = "ai_session";

function sessionKeyFrom(request: Request): { key: string; isNew: boolean } {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([A-Za-z0-9-]{8,64})(?:$|;)`));
  if (match) return { key: match[1]!, isNew: false };
  return { key: crypto.randomUUID(), isNew: true };
}

export async function POST(request: Request) {
  // CSRF/origin defense (SameSite-independent, AD-05).
  const originCheck = assertTrustedOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: "Untrusted origin." }, { status: 403 });
  }

  // DEV-ONLY test hook: the in-memory limiter is process-local, so the
  // automated suite resets it via this header. Never honored in production.
  if (process.env.NODE_ENV !== "production" && request.headers.get("x-test-reset-limits") === "1") {
    resetRateLimits();
  }

  let config;
  try {
    config = await loadChatConfig();
  } catch {
    return NextResponse.json({ error: "The assistant is not available right now." }, { status: 503 });
  }

  if (!config.enabled) {
    return NextResponse.json({ error: "The assistant is currently disabled." }, { status: 503 });
  }

  const { key: sessionKey, isNew } = sessionKeyFrom(request);
  const ctx = attributeRequest(request);
  const rateBucket = ctx.clientIp ?? `sess:${sessionKey}`;

  // Per-IP (or per-session when unattributed) rate limit (default 10 messages / 10 minutes).
  const limited = rateLimit(`ai-chat:${rateBucket}`, config.rateLimitPer10Min, 10 * 60 * 1000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Too many messages. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(limited.retryAfterMs / 1000)) } }
    );
  }

  let todayCount: number;
  try {
    todayCount = await todayMessageCount();
  } catch {
    return NextResponse.json({ error: "The assistant is not available right now." }, { status: 503 });
  }
  if (todayCount >= config.dailyCap) {
    return NextResponse.json(
      { error: "The assistant has reached today's usage limit. Please try again tomorrow." },
      { status: 429 }
    );
  }

  // Input validation.
  const bodySchema = z.object({
    question: z.string().trim().min(1).max(config.maxInputChars),
    conversationId: z.string().uuid().nullable().optional(),
  });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    const oversized = parsed.error.issues.some((issue) => issue.code === "too_big");
    return NextResponse.json(
      { error: oversized ? `Questions are limited to ${config.maxInputChars} characters.` : "Invalid request." },
      { status: 400 }
    );
  }

  let conversationId: string;
  try {
    conversationId = await resolveConversation(parsed.data.conversationId ?? null, sessionKey);
  } catch {
    return NextResponse.json({ error: "The assistant is not available right now." }, { status: 503 });
  }

  const encoder = new TextEncoder();
  const signal = request.signal;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true; // client disconnected
        }
      };

      send("meta", { conversationId, sessionIsNew: isNew });
      startStalenessSweep();

      try {
        for await (const event of runChatTurn({
          question: parsed.data.question,
          conversationId,
          config,
          signal,
        })) {
          if (signal.aborted) break;
          if (event.type === "delta") send("delta", { text: event.text });
          else if (event.type === "replace") send("replace", { text: event.text });
          else if (event.type === "status") send("status", { stage: event.stage });
          else if (event.type === "result")
            send("result", {
              kind: event.turn.kind,
              assistantMessageId: event.turn.assistantMessageId,
              citations: event.turn.citations,
              actionLinks: event.turn.actionLinks,
              followUps: event.turn.followUps,
              usage: event.turn.usage,
            });
          else if (event.type === "error") send("error", { message: event.message });
        }
        if (!signal.aborted) send("done", {});
      } catch {
        send("error", { message: "The assistant hit an unexpected problem. Please try again." });
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  const headers: Record<string, string> = {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };
  if (isNew) {
    // Host-only cookie (no Domain), HttpOnly; Secure unconditionally in
    // production; SameSite from COOKIE_SAMESITE (AD-05).
    const sameSite = process.env.COOKIE_SAMESITE || "Lax";
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    headers["Set-Cookie"] = `${SESSION_COOKIE}=${sessionKey}; Path=/; HttpOnly; SameSite=${sameSite}${secure}; Max-Age=31536000`;
  }
  return new Response(stream, { status: 200, headers });
}
