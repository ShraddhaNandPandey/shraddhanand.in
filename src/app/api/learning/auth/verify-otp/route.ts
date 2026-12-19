import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";
import { verifySubscriberOtp } from "@/lib/learning-auth";

const verifyOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  code: z.string().trim().min(6, "Enter the 6-digit code.").max(12),
});

/**
 * POST /api/learning/auth/verify-otp
 * Verifies a 6-digit OTP and issues an isolated 30-day `shr_sub_session` cookie.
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
    const ipLimit = rateLimit(`learning:otp:verify:ip:${ctx.clientIp}`, 20, 15 * 60_000);
    if (!ipLimit.ok) {
      return NextResponse.json(
        { ok: false, error: "Too many verification attempts. Please wait a few minutes." },
        { status: 429 }
      );
    }
  }

  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 }
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const emailLimit = rateLimit(`learning:otp:verify:email:${normalizedEmail}`, 10, 15 * 60_000);
    if (!emailLimit.ok) {
      return NextResponse.json(
        { ok: false, error: "Too many attempts for this email. Request a new code in 15 minutes." },
        { status: 429 }
      );
    }

    const result = await verifySubscriberOtp(normalizedEmail, parsed.data.code, {
      ipAddress: ctx.clientIp,
      userAgent: ctx.userAgent,
    });

    if (!result.ok) {
      const errorMap: Record<typeof result.reason, string> = {
        invalid_format: "Please enter a valid 6-digit numeric code.",
        expired_or_missing: "That code has expired or was already used. Request a fresh code.",
        too_many_attempts: "Too many incorrect attempts. Please request a new 6-digit code.",
        invalid_code:
          result.remainingAttempts !== undefined
            ? `Incorrect code. ${result.remainingAttempts} ${result.remainingAttempts === 1 ? "attempt" : "attempts"} left.`
            : "Incorrect code. Please check your email and try again.",
        no_active_subscription:
          "Your Pro subscription is no longer active. Please renew to restore access.",
      };
      return NextResponse.json(
        { ok: false, error: errorMap[result.reason] },
        { status: result.reason === "no_active_subscription" ? 403 : 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      email: result.subscriber.email,
      planCode: result.subscriber.planCode,
      currentPeriodEnd: result.subscriber.currentPeriodEnd
        ? result.subscriber.currentPeriodEnd.toISOString()
        : null,
    });
  } catch (err) {
    console.error("[api/learning/auth/verify-otp] Failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not verify code right now." },
      { status: 500 }
    );
  }
}
