import { NextResponse, type NextRequest } from "next/server";
import { absoluteUrl } from "@/lib/adapters/request-context";

/**
 * Admin edge guard (AD-05) — runs BEFORE any render, so unauthenticated
 * requests receive a real HTTP 307 and guarded payloads never stream.
 *
 * The middleware verifies the session cookie's HMAC signature and expiry
 * (the token embeds both). It is a fast pre-render gate, NOT the
 * authorization mechanism: every admin server action and route handler
 * still calls requireAdmin(), and the (protected) layout validates the
 * session against the database (revocation, isActive) on every render.
 */

const SESSION_COOKIE = "shr_session";
// Must stay identical to DEV_FALLBACK_SECRET in src/lib/adapters/auth.ts.
const DEV_FALLBACK_SECRET = "insecure-dev-secret-change-me-0123456789abcdef";

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  // Fail closed in production (Phase 6 security pass): an unset or short
  // AUTH_SECRET must never fall back to a value an attacker could know from
  // source. Every admin cookie then fails the signature check and the DB
  // layer (the real root of trust) rejects anyway. The static string below
  // is a DEV-ONLY convenience so local flows work without configuration; it
  // is never used when NODE_ENV is production.
  if (process.env.NODE_ENV === "production") return "";
  return DEV_FALLBACK_SECRET;
}

function loginRedirectUrl(pathname: string, search: string): URL {
  const url = new URL(absoluteUrl("/admin/login"));
  url.searchParams.set("next", `${pathname}${search}`);
  return url;
}

function clearCookieAttributes(): {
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
  return { httpOnly: true, secure, sameSite, path: "/", maxAge: 0 };
}

const encoder = new TextEncoder();

async function hmac(token: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(token));
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Public admin surfaces — never gated.
  if (pathname === "/admin/login" || pathname.startsWith("/admin/setup")) {
    return NextResponse.next();
  }

  const cookieValue = request.cookies.get(SESSION_COOKIE)?.value;
  if (!cookieValue) {
    return NextResponse.redirect(loginRedirectUrl(pathname, search));
  }

  const idx = cookieValue.lastIndexOf(".");
  const token = idx > 0 ? cookieValue.slice(0, idx) : "";
  const signature = idx > 0 ? cookieValue.slice(idx + 1) : "";
  let valid = false;
  if (token && getSecret()) {  // empty secret = production fail-closed: nothing validates
    try {
      valid = constantTimeEqual(signature, await hmac(token));
      if (valid) {
        const payload = JSON.parse(atob(token.replace(/-/g, "+").replace(/_/g, "/"))) as { sid?: string; exp?: number };
        if (!payload.sid || typeof payload.exp !== "number" || payload.exp <= Date.now()) valid = false;
      }
    } catch {
      valid = false;
    }
  }

  if (!valid) {
    const response = NextResponse.redirect(loginRedirectUrl(pathname, search));
    response.cookies.set(SESSION_COOKIE, "", clearCookieAttributes());
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
