/**
 * AD-05 request-context — trusted-proxy attribution, host allowlist and
 * redirect safety. Central module; every consumer of forwarded headers,
 * absolute URLs or redirects MUST go through here.
 *
 * Invariants:
 * - Forwarded headers (X-Forwarded-For / X-Forwarded-Proto / X-Forwarded-Host,
 *   and the raw Host) are NEVER trusted merely because they exist. Trust is
 *   decided exclusively by TRUSTED_PROXY_MODE topology configuration:
 *     gateway  — single external ingress (sandbox reality) terminates TLS and
 *                proxies to the app; forwarded headers are consulted.
 *     platform — the platform (Vercel) owns/rewrites forwarded headers.
 *     cidr     — forwarded headers consulted only when the actual connection
 *                source address is inside TRUSTED_PROXY_CIDRS.
 *     none     — app directly exposed; forwarded headers never honored.
 * - If a request cannot be attributed to the trusted proxy, forwarded headers
 *   are ignored for that request and absolute URLs are built from the
 *   configured origin (NEXT_PUBLIC_SITE_URL) instead.
 * - Every hostname used for redirects, cookies, canonicals or any absolute
 *   URL is validated against the configured-origin allowlist; non-allowlisted
 *   hosts are never echoed.
 * - Redirects are relative wherever possible; `//host` protocol-relative
 *   targets are rejected; backslashes are rejected.
 * - The `Secure` cookie attribute is set unconditionally (all browser access
 *   is HTTPS through the gateway or the production platform).
 */

export type TrustedProxyMode = "gateway" | "platform" | "cidr" | "none";

export type RequestContext = {
  /** Client IP when attribution succeeded; null otherwise. */
  clientIp: string | null;
  /** True when forwarded headers were attributable to the trusted proxy. */
  attributed: boolean;
  mode: TrustedProxyMode;
  userAgent: string | null;
};

function configuredOrigin(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}

export function configuredOriginUrl(): URL {
  return new URL(configuredOrigin());
}

export function trustedProxyMode(): TrustedProxyMode {
  const raw = (process.env.TRUSTED_PROXY_MODE || "gateway").toLowerCase();
  return raw === "platform" || raw === "cidr" || raw === "none" ? (raw as TrustedProxyMode) : "gateway";
}

export function allowedExtraHosts(): string[] {
  return (process.env.ALLOWED_EXTRA_HOSTS || "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
}

/** Hostname allowlist: configured origin host + explicitly allowed extras. */
export function isHostAllowed(host: string | null | undefined): boolean {
  if (!host) return false;
  const normalized = host.toLowerCase().trim().replace(/:\d+$/, "");
  if (!normalized) return false;
  const originHost = configuredOriginUrl().hostname.toLowerCase();
  if (normalized === originHost) return true;
  if (allowedExtraHosts().includes(normalized)) return true;
  // Development conveniences only when running under `next dev`
  if (process.env.NODE_ENV !== "production") {
    if (normalized === "localhost" || normalized === "127.0.0.1" || normalized === "0.0.0.0") return true;
  }
  return false;
}

/**
 * Connection source address for CIDR attribution. The Next.js route-handler
 * runtime does not expose the socket address, so handlers pass what the
 * deployment adapter provides (unset in the sandbox — fail-closed).
 */
type SocketAddressProvider = () => string | null;
const socketProvider: SocketAddressProvider = () => process.env.__CONNECTION_SOURCE_ADDR ?? null;

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let out = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    out = (out << 8) | n;
  }
  return out >>> 0;
}

/** True when `addr` falls inside any of the comma-separated CIDR ranges (IPv4). */
export function isIpInCidrs(addr: string, cidrs: string): boolean {
  const ipInt = ipv4ToInt(addr.trim());
  if (ipInt === null) return false;
  for (const cidr of cidrs.split(",")) {
    const [range, bitsRaw, extra] = cidr.trim().split("/");
    if (extra !== undefined) continue;
    const rangeInt = ipv4ToInt(range);
    if (bitsRaw !== undefined && !/^\d{1,2}$/.test(bitsRaw)) continue;
    const bits = bitsRaw === undefined ? 32 : Number(bitsRaw);
    if (rangeInt === null || !Number.isInteger(bits) || bits < 0 || bits > 32) continue;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    if ((ipInt & mask) === (rangeInt & mask)) return true;
  }
  return false;
}

/** First forwarded-for entry per standard append semantics (client first). */
function firstForwardedFor(header: string | null): string | null {
  if (!header) return null;
  const first = header.split(",")[0]?.trim();
  return first || null;
}

function lastForwardedFor(header: string | null): string | null {
  if (!header) return null;
  const parts = header.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : null;
}

function forwardedIp(request: Request): string | null {
  const xff = request.headers.get("x-forwarded-for");
  // The platform gateway APPENDS the real client address to any client-supplied
  // chain (empirically recorded in the Phase 4 report); the last entry is the
  // address the gateway observed.
  const strategy = (process.env.TRUSTED_PROXY_XFF_STRATEGY || "last").toLowerCase();
  return strategy === "first" ? firstForwardedFor(xff) : lastForwardedFor(xff);
}

/**
 * Attribute the request to the trusted proxy under the active mode.
 * Fail-closed: when attribution cannot be established, forwarded headers are
 * ignored (`attributed: false`, `clientIp: null`).
 */
export function attributeRequest(request: Request): RequestContext {
  const mode = trustedProxyMode();
  const userAgent = request.headers.get("user-agent");
  const host = request.headers.get("host");

  if (mode === "gateway" || mode === "platform") {
    // Structural trust: exactly one ingress terminates TLS and proxies to the
    // app; the app is not independently reachable from outside. The Host is
    // still validated against the allowlist before any use.
    const attributed = host ? isHostAllowed(host) : false;
    return {
      clientIp: attributed ? forwardedIp(request) : null,
      attributed,
      mode,
      userAgent,
    };
  }

  if (mode === "cidr") {
    const cidrs = process.env.TRUSTED_PROXY_CIDRS || "";
    const addr = socketProvider();
    const trusted = Boolean(addr) && Boolean(cidrs) && isIpInCidrs(addr as string, cidrs);
    return {
      clientIp: trusted ? forwardedIp(request) : null,
      attributed: trusted,
      mode,
      userAgent,
    };
  }

  // mode === "none" — app directly exposed; forwarded headers never honored.
  return { clientIp: null, attributed: false, mode, userAgent };
}

/** Absolute URL for any in-app path — ALWAYS built from the configured origin, never from request headers. */
export function absoluteUrl(path: string): string {
  const origin = configuredOrigin().replace(/\/$/, "");
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Validate a redirect target. Returns the target only when it is a safe
 * relative path or an absolute URL whose host is allowlisted; otherwise the
 * fallback (default "/") is returned. Protocol-relative ("//evil") and
 * backslash tricks are rejected.
 */
export function safeRedirectTarget(target: unknown, fallback = "/"): string {
  if (typeof target !== "string") return fallback;
  const t = target.trim();
  if (!t) return fallback;
  if (t.includes("\\") || t.includes("..")) return fallback;
  if (t.startsWith("/") && !t.startsWith("//")) return t;
  try {
    const url = new URL(t);
    if (
      isHostAllowed(url.host) &&
      url.pathname.startsWith("/") &&
      !url.pathname.startsWith("//")
    ) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
  } catch {
    // not absolute — fall through
  }
  return fallback;
}

function isOriginAllowed(url: URL): boolean {
  const expected = configuredOriginUrl();
  if (url.origin === expected.origin) return true;
  if (process.env.NODE_ENV !== "production") {
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "0.0.0.0")
    ) {
      return true;
    }
  }
  if (url.protocol === expected.protocol && isHostAllowed(url.hostname)) {
    return url.port === expected.port;
  }
  return false;
}

/**
 * CSRF/Origin assertion for mutating requests: fails closed unless either
 * an allowlisted Origin/Referer matches or `Sec-Fetch-Site` gives a positive
 * same-origin / user-initiated navigation signal.
 */
export function assertTrustedOrigin(request: Request): { ok: boolean; reason?: string } {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return { ok: false, reason: "Cross-site request rejected" };
  }
  const origin = request.headers.get("origin") ?? request.headers.get("referer");
  if (!origin) {
    if (secFetchSite === "same-origin" || secFetchSite === "same-site" || secFetchSite === "none") {
      return { ok: true };
    }
    return { ok: false, reason: "Missing origin headers" };
  }
  try {
    const url = new URL(origin);
    if (isOriginAllowed(url)) return { ok: true };
    return { ok: false, reason: "Untrusted origin" };
  } catch {
    return { ok: false, reason: "Malformed origin" };
  }
}

/** Serialized-safe request context for audit rows (never stores secrets). */
export function requestContextForAudit(request: Request): string {
  const ctx = attributeRequest(request);
  return JSON.stringify({
    clientIp: ctx.clientIp,
    attributed: ctx.attributed,
    proxyMode: ctx.mode,
    userAgent: ctx.userAgent?.slice(0, 300) ?? null,
  });
}
