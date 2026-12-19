import { NextResponse } from "next/server";
import { z } from "zod";
import { assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";
import { createSubscriberSession } from "@/lib/learning-auth";
import {
  activateSubscriberFromPayment,
  fetchRazorpayPayment,
  verifyRazorpayPaymentSignature,
} from "@/lib/razorpay";

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(4).max(120),
  razorpay_payment_id: z.string().min(4).max(120),
  razorpay_signature: z.string().min(16).max(256),
});

/**
 * POST /api/learning/checkout/verify
 * Verifies Razorpay's HMAC-SHA256 Checkout signature, activates Pro entitlement
 * idempotently, and sets the 30-day `shr_sub_session` cookie immediately so the
 * buyer unlocks Pro content right after payment with zero extra friction.
 */
export async function POST(request: Request) {
  const originCheck = assertTrustedOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { ok: false, error: originCheck.reason ?? "Untrusted origin." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = verifyPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Missing or invalid payment verification fields." },
        { status: 400 }
      );
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
    const signatureOk = verifyRazorpayPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!signatureOk) {
      return NextResponse.json(
        { ok: false, error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const remotePayment = await fetchRazorpayPayment(razorpay_payment_id).catch(() => null);
    if (remotePayment) {
      if (
        (remotePayment.order_id && remotePayment.order_id !== razorpay_order_id) ||
        (remotePayment.currency && remotePayment.currency !== "INR") ||
        (remotePayment.status && remotePayment.status !== "captured")
      ) {
        return NextResponse.json(
          { ok: false, error: "Payment has not been captured yet. Wait for confirmation email or sign in via OTP." },
          { status: 409 }
        );
      }
    }

    const activation = await activateSubscriberFromPayment({
      providerOrderId: razorpay_order_id,
      providerPaymentId: razorpay_payment_id,
      capturedAmountPaise:
        remotePayment && typeof remotePayment.amount === "number" ? remotePayment.amount : undefined,
    });

    if (!activation.ok) {
      return NextResponse.json(
        { ok: false, error: activation.error },
        { status: 404 }
      );
    }

    // Security guard: never mint new sessions when replaying an already-processed checkout payload.
    if (!activation.alreadyProcessed) {
      const ctx = attributeRequest(request);
      await createSubscriberSession(activation.subscriber.id, {
        ipAddress: ctx.clientIp,
        userAgent: ctx.userAgent,
      });
    }

    return NextResponse.json({
      ok: true,
      email: activation.subscriber.email,
      planCode: activation.subscriber.planCode,
      currentPeriodEnd: activation.subscriber.currentPeriodEnd
        ? activation.subscriber.currentPeriodEnd.toISOString()
        : null,
    });
  } catch (err) {
    console.error("[api/learning/checkout/verify] Failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not finalize payment right now." },
      { status: 500 }
    );
  }
}
