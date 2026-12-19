/// <reference types="bun-types" />
import { describe, expect, test } from "bun:test";
import {
  assertTrustedOrigin,
  attributeRequest,
  absoluteUrl,
  isHostAllowed,
  isIpInCidrs,
  safeRedirectTarget,
  trustedProxyMode,
} from "../src/lib/adapters/request-context";

/**
 * AD-05 verification — trusted-proxy attribution, host allowlist, redirect
 * safety, Origin validation. These are the security-critical invariants.
 */

const ORIGIN = "http://localhost:3000";

function withEnv(env: Record<string, string | undefined>, fn: () => void | Promise<void>): Promise<void> | void {
  const saved: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

function requestFrom(headers: Record<string, string>, url = "http://target.example.com/api/x"): Request {
  return new Request(url, { headers, method: "POST" });
}

describe("host allowlist", () => {
  test("configured origin host allowed", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN }, () => {
      expect(isHostAllowed("localhost:3000")).toBe(true);
      expect(isHostAllowed("localhost")).toBe(true);
    });
  });

  test("non-allowlisted host rejected — never echoed", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN }, () => {
      expect(isHostAllowed("evil.example.com")).toBe(false);
      expect(isHostAllowed("attacker.localhost")).toBe(false);
    });
  });

  test("extra hosts honored only when configured", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN, ALLOWED_EXTRA_HOSTS: "preview-gw.example.org" }, () => {
      expect(isHostAllowed("preview-gw.example.org")).toBe(true);
      expect(isHostAllowed("preview2-gw.example.org")).toBe(false);
    });
  });
});

describe("proxy attribution (TRUSTED_PROXY_MODE)", () => {
  test("gateway mode — allowlisted host attributes, XFF consulted", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN, TRUSTED_PROXY_MODE: "gateway" }, () => {
      const ctx = attributeRequest(requestFrom({ "x-forwarded-for": "203.0.113.7, 10.0.0.1", host: "localhost:3000" }));
      expect(ctx.attributed).toBe(true);
      expect(ctx.mode).toBe("gateway");
      // last-entry strategy (gateway appends the observed client address)
      expect(ctx.clientIp).toBe("10.0.0.1");
    });
  });

  test("gateway mode — non-allowlisted Host fails attribution and XFF is ignored", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN, TRUSTED_PROXY_MODE: "gateway" }, () => {
      const ctx = attributeRequest(requestFrom({ "x-forwarded-for": "203.0.113.7", host: "evil.example.com" }));
      expect(ctx.attributed).toBe(false);
      expect(ctx.clientIp).toBeNull();
    });
  });

  test("none mode — forwarded headers never honored", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN, TRUSTED_PROXY_MODE: "none" }, () => {
      const ctx = attributeRequest(requestFrom({ "x-forwarded-for": "203.0.113.7", host: "localhost:3000" }));
      expect(ctx.attributed).toBe(false);
      expect(ctx.clientIp).toBeNull();
      expect(ctx.mode).toBe("none");
    });
  });

  test("cidr mode — trusted loopback attributes, untrusted source fails closed", () => {
    withEnv(
      {
        NEXT_PUBLIC_SITE_URL: ORIGIN,
        TRUSTED_PROXY_MODE: "cidr",
        TRUSTED_PROXY_CIDRS: "127.0.0.1/32,::1/128",
        __CONNECTION_SOURCE_ADDR: "127.0.0.1",
      },
      () => {
        const ctx = attributeRequest(requestFrom({ "x-forwarded-for": "203.0.113.7", host: "localhost:3000" }));
        expect(ctx.attributed).toBe(true);
        expect(ctx.clientIp).toBe("203.0.113.7");
      }
    );
    withEnv(
      {
        NEXT_PUBLIC_SITE_URL: ORIGIN,
        TRUSTED_PROXY_MODE: "cidr",
        TRUSTED_PROXY_CIDRS: "127.0.0.1/32",
        __CONNECTION_SOURCE_ADDR: "192.0.2.99",
      },
      () => {
        const ctx = attributeRequest(requestFrom({ "x-forwarded-for": "203.0.113.7", host: "localhost:3000" }));
        expect(ctx.attributed).toBe(false);
        expect(ctx.clientIp).toBeNull();
      }
    );
  });

  test("cidr matching is correct at range boundaries", () => {
    expect(isIpInCidrs("192.0.2.0", "192.0.2.0/24")).toBe(true);
    expect(isIpInCidrs("192.0.2.255", "192.0.2.0/24")).toBe(true);
    expect(isIpInCidrs("192.0.3.1", "192.0.2.0/24")).toBe(false);
    expect(isIpInCidrs("10.1.2.3", "10.0.0.0/8")).toBe(true);
    expect(isIpInCidrs("not-an-ip", "10.0.0.0/8")).toBe(false);
  });

  test("default mode is gateway (sandbox topology)", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN, TRUSTED_PROXY_MODE: undefined }, () => {
      expect(trustedProxyMode()).toBe("gateway");
    });
  });
});

describe("redirect safety", () => {
  test("relative paths pass", () => {
    expect(safeRedirectTarget("/admin/projects")).toBe("/admin/projects");
    expect(safeRedirectTarget("/admin/login?next=/admin")).toBe("/admin/login?next=/admin");
  });

  test("protocol-relative and backslash targets rejected", () => {
    expect(safeRedirectTarget("//evil.example.com/x")).toBe("/");
    expect(safeRedirectTarget("/\\evil.example.com")).toBe("/");
    expect(safeRedirectTarget("/../secret")).toBe("/");
  });

  test("absolute URLs allowed only when the host is allowlisted", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN }, () => {
      expect(safeRedirectTarget("http://localhost:3000/admin")).toBe("/admin");
      expect(safeRedirectTarget("https://evil.example.com/phish")).toBe("/");
    });
  });

  test("empty/garbage falls back", () => {
    expect(safeRedirectTarget(null)).toBe("/");
    expect(safeRedirectTarget("javascript:alert(1)")).toBe("/");
    expect(safeRedirectTarget("", "/admin")).toBe("/admin");
  });
});

describe("absolute URLs", () => {
  test("always built from the configured origin — never request headers", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN }, () => {
      expect(absoluteUrl("/projects")).toBe("http://localhost:3000/projects");
    });
    withEnv({ NEXT_PUBLIC_SITE_URL: "https://shraddhanand.example.com" }, () => {
      expect(absoluteUrl("/sitemap.xml")).toBe("https://shraddhanand.example.com/sitemap.xml");
    });
  });
});

describe("Origin validation (CSRF defense independent of SameSite)", () => {
  test("matching origin accepted", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN }, () => {
      expect(assertTrustedOrigin(requestFrom({ origin: "http://localhost:3000" })).ok).toBe(true);
    });
  });

  test("foreign origin rejected", () => {
    withEnv({ NEXT_PUBLIC_SITE_URL: ORIGIN }, () => {
      const result = assertTrustedOrigin(requestFrom({ origin: "https://evil.example.com" }));
      expect(result.ok).toBe(false);
    });
  });

  test("no origin (non-browser client) allowed — authorization still enforced by auth", () => {
    expect(assertTrustedOrigin(requestFrom({})).ok).toBe(true);
  });
});
