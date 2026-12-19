/**
 * GET /api/ai/history?conversationId=… — conversation history for the
 * full-page assistant (authorization §13B "conversation history").
 *
 * The conversation's sessionKey must match the caller's ai_session cookie —
 * a visitor can only ever read back their OWN conversation, and no admin
 * data, feedback rows or usage rows are exposed.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/adapters/db";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { attributeRequest } from "@/lib/adapters/request-context";
import { loadChatConfig } from "@/lib/ai/chat";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SESSION_COOKIE = "ai_session";

export async function GET(request: Request) {
  let config;
  try {
    config = await loadChatConfig();
  } catch {
    return NextResponse.json({ error: "History is unavailable." }, { status: 503 });
  }
  if (!config.enabled) {
    return NextResponse.json({ error: "The assistant is currently disabled." }, { status: 503 });
  }

  const ctx = attributeRequest(request);
  if (ctx.clientIp) {
    const ipLimit = rateLimit(`ai-history:ip:${ctx.clientIp}`, 90, 10 * 60 * 1000);
    if (!ipLimit.ok) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }
  }

  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([A-Za-z0-9-]{8,64})(?:$|;)`));
  const sessionKey = match?.[1];
  if (!sessionKey) {
    return NextResponse.json({ messages: [], conversationId: null });
  }

  try {
    const url = new URL(request.url);
    const conversationId = url.searchParams.get("conversationId");
    if (!conversationId) {
      // Latest conversation for this session (full-page reload restore).
      const latest = await db.aIConversation.findFirst({
        where: { sessionKey, messageCount: { gt: 0 } },
        orderBy: { lastMessageAt: "desc" },
        select: { id: true },
      });
      if (!latest) return NextResponse.json({ messages: [], conversationId: null });
      const limited = rateLimit(`ai-history:${sessionKey}`, 60, 10 * 60 * 1000);
      if (!limited.ok) {
        return NextResponse.json({ error: "Too many requests." }, { status: 429 });
      }
      return NextResponse.json({ conversationId: latest.id, messages: await fetchMessages(latest.id, sessionKey) });
    }

    const conversation = await db.aIConversation.findUnique({ where: { id: conversationId }, select: { sessionKey: true, id: true } });
    if (!conversation || conversation.sessionKey !== sessionKey) {
      // Foreign or unknown conversation id — never leak existence.
      return NextResponse.json({ messages: [], conversationId: null });
    }
    const limited = rateLimit(`ai-history:${sessionKey}`, 60, 10 * 60 * 1000);
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }
    return NextResponse.json({ conversationId: conversation.id, messages: await fetchMessages(conversation.id, sessionKey) });
  } catch {
    return NextResponse.json({ error: "History is unavailable." }, { status: 503 });
  }
}

async function fetchMessages(conversationId: string, sessionKey: string) {
  const rows = await db.aIMessage.findMany({
    where: { conversationId, conversation: { sessionKey } },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, role: true, content: true, createdAt: true },
  });
  return rows.reverse().map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  }));
}
