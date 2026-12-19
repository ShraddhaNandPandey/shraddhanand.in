import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";

const subscribeSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  name: z.string().trim().max(100).optional(),
});

/**
 * POST /api/learning/subscribe — Waitlist & reader email capture.
 * Stores subscribers cleanly in `LearningSubscriber` (status = "waitlist") so
 * Razorpay checkout or Admin Pro grant can upgrade existing rows seamlessly.
 */
export async function POST(request: Request) {
  const originCheck = assertTrustedOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { ok: false, error: originCheck.reason ?? "Untrusted origin." },
      { status: 403 }
    );
  }

  const ctx = attributeRequest(request);
  if (ctx.clientIp) {
    const ipLimit = rateLimit(`learning:sub:ip:${ctx.clientIp}`, 20, 15 * 60_000);
    if (!ipLimit.ok) {
      return NextResponse.json(
        { ok: false, error: "Too many subscribe requests. Please try again in a few minutes." },
        { status: 429 }
      );
    }
  }

  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = subscribeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid email address." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const name = parsed.data.name?.trim() || null;

    const hasDelegate =
      Boolean(db.learningSubscriber) &&
      typeof db.learningSubscriber.findUnique === "function";

    if (hasDelegate) {
      const existing = await db.learningSubscriber.findUnique({ where: { email } });
      if (!existing) {
        try {
          await db.learningSubscriber.create({
            data: {
              email,
              name,
              status: "waitlist",
            },
          });
        } catch (createErr) {
          if ((createErr as { code?: string })?.code !== "P2002") {
            throw createErr;
          }
        }
      }
    } else {
      const id = randomUUID();
      const nowIso = new Date().toISOString();
      await db.$executeRaw`
        INSERT INTO LearningSubscriber (id, email, name, status, createdAt, updatedAt)
        VALUES (${id}, ${email}, ${name}, 'waitlist', ${nowIso}, ${nowIso})
        ON CONFLICT (email) DO NOTHING
      `;
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Subscribed! You'll get notified as new learning updates and Pro access launch.",
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/learning/subscribe] Failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not save your subscription right now." },
      { status: 500 }
    );
  }
}
