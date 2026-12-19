import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";

export const runtime = "nodejs";

/**
 * Privacy-conscious analytics collection (v2 §9.2 #20) — REAL events only,
 * no cookies, no fingerprinting, no cross-site tracking. A random
 * localStorage session key gives coarse session grouping; the dashboard
 * shows honest counts or an empty state when nothing is collected.
 */
const eventSchema = z.object({
  eventType: z.enum(["page_view", "contact_view", "resume_print", "resume_click"]),
  path: z.string().max(300),
  contentSlug: z.string().max(200).optional(),
  sessionKey: z.string().max(64).optional(),
});

export async function POST(request: Request) {
  if (!assertTrustedOrigin(request).ok) {
    return NextResponse.json({ error: "Rejected." }, { status: 403 });
  }
  const ctx = attributeRequest(request);
  if (ctx.clientIp) {
    if (!rateLimit(`analytics:collect:${ctx.clientIp}`, 120, 60_000).ok) {
      return NextResponse.json({ ok: true }, { status: 200 });
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event." }, { status: 422 });
  }

  const settings = await db.siteSettings.findUnique({ where: { id: "site" } });
  if (settings && !settings.analyticsEnabled) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  await db.analyticsEvent.create({
    data: {
      eventType: parsed.data.eventType,
      path: parsed.data.path,
      contentSlug: parsed.data.contentSlug ?? null,
      sessionKey: parsed.data.sessionKey ?? null,
    },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
