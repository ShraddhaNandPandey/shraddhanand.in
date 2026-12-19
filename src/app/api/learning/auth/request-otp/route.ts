import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";
import { requestSubscriberOtp } from "@/lib/learning-auth";

const requestOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
});

/**
 * POST /api/learning/auth/request-otp
 * Sends a 6-digit single-use sign-in OTP to an active Pro subscriber's email.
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
    const ipLimit = rateLimit(`learning:otp:req:ip:${ctx.clientIp}`, 15, 15 * 60_000);
    if (!ipLimit.ok) {
      return NextResponse.json(
        { ok: false, error: "Too many sign-in requests. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }
  }

  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = requestOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid email address." },
        { status: 400 }
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const emailLimit = rateLimit(`learning:otp:req:email:${normalizedEmail}`, 5, 15 * 60_000);
    if (!emailLimit.ok) {
      return NextResponse.json(
        { ok: false, error: "Too many codes sent to this email. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    const result = await requestSubscriberOtp(normalizedEmail);
    if (!result.ok) {
      if (result.reason === "rate_limited") {
        return NextResponse.json(
          {
            ok: false,
            error: "Too many codes requested for this email. Please wait 15 minutes.",
          },
          { status: 429 }
        );
      }
      if (result.reason === "no_active_subscription") {
        return NextResponse.json(
          {
            ok: false,
            code: "no_active_subscription",
            error:
              "No active Pro membership found for this email. Subscribe to unlock Pro access.",
          },
          { status: 403 }
        );
      }
      return NextResponse.json(
        {
          ok: false,
          error: "Could not deliver the sign-in email right now. Please try again shortly.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      delivery: result.delivery,
      ...(result.devCode ? { devCode: result.devCode } : {}),
      message:
        result.delivery === "console"
          ? "6-digit code generated in local dev mode (Resend not configured yet)."
          : "6-digit sign-in code sent to your email. Valid for 10 minutes.",
    });
  } catch (err) {
    console.error("[api/learning/auth/request-otp] Failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not send sign-in code right now." },
      { status: 500 }
    );
  }
}
