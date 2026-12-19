import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Content-Security-Policy (v2 §11) — Phase 6 delivery of the header that
 * Phase 2 deferred ("CSP is tightened at the Phase 6 production pass").
 *
 * Two profiles:
 * - Dev (this sandbox): Turbopack HMR requires 'unsafe-eval'; Tailwind v4
 *   injects <style> tags and React dev hydration uses inline bootstrap
 *   scripts, so 'unsafe-inline' stays on script-src/style-src.
 * - Production: 'unsafe-eval' is dropped (no HMR). 'unsafe-inline' remains
 *   on script-src because App Router streams inline flight-data bootstrap
 *   scripts; it still blocks every THIRD-PARTY script source (the primary
 *   XSS vector). A nonce + 'strict-dynamic' profile is deferred to the
 *   Phase 7 Preview deployment, where a real production build can verify it
 *   end-to-end (recorded in PRODUCTION-READINESS-CHECKLIST.md).
 *
 * Client-side connect surface is same-origin only: AI streaming (SSE),
 * contact submissions, analytics collection and media all run on /api/*.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self'",
  "frame-src 'self' https://www.vrundora.com https://vrundora.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  ...(process.env.VERCEL ? {} : { output: "standalone" }),
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async headers() {
    return [
      {
        // Security headers (v2 §11). SAMEORIGIN (not DENY) so the platform
        // preview panel can embed the site — the preview requirement of the
        // Phase 4 authorization (iframe login check).
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: csp },
          // HSTS is inert over plain HTTP (dev) and enforced by browsers in
          // production HTTPS. No `preload` — that is an owner decision at
          // domain launch (documented in docs/security-and-operational-limitations.md).
          ...(isProd
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
            : []),
        ],
      },
      {
        // Admin responses are never framed by third parties nor cached.
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, must-revalidate" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
