import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";
import {
  createRazorpayOrder,
  getLearningPlans,
  isRazorpayConfigured,
} from "@/lib/razorpay";

const createOrderSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  name: z.string().trim().max(100).optional(),
  planCode: z.enum(["pro_monthly", "pro_yearly"]),
});

/**
 * POST /api/learning/checkout/create-order
 * Creates a Razorpay Order for Daily Learning Pro and records a pending
 * `LearningPayment` row linked to the subscriber's email.
 */
export async function POST(request: Request) {
  const originCheck = assertTrustedOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { ok: false, error: originCheck.reason ?? "Untrusted origin." },
      { status: 403 }
    );
  }

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: "Razorpay checkout is not configured yet. Please join the waitlist below.",
      },
      { status: 503 }
    );
  }

  const ctx = attributeRequest(request);
  if (ctx.clientIp) {
    const ipLimit = rateLimit(`learning:checkout:ip:${ctx.clientIp}`, 15, 15 * 60_000);
    if (!ipLimit.ok) {
      return NextResponse.json(
        { ok: false, error: "Too many checkout attempts. Please wait a few minutes." },
        { status: 429 }
      );
    }
  }

  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid checkout request." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const name = parsed.data.name?.trim() || null;
    const plan = getLearningPlans()[parsed.data.planCode];

    const subscriber = await db.learningSubscriber.upsert({
      where: { email },
      create: {
        email,
        name,
        status: "waitlist",
      },
      update: {},
    });

    const receipt = `lrn_${randomUUID().replace(/-/g, "").slice(0, 24)}`;
    const { order, keyId } = await createRazorpayOrder({
      amountPaise: plan.amountPaise,
      currency: plan.currency,
      receipt,
      notes: {
        email,
        planCode: plan.code,
        subscriberId: subscriber.id,
      },
    });

    await db.learningPayment.create({
      data: {
        subscriberId: subscriber.id,
        provider: "razorpay",
        planCode: plan.code,
        amountPaise: plan.amountPaise,
        currency: plan.currency,
        providerOrderId: order.id,
        status: "created",
        periodDays: plan.periodDays,
      },
    });

    return NextResponse.json({
      ok: true,
      keyId,
      orderId: order.id,
      amountPaise: order.amount,
      currency: order.currency,
      planCode: plan.code,
      planLabel: plan.label,
      email,
      name: subscriber.name ?? "",
    });
  } catch (err) {
    console.error("[api/learning/checkout/create-order] Failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not initialize Razorpay checkout right now." },
      { status: 500 }
    );
  }
}
