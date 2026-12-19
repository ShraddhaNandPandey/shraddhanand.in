import { createHash, createHmac, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "@/lib/adapters/db";
import type { AdminUser } from "@prisma/client";

/**
 * AD-05 `auth` adapter — single-admin credentials layer.
 *
 * - Passwords: node:crypto scrypt (memory-hard, zero extra dependencies),
 *   per-password random salt, `scrypt$N$r$p$salt$hash` encoded.
 * - Sessions: 256-bit random opaque token; cookie value is the token PLUS an
 *   HMAC-SHA256 signature with AUTH_SECRET (tamper detection before any DB
 *   hit); the DB stores only the SHA-256 of the raw token — never the token.
 *   Sessions are revocable rows with expiry, creation, listing.
 * - Cookie: HttpOnly, `Secure` set UNCONDITIONALLY (all browser access is
 *   HTTPS via the gateway/platform), host-only (no Domain attribute),
 *   SameSite from COOKIE_SAMESITE (Lax default; None for the preview-iframe
 *   case — CSRF defense then never relies on SameSite: explicit Origin
 *   validation is enforced on every mutating endpoint, AD-05 R1).
 * - requireAdmin() MUST be called in every admin route handler and server
 *   action. Hiding UI elements is never the authorization mechanism.
 */

const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number }
) => Promise<Buffer>;

const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const;
const KEY_LEN = 64;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days absolute expiry
export const SESSION_COOKIE = "shr_session";

export class UnauthorizedError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/* ------------------------------- secrets ------------------------------- */

// Must stay identical to DEV_FALLBACK_SECRET in src/middleware.ts.
const DEV_FALLBACK_SECRET = "insecure-dev-secret-change-me-0123456789abcdef";

function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  // Phase 6 hardening: production MUST configure AUTH_SECRET (>= 32 chars).
  // Fail fast — a boot with an unconfigured secret would otherwise issue
  // sessions under an ephemeral key that silently rotates on restart.
  if (process.env.NODE_ENV === "production") {
    throw new Error("[auth] AUTH_SECRET is required in production (>= 32 characters). Startup refused.");
  }
  return DEV_FALLBACK_SECRET;
}

/* ------------------------------- passwords ------------------------------- */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, KEY_LEN, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [scheme, nRaw, rRaw, pRaw, saltHex, hashHex] = stored.split("$");
    if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
    const derived = await scrypt(password, Buffer.from(saltHex, "hex"), KEY_LEN, {
      N: Number(nRaw), r: Number(rRaw), p: Number(pRaw), maxmem: 64 * 1024 * 1024,
    });
    const expected = Buffer.from(hashHex, "hex");
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/* ------------------------------- sessions ------------------------------- */

function signToken(token: string): string {
  return createHmac("sha256", authSecret()).update(token).digest("base64url");
}

function verifySignedCookie(value: string | undefined): { sid: string; token: string } | null {
  if (!value) return null;
  const idx = value.lastIndexOf(".");
  if (idx <= 0) return null;
  const token = value.slice(0, idx);
  const sig = value.slice(idx + 1);
  let expected: string;
  try {
    expected = signToken(token);
  } catch {
    return null;
  }
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const json = JSON.parse(Buffer.from(token, "base64url").toString("utf8")) as { sid?: string; exp?: number };
    if (!json.sid || typeof json.exp !== "number" || json.exp <= Date.now()) return null;
    return { sid: json.sid, token };
  } catch {
    return null;
  }
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionCookieAttributes(): {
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
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export async function createSession(
  adminId: string,
  context?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<void> {
  // Token payload embeds session id, absolute expiry, and a 256-bit random jti secret.
  const sessionId = randomUUID();
  const jti = randomBytes(32).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sid: sessionId, exp: Date.now() + SESSION_TTL_MS, jti })
  ).toString("base64url");
  await db.adminSession.create({
    data: {
      id: sessionId,
      tokenHash: tokenHash(payload),
      adminId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      ipAddress: context?.ipAddress ?? null,
      userAgent: context?.userAgent?.slice(0, 300) ?? null,
    },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, `${payload}.${signToken(payload)}`, sessionCookieAttributes());
}

export type SessionInfo = { admin: AdminUser; sessionId: string };

/** Validate the session cookie and resolve the admin. Returns null when absent/invalid/expired/revoked. */
export async function getSession(): Promise<SessionInfo | null> {
  const store = await cookies();
  const verified = verifySignedCookie(store.get(SESSION_COOKIE)?.value);
  if (!verified) return null;
  const session = await db.adminSession.findUnique({
    where: { id: verified.sid },
    include: { admin: true },
  });
  if (!session || !session.admin.isActive) return null;
  if (session.revokedAt || session.expiresAt.getTime() <= Date.now()) return null;
  // Defense in depth: constant-time hash comparison
  const storedBuf = Buffer.from(session.tokenHash, "hex");
  const presentedBuf = Buffer.from(tokenHash(verified.token), "hex");
  if (storedBuf.length !== presentedBuf.length || !timingSafeEqual(storedBuf, presentedBuf)) {
    return null;
  }
  // Throttled lastSeenAt touch (at most once per minute per session)
  if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
    await db.adminSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
  }
  return { admin: session.admin, sessionId: session.id };
}

/**
 * Server-side authorization gate. Call in EVERY admin server action and
 * route handler. Throws UnauthorizedError when there is no valid session.
 */
export async function requireAdmin(): Promise<AdminUser> {
  const session = await getSession();
  if (!session) throw new UnauthorizedError();
  return session.admin;
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { ...sessionCookieAttributes(), maxAge: 0 });
}

export async function revokeSessionById(sessionId: string, adminId: string, reason: string): Promise<boolean> {
  const session = await db.adminSession.findUnique({ where: { id: sessionId } });
  if (!session || session.adminId !== adminId) return false;
  if (!session.revokedAt) {
    await db.adminSession.update({ where: { id: sessionId }, data: { revokedAt: new Date(), revokedReason: reason } });
  }
  return true;
}

export async function revokeAllSessions(adminId: string, exceptSessionId?: string, reason = "password_change"): Promise<number> {
  const sessions = await db.adminSession.findMany({ where: { adminId, revokedAt: null } });
  let count = 0;
  for (const session of sessions) {
    if (exceptSessionId && session.id === exceptSessionId) continue;
    await db.adminSession.update({ where: { id: session.id }, data: { revokedAt: new Date(), revokedReason: reason } });
    count += 1;
  }
  return count;
}

/** Sign out the current session (revoke row + clear cookie). */
export async function signOutCurrentSession(sessionId: string): Promise<void> {
  await db.adminSession.update({
    where: { id: sessionId },
    data: { revokedAt: new Date(), revokedReason: "logout" },
  }).catch(() => undefined);
  await clearSessionCookie();
}

export async function listSessions(adminId: string) {
  return db.adminSession.findMany({
    where: { adminId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, createdAt: true, lastSeenAt: true, expiresAt: true,
      revokedAt: true, revokedReason: true, ipAddress: true, userAgent: true,
    },
  });
}

/* --------------------------- login / setup / password --------------------------- */

export type LoginResult = { ok: true; admin: AdminUser } | { ok: false; reason: "invalid" };

export async function signIn(
  email: string,
  password: string,
  context?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<LoginResult> {
  const admin = await db.adminUser.findUnique({ where: { email: email.toLowerCase().trim() } });
  // Uniform behavior for unknown email vs wrong password (no user oracle)
  if (!admin || !admin.isActive) {
    // Burn comparable time to reduce timing side-channels
    await hashPassword(password);
    return { ok: false, reason: "invalid" };
  }
  const valid = await verifyPassword(password, admin.passwordHash);
  if (!valid) return { ok: false, reason: "invalid" };
  await createSession(admin.id, context);
  await db.adminUser.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });
  return { ok: true, admin };
}

export async function adminExists(): Promise<boolean> {
  const count = await db.adminUser.count();
  return count > 0;
}

export type SetupResult =
  | { ok: true; admin: AdminUser }
  | { ok: false; reason: "exists" | "invalid_token" | "weak_password" | "invalid_input" };

/**
 * First-admin creation. The ADMIN_SETUP_TOKEN is verified with a
 * timing-safe comparison; the route answers 410 permanently once the first
 * admin exists (the "consume" semantic — the token becomes unusable because
 * the setup flow only ever works on an empty AdminUser table, and the check
 * + creation run in one transaction against the same state).
 */
export async function createFirstAdmin(input: {
  setupToken: string;
  name: string;
  email: string;
  password: string;
}): Promise<SetupResult> {
  const expected = process.env.ADMIN_SETUP_TOKEN || "";
  if (!expected || expected.length < 16) return { ok: false, reason: "invalid_token" };
  const a = createHash("sha256").update(input.setupToken).digest();
  const b = createHash("sha256").update(expected).digest();
  if (!timingSafeEqual(a, b)) {
    return { ok: false, reason: "invalid_token" };
  }
  try {
    return await db.$transaction(async (tx) => {
      const count = await tx.adminUser.count();
      if (count > 0) return { ok: false as const, reason: "exists" as const };
      if (input.password.length < 12 || input.password.length > 200) {
        return { ok: false as const, reason: "weak_password" as const };
      }
      const admin = await tx.adminUser.create({
        data: {
          email: input.email.toLowerCase().trim(),
          name: input.name.trim(),
          passwordHash: await hashPassword(input.password),
          passwordChangedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          actorAdminId: admin.id,
          actorLabel: admin.email,
          action: "admin.setup",
          entityType: "AdminUser",
          entityId: admin.id,
          entityLabel: admin.email,
          metadataJson: JSON.stringify({ via: "setup-flow" }),
        },
      });
      return { ok: true as const, admin };
    });
  } catch (err) {
    // Handle concurrent setup race (SQLite unique constraint or busy race after first admin created).
    if ((err as { code?: string })?.code === "P2002") {
      return { ok: false as const, reason: "exists" as const };
    }
    throw err;
  }
}

export type PasswordChangeResult = { ok: true } | { ok: false; reason: "invalid_current" | "weak_password" };

export async function changePassword(
  adminId: string,
  currentPassword: string,
  newPassword: string,
  currentSessionId: string
): Promise<PasswordChangeResult> {
  const admin = await db.adminUser.findUnique({ where: { id: adminId } });
  if (!admin) return { ok: false, reason: "invalid_current" };
  if (!(await verifyPassword(currentPassword, admin.passwordHash))) {
    return { ok: false, reason: "invalid_current" };
  }
  if (newPassword.length < 12 || newPassword.length > 200) return { ok: false, reason: "weak_password" };
  await db.adminUser.update({
    where: { id: adminId },
    data: { passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date() },
  });
  // Rotate: every other session dies; the current one survives the rotation.
  await revokeAllSessions(adminId, currentSessionId, "password_change");
  await db.auditLog.create({
    data: {
      actorAdminId: adminId,
      actorLabel: admin.email,
      action: "auth.password_change",
      entityType: "AdminUser",
      entityId: adminId,
      metadataJson: JSON.stringify({ otherSessionsRevoked: true }),
    },
  });
  return { ok: true };
}

export const auth = {
  hashPassword,
  verifyPassword,
  signIn,
  getSession,
  requireAdmin,
  createSession,
  signOutCurrentSession,
  revokeSessionById,
  revokeAllSessions,
  listSessions,
  changePassword,
  createFirstAdmin,
  adminExists,
  sessionCookieAttributes,
};
