/**
 * POST /api/ai/feedback — thumbs up/down on an assistant message
 * (Master Prompt §8.2, authorization §12). Rate-limited, origin-checked,
 * PII-redacted comment, one feedback row per message (upsert).
 * No admin or provider data is exposed here.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";
import { redactPii } from "@/lib/ai/redact";
import { loadChatConfig } from "@/lib/ai/chat";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({
  messageId: z.string().min(1).max(80),
  rating: z.enum(["up", "down"]),
  comment: z.string().max(500).optional(),
});

export async function POST(request: Request) {
  const originCheck = assertTrustedOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: "Untrusted origin." }, { status: 403 });
  }

  let config;
  try {
    config = await loadChatConfig();
  } catch {
    return NextResponse.json({ error: "Feedback is unavailable." }, { status: 503 });
  }
  if (!config.enabled) {
    return NextResponse.json({ error: "The assistant is currently disabled." }, { status: 503 });
  }

  const cookieHeader = request.headers.get("cookie") ?? "";
  const sessionMatch = cookieHeader.match(/(?:^|;\s*)ai_session=([A-Za-z0-9-]{8,64})(?:$|;)/);
  const sessionKey = sessionMatch?.[1];
  if (!sessionKey) {
    return NextResponse.json({ error: "Session required." }, { status: 401 });
  }

  const ctx = attributeRequest(request);
  const limited = rateLimit(`ai-feedback:${ctx.clientIp ?? `sess:${sessionKey}`}`, 20, 10 * 60 * 1000);
  if (!limited.ok) {
    return NextResponse.json({ error: "Too many feedback submissions." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid feedback payload." }, { status: 400 });
  }

  try {
    // Scope lookup strictly to assistant messages belonging to the caller's session.
    const message = await db.aIMessage.findFirst({
      where: {
        id: parsed.data.messageId,
        role: "assistant",
        conversation: { sessionKey },
      },
      select: { id: true, role: true },
    });
    if (!message) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    const comment = parsed.data.comment ? redactPii(parsed.data.comment.trim()).slice(0, 500) : null;
    await db.aIFeedback.upsert({
      where: { messageId: message.id },
      create: { messageId: message.id, rating: parsed.data.rating, comment },
      update: { rating: parsed.data.rating, comment },
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Feedback is unavailable." }, { status: 503 });
  }
}
