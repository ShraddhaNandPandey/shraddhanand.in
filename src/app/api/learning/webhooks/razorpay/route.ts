import { NextResponse } from "next/server";
import { db } from "@/lib/adapters/db";
import {
  activateSubscriberFromPayment,
  revokeSubscriberFromRefund,
  verifyRazorpayWebhookSignature,
} from "@/lib/razorpay";

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
      };
    };
    refund?: {
      entity?: {
        payment_id?: string;
        amount?: number;
      };
    };
  };
};

/**
 * POST /api/learning/webhooks/razorpay
 * Authoritative server-to-server Razorpay webhook listener.
 * Handles `payment.captured` (backup activation if browser closes early),
 * `payment.failed`, and `refund.created` / `payment.refunded` (revokes Pro).
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json(
      { ok: false, error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let data: RazorpayWebhookPayload;
  try {
    data = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const event = data.event ?? "";
  const paymentEntity = data.payload?.payment?.entity;
  const refundEntity = data.payload?.refund?.entity;

  try {
    if (event === "payment.captured" && paymentEntity?.order_id && paymentEntity?.id) {
      if (paymentEntity.currency && paymentEntity.currency !== "INR") {
        return NextResponse.json({ ok: false, error: "Unsupported payment currency." }, { status: 422 });
      }
      if (typeof paymentEntity.amount !== "number") {
        return NextResponse.json({ ok: false, error: "Missing captured amount." }, { status: 400 });
      }
      const res = await activateSubscriberFromPayment({
        providerOrderId: paymentEntity.order_id,
        providerPaymentId: paymentEntity.id,
        capturedAmountPaise: paymentEntity.amount,
      });
      if (!res.ok) {
        const retryable = res.error === "Order record not found.";
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: retryable ? 500 : 422 }
        );
      }
    } else if (event === "payment.failed" && paymentEntity?.order_id) {
      await db.learningPayment
        .updateMany({
          where: {
            providerOrderId: paymentEntity.order_id,
            status: "created",
          },
          data: { status: "failed" },
        })
        .catch(() => undefined);
    } else if (
      (event === "refund.created" || event === "payment.refunded") &&
      (refundEntity?.payment_id || paymentEntity?.id || paymentEntity?.order_id)
    ) {
      await revokeSubscriberFromRefund({
        providerPaymentId: refundEntity?.payment_id ?? paymentEntity?.id,
        providerOrderId: paymentEntity?.order_id,
        refundAmountPaise:
          typeof refundEntity?.amount === "number" ? refundEntity.amount : undefined,
      });
    }

    return NextResponse.json({ ok: true, received: event });
  } catch (err) {
    console.error("[api/learning/webhooks/razorpay] Handler failed:", err);
    return NextResponse.json(
      { ok: false, error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
