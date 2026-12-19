import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/adapters/db";
import { email as emailAdapter } from "@/lib/adapters/email";
import { revokeAllSubscriberSessions } from "@/lib/learning-auth";
import type { LearningSubscriber } from "@prisma/client";

/**
 * Razorpay Billing Adapter for Daily Learning Pro Subscriptions.
 *
 * Uses native fetch() + node:crypto HMAC-SHA256 (zero extra npm dependencies).
 * Supports UPI, Cards, and Netbanking via Razorpay Standard Checkout (Orders)
 * + authoritative webhook verification (`payment.captured`, `payment.failed`,
 * `refund.created` / `payment.refunded`).
 */

export type LearningPlanCode = "pro_monthly" | "pro_yearly";

export type LearningPlanInfo = {
  code: LearningPlanCode;
  label: string;
  shortLabel: string;
  amountInr: number;
  amountPaise: number;
  currency: "INR";
  periodDays: number;
  badge?: string;
};

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 1 ? n : fallback;
}

export function getLearningPlans(): Record<LearningPlanCode, LearningPlanInfo> {
  const monthlyInr = parsePositiveIntEnv("LEARNING_PRO_MONTHLY_INR", 199);
  const yearlyInr = parsePositiveIntEnv("LEARNING_PRO_YEARLY_INR", 1499);
  const savingsPct = Math.max(
    0,
    Math.round((1 - yearlyInr / (monthlyInr * 12)) * 100)
  );

  return {
    pro_monthly: {
      code: "pro_monthly",
      label: "Pro Monthly Pass",
      shortLabel: "Monthly",
      amountInr: monthlyInr,
      amountPaise: monthlyInr * 100,
      currency: "INR",
      periodDays: 30,
    },
    pro_yearly: {
      code: "pro_yearly",
      label: "Pro Yearly Pass",
      shortLabel: "Yearly",
      amountInr: yearlyInr,
      amountPaise: yearlyInr * 100,
      currency: "INR",
      periodDays: 365,
      badge: savingsPct >= 10 ? `SAVE ${savingsPct}%` : "BEST VALUE",
    },
  };
}

export function getPublicBillingConfig(): {
  razorpayEnabled: boolean;
  plans: LearningPlanInfo[];
} {
  const plans = getLearningPlans();
  return {
    razorpayEnabled: isRazorpayConfigured(),
    plans: [plans.pro_monthly, plans.pro_yearly],
  };
}

export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function getRazorpayCredentials(): { keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  if (!keyId || !keySecret) {
    throw new Error("Razorpay is not configured (missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET).");
  }
  return { keyId, keySecret };
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase(), "utf8");
  const bufB = Buffer.from(b.trim().toLowerCase(), "utf8");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export type RazorpayOrderResponse = {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
};

/** Creates a Razorpay Order via REST API (supports UPI, Cards, Netbanking). */
export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency: "INR";
  receipt: string;
  notes: Record<string, string>;
}): Promise<{ order: RazorpayOrderResponse; keyId: string }> {
  const { keyId, keySecret } = getRazorpayCredentials();
  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: params.currency,
      receipt: params.receipt.slice(0, 40),
      notes: params.notes,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Razorpay order creation failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  const order = (await res.json()) as RazorpayOrderResponse;
  return { order, keyId };
}

/** Timing-safe HMAC-SHA256 verification of Razorpay Checkout callback signature. */
export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  try {
    const { keySecret } = getRazorpayCredentials();
    const expected = createHmac("sha256", keySecret)
      .update(`${params.orderId}|${params.paymentId}`)
      .digest("hex");
    return safeEqualHex(expected, params.signature);
  } catch {
    return false;
  }
}

/** Timing-safe HMAC-SHA256 verification of Razorpay Webhook `x-razorpay-signature`. */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string | null | undefined
): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !signature) return false;
  const expected = createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");
  return safeEqualHex(expected, signature);
}

/** Fetches authoritative payment status from Razorpay API (if network reachable). */
export async function fetchRazorpayPayment(paymentId: string): Promise<{
  id: string;
  order_id?: string;
  status?: string;
  amount?: number;
  currency?: string;
} | null> {
  const { keyId, keySecret } = getRazorpayCredentials();
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: "GET",
    headers: { Authorization: `Basic ${auth}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) return null;
  return (await res.json()) as {
    id: string;
    order_id?: string;
    status?: string;
    amount?: number;
    currency?: string;
  };
}

/**
 * Atomically marks a Razorpay payment as `paid` and activates/extends the
 * subscriber's Pro access window. Safe to call from BOTH `/checkout/verify`
 * and `/webhooks/razorpay` — double calls never double-extend the period.
 */
export async function activateSubscriberFromPayment(params: {
  providerOrderId: string;
  providerPaymentId: string;
  capturedAmountPaise?: number;
}): Promise<{ ok: true; subscriber: LearningSubscriber; alreadyProcessed: boolean } | { ok: false; error: string }> {
  const result = await db.$transaction(async (tx) => {
    const payment = await tx.learningPayment.findUnique({
      where: { providerOrderId: params.providerOrderId },
      include: { subscriber: true },
    });

    if (!payment) {
      return { ok: false as const, error: "Order record not found." };
    }

    if (payment.status === "refunded") {
      return { ok: false as const, error: "Payment was already refunded." };
    }

    if (
      typeof params.capturedAmountPaise === "number" &&
      params.capturedAmountPaise !== payment.amountPaise
    ) {
      return { ok: false as const, error: "Captured amount does not match order amount." };
    }

    if (payment.status === "paid") {
      if (
        payment.providerPaymentId &&
        payment.providerPaymentId !== params.providerPaymentId
      ) {
        return { ok: false as const, error: "Payment ID mismatch for order." };
      }
      return {
        ok: true as const,
        subscriber: payment.subscriber,
        alreadyProcessed: true,
        planCode: payment.planCode,
        periodDays: payment.periodDays,
      };
    }

    const now = new Date();
    const claimed = await tx.learningPayment.updateMany({
      where: {
        id: payment.id,
        status: { in: ["created", "failed"] },
      },
      data: {
        status: "paid",
        providerPaymentId: params.providerPaymentId,
        paidAt: now,
      },
    });

    if (claimed.count === 0) {
      const freshSub = await tx.learningSubscriber.findUnique({
        where: { id: payment.subscriberId },
      });
      return {
        ok: true as const,
        subscriber: freshSub ?? payment.subscriber,
        alreadyProcessed: true,
        planCode: payment.planCode,
        periodDays: payment.periodDays,
      };
    }

    const existingEnd =
      payment.subscriber.status === "active" &&
        payment.subscriber.currentPeriodEnd &&
        payment.subscriber.currentPeriodEnd.getTime() > now.getTime()
        ? payment.subscriber.currentPeriodEnd
        : now;

    const nextPeriodEnd = new Date(
      existingEnd.getTime() + payment.periodDays * 24 * 60 * 60 * 1000
    );

    const updatedSubscriber = await tx.learningSubscriber.update({
      where: { id: payment.subscriberId },
      data: {
        status: "active",
        planCode: payment.planCode,
        provider: "razorpay",
        providerSubId: params.providerPaymentId,
        currentPeriodEnd: nextPeriodEnd,
      },
    });

    return {
      ok: true as const,
      subscriber: updatedSubscriber,
      alreadyProcessed: false,
      planCode: payment.planCode,
      periodDays: payment.periodDays,
    };
  });

  if (!result.ok) {
    return result;
  }

  if (!result.alreadyProcessed) {
    const validUntil = result.subscriber.currentPeriodEnd
      ? result.subscriber.currentPeriodEnd.toISOString().slice(0, 10)
      : "Active";
    await emailAdapter
      .send("learning-activated", {
        to: result.subscriber.email,
        subject: "Your Daily Learning Pro membership is active",
        lines: [
          "Thank you for subscribing to Daily Learning Pro!",
          "",
          `Plan: ${result.planCode === "pro_yearly" ? "Pro Yearly Pass" : "Pro Monthly Pass"}`,
          `Access valid until: ${validUntil}`,
          "",
          "To sign in on any new device, visit /learning, click Member Sign In,",
          "and enter this email to receive a 6-digit OTP code.",
        ],
      })
      .catch(() => undefined);
  }

  return {
    ok: true,
    subscriber: result.subscriber,
    alreadyProcessed: result.alreadyProcessed,
  };
}

/** Revokes Pro access and active sessions when a full Razorpay payment is refunded. */
export async function revokeSubscriberFromRefund(params: {
  providerPaymentId?: string;
  providerOrderId?: string;
  refundAmountPaise?: number;
}): Promise<void> {
  const { providerPaymentId, providerOrderId, refundAmountPaise } = params;
  if (!providerPaymentId && !providerOrderId) return;

  const payment = providerPaymentId
    ? await db.learningPayment.findUnique({ where: { providerPaymentId } })
    : await db.learningPayment.findUnique({ where: { providerOrderId: providerOrderId! } });
  const target =
    payment ??
    (providerOrderId
      ? await db.learningPayment.findUnique({ where: { providerOrderId } })
      : null);

  if (!target || target.status === "refunded") return;

  // Partial refunds do not immediately cancel membership unless full payment is refunded.
  if (typeof refundAmountPaise === "number" && refundAmountPaise < target.amountPaise) {
    return;
  }

  let shouldRevokeSessions = false;
  await db.$transaction(async (tx) => {
    const marked = await tx.learningPayment.updateMany({
      where: { id: target.id, status: { not: "refunded" } },
      data: {
        status: "refunded",
        ...(providerPaymentId && !target.providerPaymentId ? { providerPaymentId } : {}),
      },
    });
    if (marked.count === 0) return;

    const newerPaid = await tx.learningPayment.findFirst({
      where: {
        subscriberId: target.subscriberId,
        id: { not: target.id },
        status: "paid",
      },
      orderBy: { paidAt: "desc" },
    });

    if (!newerPaid) {
      await tx.learningSubscriber.update({
        where: { id: target.subscriberId },
        data: { status: "canceled", currentPeriodEnd: new Date() },
      });
      shouldRevokeSessions = true;
    }
  });

  if (shouldRevokeSessions) {
    await revokeAllSubscriberSessions(target.subscriberId, "payment_refunded");
  }
}
