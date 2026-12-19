import {
  createHash,
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/adapters/db";
import { email as emailAdapter } from "@/lib/adapters/email";
import type { LearningSubscriber } from "@prisma/client";

/**
 * Daily Learning Paid Subscriber Auth — Passwordless Email OTP + Isolated Sessions.
 *
 * Security invariants:
 * - Cookie name `shr_sub_session` is strictly isolated from Admin `shr_session`.
 * - HMAC key is domain-separated (`learning-sub:${AUTH_SECRET}`) so subscriber
 *   and admin cookies can never cross-verify.
 * - OTP codes are 6-digit CSPRNG values, stored ONLY as keyed HMAC-SHA256 hashes,
 *   single-use, expire in 10 minutes, and lock out after 5 wrong guesses.
 * - Sessions last 30 days and are capped to 3 concurrent devices per subscriber
 *   (oldest session is auto-revoked when a 4th device signs in).
 */

export const SUBSCRIBER_SESSION_COOKIE = "shr_sub_session";
const SUBSCRIBER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_MAX_ATTEMPTS = 5;
const MAX_CONCURRENT_DEVICES = 3;

const DEV_FALLBACK_SECRET = "insecure-dev-secret-change-me-0123456789abcdef";

function subSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 32) return `learning-sub:${secret}`;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "[learning-auth] AUTH_SECRET is required in production (>= 32 characters)."
    );
  }
  return `learning-sub:${DEV_FALLBACK_SECRET}`;
}

function signPayload(payload: string): string {
  return createHmac("sha256", subSecret()).update(payload).digest("base64url");
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function hashOtpCode(normalizedEmail: string, code: string): string {
  return createHmac("sha256", subSecret())
    .update(`otp:${normalizedEmail}:${code}`)
    .digest("hex");
}

function safeEqualHex(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, "utf8");
  const b = Buffer.from(bHex, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function subscriberCookieAttributes(): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax" | "strict" | "none";
  path: string;
  maxAge: number;
} {
  const raw = (process.env.COOKIE_SAMESITE || "lax").toLowerCase();
  const sameSite = raw === "none" ? "none" : raw === "strict" ? "strict" : "lax";
  const secure =
    process.env.NODE_ENV === "production" ||
    sameSite === "none" ||
    Boolean(process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://"));
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    maxAge: Math.floor(SUBSCRIBER_SESSION_TTL_MS / 1000),
  };
}

function verifySignedSubCookie(
  value: string | undefined
): { sid: string; token: string } | null {
  if (!value) return null;
  const idx = value.lastIndexOf(".");
  if (idx <= 0) return null;
  const token = value.slice(0, idx);
  const sig = value.slice(idx + 1);
  const expected = signPayload(token);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const json = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as {
      sid?: string;
      exp?: number;
      scope?: string;
    };
    if (
      json.scope !== "learning_sub" ||
      !json.sid ||
      typeof json.exp !== "number" ||
      json.exp <= Date.now()
    ) {
      return null;
    }
    return { sid: json.sid, token };
  } catch {
    return null;
  }
}

/** True iff the subscriber currently holds an active, unexpired Pro entitlement. */
export function isSubscriberActive(
  sub: Pick<LearningSubscriber, "status" | "currentPeriodEnd"> | null | undefined
): boolean {
  if (!sub) return false;
  if (sub.status !== "active") return false;
  if (sub.currentPeriodEnd && sub.currentPeriodEnd.getTime() <= Date.now()) {
    return false;
  }
  return true;
}

/* ----------------------------- Sessions ----------------------------- */

export async function createSubscriberSession(
  subscriberId: string,
  context?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<void> {
  const now = new Date();
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + SUBSCRIBER_SESSION_TTL_MS);
  const payload = Buffer.from(
    JSON.stringify({
      scope: "learning_sub",
      sid: sessionId,
      exp: expiresAt.getTime(),
    })
  ).toString("base64url");

  await db.$transaction(async (tx) => {
    const activeSessions = await tx.learningSubscriberSession.findMany({
      where: {
        subscriberId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    // Enforce concurrent device cap (max 3 devices) — revoke oldest sessions first
    if (activeSessions.length >= MAX_CONCURRENT_DEVICES) {
      const toRevoke = activeSessions.slice(
        0,
        activeSessions.length - MAX_CONCURRENT_DEVICES + 1
      );
      await tx.learningSubscriberSession.updateMany({
        where: { id: { in: toRevoke.map((s) => s.id) } },
        data: { revokedAt: now, revokedReason: "device_limit" },
      });
    }

    await tx.learningSubscriberSession.create({
      data: {
        id: sessionId,
        tokenHash: sha256(payload),
        subscriberId,
        expiresAt,
        ipAddress: context?.ipAddress ?? null,
        userAgent: context?.userAgent?.slice(0, 300) ?? null,
      },
    });
  });

  await db.learningSubscriber
    .update({
      where: { id: subscriberId },
      data: { lastLoginAt: now },
    })
    .catch(() => undefined);

  const store = await cookies();
  store.set(
    SUBSCRIBER_SESSION_COOKIE,
    `${payload}.${signPayload(payload)}`,
    subscriberCookieAttributes()
  );
}

export type SubscriberSessionInfo = {
  subscriber: LearningSubscriber;
  sessionId: string;
};

/**
 * Resolves the current paid subscriber session from the `shr_sub_session` cookie.
 * Returns null when missing, invalid, expired, revoked, or subscription lapsed.
 */
export async function getSubscriberSession(): Promise<SubscriberSessionInfo | null> {
  try {
    const store = await cookies();
    const verified = verifySignedSubCookie(
      store.get(SUBSCRIBER_SESSION_COOKIE)?.value
    );
    if (!verified) return null;

    const session = await db.learningSubscriberSession.findUnique({
      where: { id: verified.sid },
      include: { subscriber: true },
    });

    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    if (!safeEqualHex(session.tokenHash, sha256(verified.token))) {
      return null;
    }
    if (!isSubscriberActive(session.subscriber)) {
      return null;
    }

    if (Date.now() - session.lastSeenAt.getTime() > 5 * 60_000) {
      await db.learningSubscriberSession
        .update({
          where: { id: session.id },
          data: { lastSeenAt: new Date() },
        })
        .catch(() => undefined);
    }

    return { subscriber: session.subscriber, sessionId: session.id };
  } catch {
    return null;
  }
}

export async function clearSubscriberSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SUBSCRIBER_SESSION_COOKIE, "", {
    ...subscriberCookieAttributes(),
    maxAge: 0,
  });
}

export async function signOutSubscriberSession(): Promise<void> {
  try {
    const store = await cookies();
    const verified = verifySignedSubCookie(
      store.get(SUBSCRIBER_SESSION_COOKIE)?.value
    );
    if (verified) {
      await db.learningSubscriberSession
        .update({
          where: { id: verified.sid },
          data: { revokedAt: new Date(), revokedReason: "logout" },
        })
        .catch(() => undefined);
    }
  } finally {
    await clearSubscriberSessionCookie();
  }
}

export async function revokeAllSubscriberSessions(
  subscriberId: string,
  reason = "entitlement_revoked"
): Promise<void> {
  await db.learningSubscriberSession.updateMany({
    where: { subscriberId, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
}

/* ----------------------------- Email OTP ----------------------------- */

export type RequestOtpResult =
  | { ok: true; delivery: "resend" | "console"; devCode?: string }
  | { ok: false; reason: "no_active_subscription" | "rate_limited" | "delivery_failed" };

export async function requestSubscriberOtp(rawEmail: string): Promise<RequestOtpResult> {
  const normalizedEmail = rawEmail.trim().toLowerCase();
  const subscriber = await db.learningSubscriber.findUnique({
    where: { email: normalizedEmail },
  });

  if (!isSubscriberActive(subscriber)) {
    return { ok: false, reason: "no_active_subscription" };
  }

  const now = new Date();
  // Durable DB-backed rate limit (serverless-safe): max 5 OTPs per email per 15 mins
  const fifteenMinsAgo = new Date(now.getTime() - 15 * 60_000);
  const recentCount = await db.learningOtp.count({
    where: {
      email: normalizedEmail,
      createdAt: { gte: fifteenMinsAgo },
    },
  });
  if (recentCount >= 5) {
    return { ok: false, reason: "rate_limited" };
  }
  // Invalidate older unused codes for this email so only the newest OTP works
  await db.learningOtp.updateMany({
    where: { email: normalizedEmail, usedAt: null },
    data: { usedAt: now },
  });

  const code = String(randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  const createdOtp = await db.learningOtp.create({
    data: {
      email: normalizedEmail,
      codeHash: hashOtpCode(normalizedEmail, code),
      expiresAt,
    },
  });

  const sent = await emailAdapter.send("learning-otp", {
    to: normalizedEmail,
    subject: `${code} is your Daily Learning Pro sign-in code`,
    lines: [
      `Your 6-digit sign-in code is: ${code}`,
      "",
      "Enter this code on the Daily Learning page to unlock all Pro breakdowns.",
      "This code expires in 10 minutes and can only be used once.",
      "",
      "If you did not request this sign-in, you can safely ignore this email.",
    ],
  });

  if (sent.status === "failed") {
    await db.learningOtp
      .update({
        where: { id: createdOtp.id },
        data: { usedAt: now },
      })
      .catch(() => undefined);
    return { ok: false, reason: "delivery_failed" };
  }

  const delivery = sent.status === "sent" ? "resend" : "console";
  const isLocalConsoleDev =
    process.env.NODE_ENV !== "production" && delivery === "console";

  if (isLocalConsoleDev) {
    console.log(`\n>>> [DAILY LEARNING OTP] ${normalizedEmail} => ${code} <<<\n`);
  }

  return {
    ok: true,
    delivery,
    ...(isLocalConsoleDev ? { devCode: code } : {}),
  };
}

export type VerifyOtpResult =
  | { ok: true; subscriber: LearningSubscriber }
  | {
      ok: false;
      reason:
        | "invalid_format"
        | "expired_or_missing"
        | "too_many_attempts"
        | "invalid_code"
        | "no_active_subscription";
      remainingAttempts?: number;
    };

export async function verifySubscriberOtp(
  rawEmail: string,
  rawCode: string,
  context?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<VerifyOtpResult> {
  const normalizedEmail = rawEmail.trim().toLowerCase();
  const code = rawCode.replace(/[\s-]+/g, "");
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, reason: "invalid_format" };
  }

  const now = new Date();
  const expectedHash = hashOtpCode(normalizedEmail, code);

  const txResult = await db.$transaction(async (tx) => {
    const otp = await tx.learningOtp.findFirst({
      where: {
        email: normalizedEmail,
        usedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otp) {
      return { ok: false as const, reason: "expired_or_missing" as const };
    }

    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      await tx.learningOtp.update({
        where: { id: otp.id },
        data: { usedAt: now },
      });
      return { ok: false as const, reason: "too_many_attempts" as const };
    }

    if (!safeEqualHex(otp.codeHash, expectedHash)) {
      const updated = await tx.learningOtp.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      if (updated.attempts >= OTP_MAX_ATTEMPTS) {
        await tx.learningOtp.update({
          where: { id: otp.id },
          data: { usedAt: now },
        });
        return { ok: false as const, reason: "too_many_attempts" as const };
      }
      return {
        ok: false as const,
        reason: "invalid_code" as const,
        remainingAttempts: Math.max(0, OTP_MAX_ATTEMPTS - updated.attempts),
      };
    }

    const subscriber = await tx.learningSubscriber.findUnique({
      where: { email: normalizedEmail },
    });
    if (!isSubscriberActive(subscriber) || !subscriber) {
      return { ok: false as const, reason: "no_active_subscription" as const };
    }

    const consumed = await tx.learningOtp.updateMany({
      where: {
        id: otp.id,
        usedAt: null,
        attempts: { lt: OTP_MAX_ATTEMPTS },
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });
    if (consumed.count !== 1) {
      return { ok: false as const, reason: "expired_or_missing" as const };
    }

    return { ok: true as const, subscriber };
  });

  if (!txResult.ok) {
    return txResult;
  }

  await createSubscriberSession(txResult.subscriber.id, context);
  return { ok: true, subscriber: txResult.subscriber };
}
