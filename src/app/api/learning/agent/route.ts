import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { absoluteUrl, attributeRequest } from "@/lib/adapters/request-context";
import { resolveLessonQuiz } from "@/lib/learning-agent";
import {
  getPublishedLearningBySlug,
  getPublishedLearningFeed,
} from "@/lib/learning-db";

/**
 * /api/learning/agent — Zero-Cost Agent & MCP-Compatible Tool Surface.
 *
 * Allows external AI agents (Claude, Cursor, Antigravity, custom scripts) to
 * discover and query the Daily Learning library via JSON-RPC 2.0 (`tools/list`,
 * `tools/call`) or direct `{ tool, arguments }` POST requests.
 *
 * Security invariant: Paywall gating is strictly enforced server-side via
 * `resolveLearningViewer()` — subscriber-only bodies are never leaked to guests.
 */

const AGENT_TOOLS = [
  {
    name: "list_daily_concepts",
    description:
      "List published Daily Learning engineering concepts with plain-English summaries, topics, dates, and access tiers.",
    inputSchema: {
      type: "object",
      properties: {
        topic: { type: "string", description: "Optional topic filter (e.g. Automation, AI & LLMs)" },
        tier: { type: "string", enum: ["free", "subscriber"], description: "Optional access tier filter" },
        limit: { type: "number", description: "Max concepts to return (1-50, default 20)" },
      },
    },
  },
  {
    name: "search_daily_learning",
    description:
      "Search Daily Learning concepts by keyword, analogy, tool, or tag.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keyword or phrase to search for" },
        topic: { type: "string", description: "Optional topic filter" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_concept_note",
    description:
      "Fetch a specific concept note by slug, including Markdown explanation, key takeaway, and mastery quiz when unlocked.",
    inputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Slug of the Daily Learning concept note" },
      },
      required: ["slug"],
    },
  },
  {
    name: "get_learning_streak",
    description:
      "Get live publishing streak telemetry, longest streak, total concepts, and active topics.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
] as const;

async function executeTool(
  toolName: string,
  args: Record<string, unknown> = {}
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  if (toolName === "get_learning_streak") {
    const { stats } = await getPublishedLearningFeed();
    return {
      ok: true,
      data: {
        currentStreakDays: stats.currentStreak,
        longestStreakDays: stats.longestStreak,
        totalConcepts: stats.totalEntries,
        activeTopics: stats.activeTopics,
        totalStudyMinutes: stats.totalMinutes,
      },
    };
  }

  if (toolName === "list_daily_concepts") {
    const { entries } = await getPublishedLearningFeed();
    const topicFilter =
      typeof args.topic === "string" && args.topic.trim()
        ? args.topic.trim().toLowerCase()
        : null;
    const tierFilter =
      args.tier === "free" || args.tier === "subscriber" ? args.tier : null;
    const rawLimit = typeof args.limit === "number" ? args.limit : 20;
    const limit = Math.max(1, Math.min(50, Math.floor(rawLimit)));

    const filtered = entries
      .filter((e) => {
        if (topicFilter && e.topic.toLowerCase() !== topicFilter) return false;
        if (tierFilter && e.accessTier !== tierFilter) return false;
        return true;
      })
      .slice(0, limit)
      .map((e) => ({
        dayNumber: e.dayNumber,
        date: e.date,
        slug: e.slug,
        title: e.title,
        topic: e.topic,
        summary: e.summary,
        outline: e.outline,
        tags: e.tags,
        accessTier: e.accessTier,
        isLocked: e.isLocked,
        url: absoluteUrl(`/learning/${e.slug}`),
      }));

    return { ok: true, data: { count: filtered.length, concepts: filtered } };
  }

  if (toolName === "search_daily_learning") {
    const query = typeof args.query === "string" ? args.query.trim().toLowerCase() : "";
    if (!query) {
      return { ok: false, error: "Missing required argument: query" };
    }
    const topicFilter =
      typeof args.topic === "string" && args.topic.trim()
        ? args.topic.trim().toLowerCase()
        : null;
    const { entries } = await getPublishedLearningFeed();

    const matches = entries
      .filter((e) => {
        if (topicFilter && e.topic.toLowerCase() !== topicFilter) return false;
        const hay = [e.title, e.summary, e.topic, ...e.tags, ...e.outline]
          .join(" ")
          .toLowerCase();
        return hay.includes(query);
      })
      .map((e) => ({
        dayNumber: e.dayNumber,
        date: e.date,
        slug: e.slug,
        title: e.title,
        topic: e.topic,
        summary: e.summary,
        outline: e.outline,
        accessTier: e.accessTier,
        isLocked: e.isLocked,
        url: absoluteUrl(`/learning/${e.slug}`),
      }));

    return { ok: true, data: { query, count: matches.length, matches } };
  }

  if (toolName === "get_concept_note") {
    const slug = typeof args.slug === "string" ? args.slug.trim() : "";
    if (!slug) {
      return { ok: false, error: "Missing required argument: slug" };
    }
    const found = await getPublishedLearningBySlug(slug);
    if (!found) {
      return { ok: false, error: `Concept note not found for slug "${slug}".` };
    }

    const { entry } = found;
    return {
      ok: true,
      data: {
        dayNumber: entry.dayNumber,
        date: entry.date,
        slug: entry.slug,
        title: entry.title,
        topic: entry.topic,
        summary: entry.summary,
        outline: entry.outline,
        accessTier: entry.accessTier,
        isLocked: entry.isLocked,
        explanationMd: entry.explanationMd,
        keyTakeaway: entry.keyTakeaway,
        resources: entry.resources,
        quiz: entry.isLocked ? [] : resolveLessonQuiz(entry),
        url: absoluteUrl(`/learning/${entry.slug}`),
      },
    };
  }

  return { ok: false, error: `Unknown tool "${toolName}".` };
}

/** GET /api/learning/agent — Human & machine-readable Agent Tool Discovery Manifest. */
export async function GET() {
  return NextResponse.json({
    name: "shraddhanand-daily-learning-agent",
    version: "1.0.0",
    protocol: "mcp-jsonrpc-2.0",
    costModel: "zero-cost-server-tools",
    endpoint: absoluteUrl("/api/learning/agent"),
    paywallEnforced: true,
    tools: AGENT_TOOLS,
  });
}

/** POST /api/learning/agent — MCP JSON-RPC 2.0 (`tools/list`, `tools/call`) + direct REST calls. */
export async function POST(request: Request) {
  const ctx = attributeRequest(request);
  if (ctx.clientIp) {
    const limit = rateLimit(`learning:agent:ip:${ctx.clientIp}`, 60, 10 * 60_000);
    if (!limit.ok) {
      return NextResponse.json(
        { ok: false, error: "Rate limit exceeded. Please try again shortly." },
        { status: 429 }
      );
    }
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  // MCP JSON-RPC 2.0 envelope
  if (body.jsonrpc === "2.0" && typeof body.method === "string") {
    const id = body.id ?? null;

    if (body.method === "initialize") {
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          serverInfo: { name: "shraddhanand-daily-learning", version: "1.0.0" },
          capabilities: { tools: {} },
        },
      });
    }

    if (body.method === "tools/list") {
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: { tools: AGENT_TOOLS },
      });
    }

    if (body.method === "tools/call") {
      const params = (body.params as Record<string, unknown> | undefined) ?? {};
      const name = typeof params.name === "string" ? params.name : "";
      const args = (params.arguments as Record<string, unknown> | undefined) ?? {};
      const out = await executeTool(name, args);
      if (!out.ok) {
        return NextResponse.json({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: out.error },
        });
      }
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(out.data, null, 2) }],
          structuredContent: out.data,
        },
      });
    }

    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${body.method}` },
    });
  }

  // Direct REST tool invocation: { tool: "...", arguments: { ... } }
  const toolName = typeof body.tool === "string" ? body.tool : "";
  const toolArgs = (body.arguments as Record<string, unknown> | undefined) ?? {};
  const result = await executeTool(toolName, toolArgs);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, tool: toolName, data: result.data });
}
