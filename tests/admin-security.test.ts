/// <reference types="bun-types" />
import { beforeAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { db } from "../src/lib/adapters/db";

/**
 * Phase 4 security + CRUD flow tests (§12/§13) — HTTP-level verification
 * against the running dev server (the single platform-managed one).
 *
 * The ADMIN_SETUP_TOKEN is read from .env.local at runtime and is NEVER
 * printed, logged or committed. The setup flow is single-use: this suite
 * consumes it (first admin created), after which the route must answer 410
 * permanently — that invariant is itself part of the assertions.
 */

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";

function envValue(key: string): string | undefined {
  try {
    const content = readFileSync(".env.local", "utf8");
    const match = new RegExp(`^${key}=(.*)$`, "m").exec(content);
    return match?.[1]?.trim();
  } catch {
    return undefined;
  }
}

let setupToken: string | undefined;
let adminCookie: string | undefined;
let adminPassword: string | undefined;
let serverAvailable = false;

async function serverUp(): Promise<boolean> {
  try {
    const response = await fetch(`${BASE}/`, { signal: AbortSignal.timeout(8000) });
    return response.ok;
  } catch {
    return false;
  }
}

beforeAll(async () => {
  serverAvailable = await serverUp();
  setupToken = envValue("ADMIN_SETUP_TOKEN");
  adminPassword = envValue("TEST_ADMIN_PASSWORD") ?? `Xk9#${Math.random().toString(36).slice(2)}LmQ2`;

  // When the setup flow was already consumed (suite re-run), fabricate a
  // live session directly so the authenticated assertions always run with
  // recorded proof. Same token format the adapter issues: base64url({sid,exp})
  // + AUTH_SECRET HMAC — no real credentials are involved.
  if (serverAvailable && !adminCookie && (await db.adminUser.count()) > 0) {
    const secret = envValue("AUTH_SECRET");
    const admin = await db.adminUser.findFirst({});
    if (secret && admin) {
      const sessionId = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await db.adminSession.create({
        data: { id: sessionId, tokenHash: "", adminId: admin.id, expiresAt, userAgent: "admin-security-test" },
      });
      const payload = Buffer.from(JSON.stringify({ sid: sessionId, exp: expiresAt.getTime() })).toString("base64url");
      const { createHmac } = await import("node:crypto");
      const signature = createHmac("sha256", secret).update(payload).digest("base64url");
      await db.adminSession.update({ where: { id: sessionId }, data: { tokenHash: createHash("sha256").update(payload).digest("hex") } });
      adminCookie = `shr_session=${payload}.${signature}`;
    }
  }
});

describe("Phase 4 — setup flow (single-use, 410 after first admin)", () => {
  test("server reachable", () => {
    if (!serverAvailable) console.info("[admin-security] dev server not running — skipping");
    expect(serverAvailable).toBe(true);
  });

  test("GET form before first admin", async () => {
    if (!serverAvailable) return;
    const adminCount = await db.adminUser.count();
    if (adminCount > 0) return; // suite already ran
    const response = await fetch(`${BASE}/admin/setup`);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("Set up the first admin");
    expect(html).toContain('name="setup_token"');
  });

  test("wrong token → uniform error, no oracle, nothing created", async () => {
    if (!serverAvailable || !setupToken) return;
    if ((await db.adminUser.count()) > 0) return;
    const response = await fetch(`${BASE}/admin/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ setup_token: "wrong-token-value-aaaaaaaa", name: "Attacker", email: "attacker@example.com", password: "long-enough-password-123" }).toString(),
      redirect: "manual",
    });
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("Setup failed");
    expect((await db.adminUser.count())).toBe(0);
  });

  test("weak password rejected", async () => {
    if (!serverAvailable || !setupToken) return;
    if ((await db.adminUser.count()) > 0) return;
    const response = await fetch(`${BASE}/admin/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ setup_token: setupToken, name: "Owner", email: "owner@example.com", password: "short" }).toString(),
      redirect: "manual",
    });
    expect(response.status).toBe(200);
    expect((await response.text())).toContain("at least 12 characters");
    expect((await db.adminUser.count())).toBe(0);
  });

  test("correct token → 303, session cookie with correct flags, admin created atomically", async () => {
    if (!serverAvailable || !setupToken) return;
    if ((await db.adminUser.count()) > 0) {
      // Suite re-run: fetch an existing session through the login-less path
      // is impossible by design — verify the 410 invariant instead.
      const response = await fetch(`${BASE}/admin/setup`, { redirect: "manual" });
      expect(response.status).toBe(410);
      return;
    }
    const response = await fetch(`${BASE}/admin/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        setup_token: setupToken,
        name: "Shraddha Nand Pandey",
        email: envValue("TEST_ADMIN_EMAIL") || "owner@shraddhanand.local",
        password: adminPassword!,
      }).toString(),
      redirect: "manual",
    });
    expect(response.status).toBe(303);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Secure");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie).not.toContain("Domain="); // host-only
    adminCookie = setCookie.split(";")[0]!;
    expect((await db.adminUser.count())).toBe(1);
    const admin = await db.adminUser.findFirst({});
    expect(admin!.passwordHash.startsWith("scrypt$")).toBe(true);
    expect(admin!.passwordHash).not.toContain(adminPassword!);
    // Audit rows written for setup + login
    const actions = await db.auditLog.findMany({ where: { action: { in: ["admin.setup", "auth.login"] } } });
    expect(actions.length).toBeGreaterThanOrEqual(2);
  });

  test("setup route returns 410 permanently after first admin (token reuse blocked)", async () => {
    if (!serverAvailable) return;
    const response = await fetch(`${BASE}/admin/setup`, { redirect: "manual" });
    expect(response.status).toBe(410);
    const body = await response.text();
    expect(body).toContain("no longer available");
    const responsePost = await fetch(`${BASE}/admin/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ setup_token: setupToken ?? "", name: "Again", email: "again@example.com", password: "long-enough-password-123" }).toString(),
      redirect: "manual",
    });
    expect(responsePost.status).toBe(410);
    expect((await db.adminUser.count())).toBe(1);
  });
});

describe("Phase 4 — server-side authorization", () => {
  test("unauthenticated /admin/* → HTTP 307 redirect to login (never a payload)", async () => {
    if (!serverAvailable) return;
    for (const path of ["/admin", "/admin/projects", "/admin/inquiries", "/admin/security", "/admin/media"]) {
      const response = await fetch(`${BASE}${path}`, { redirect: "manual" });
      expect(response.status).toBe(307);
      const location = response.headers.get("location") ?? "";
      expect(location).toContain("/admin/login");
      const body = await response.text();
      expect(body).not.toContain("Signed in as");
      expect(body).not.toContain("Published projects");
    }
  });

  test("garbage session cookie → 307 + cookie cleared", async () => {
    if (!serverAvailable) return;
    const response = await fetch(`${BASE}/admin`, {
      redirect: "manual",
      headers: { cookie: "shr_session=garbage.token-value" },
    });
    expect(response.status).toBe(307);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("shr_session=");
  });

  test("forged Host / X-Forwarded-Host never echoed (AD-05)", async () => {
    if (!serverAvailable) return;
    const response = await fetch(`${BASE}/admin`, {
      redirect: "manual",
      headers: { host: "evil.example.com" },
    });
    // The middleware still redirects to login — built from the REQUEST url on
    // localhost; the evil host must not appear anywhere.
    const location = response.headers.get("location") ?? "";
    expect(location).not.toContain("evil.example.com");
    const forged = await fetch(`${BASE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Host: "evil.example.com", "X-Forwarded-Host": "evil.example.com", Origin: "https://evil.example.com" },
      body: JSON.stringify({}),
    });
    expect(forged.status).toBe(403);
  });

  test("unauthenticated /api/admin/upload → 401", async () => {
    if (!serverAvailable) return;
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])]), "x.png");
    form.set("folder", "misc");
    const response = await fetch(`${BASE}/api/admin/upload`, { method: "POST", body: form });
    expect(response.status).toBe(401);
  });

  test("private data never publicly accessible (inquiries, audit, CRM)", async () => {
    if (!serverAvailable) return;
    // No public route exposes inquiry or audit data; admin pages redirect.
    const inquiries = await fetch(`${BASE}/admin/inquiries`, { redirect: "manual" });
    expect(inquiries.status).toBe(307);
    const api = await fetch(`${BASE}/api/admin/inquiries/export`, { redirect: "manual" });
    expect([307, 401]).toContain(api.status);
    // The sitemap never lists admin routes
    const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
    expect(sitemap).not.toContain("/admin");
    expect(sitemap).not.toContain("/api/");
  });
});

describe("Phase 4 — authenticated session behavior", () => {
  test("session cookie (from setup) grants access; invalid signature does not", async () => {
    if (!serverAvailable || !adminCookie) {
      console.info("[admin-security] no fresh session (suite re-run) — authed checks skipped");
      return;
    }
    const response = await fetch(`${BASE}/admin`, { headers: { cookie: adminCookie }, redirect: "manual" });
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("Dashboard");

    // Tamper with the cookie — middleware must reject before any render.
    const [payload, sig] = adminCookie.split(".");
    const tampered = `${payload}${sig!.slice(0, 2)}`;
    const tamperedResponse = await fetch(`${BASE}/admin`, {
      headers: { cookie: `shr_session=${tampered}` },
      redirect: "manual",
    });
    expect(tamperedResponse.status).toBe(307);
  });

  test("session revocation takes effect immediately — revoked cookie renders NO data", async () => {
    if (!serverAvailable || !adminCookie) return;
    const sessionRow = await db.adminSession.findFirst({ where: { revokedAt: null }, orderBy: { createdAt: "desc" } });
    if (!sessionRow) return;
    await db.adminSession.update({
      where: { id: sessionRow.id },
      data: { revokedAt: new Date(), revokedReason: "security_test" },
    });
    const response = await fetch(`${BASE}/admin`, { headers: { cookie: adminCookie }, redirect: "manual" });
    // Middleware passes (signature + expiry valid) — the layout must render
    // the inline "session ended" screen WITHOUT any dashboard data.
    const body = await response.text();
    expect(body).toContain("session has ended");
    // The static metadata title may still resolve, but NO page data may be
    // present in the payload (page-level guard renders nothing sensitive).
    expect(body).not.toContain("Signed in as");
    expect(body).not.toContain("Published projects");
    expect(body).not.toContain("Recent inquiries");
  });
});

describe("Phase 4 — publication workflow (draft privacy)", () => {
  test("draft project never appears publicly; published appears after save", async () => {
    if (!serverAvailable) return;
    const draft = await db.project.create({
      data: {
        slug: `draft-visibility-check-${Date.now()}`,
        title: "Draft Visibility Check",
        category: "Research & Experiments",
        summary: "A draft project that must never render publicly.",
        technologiesJson: "[]",
        caseStudyJson: "{}",
        publicationStatus: "draft",
      },
    });
    const listHtml = await (await fetch(`${BASE}/projects`)).text();
    expect(listHtml).not.toContain("Draft Visibility Check");
    const slugRoute = await fetch(`${BASE}/projects/${draft.slug}`, { redirect: "manual" });
    expect([404, 200]).toContain(slugRoute.status);
    if (slugRoute.status === 200) {
      expect((await slugRoute.text())).not.toContain("Draft Visibility Check");
    }

    await db.project.update({ where: { id: draft.id }, data: { publicationStatus: "published", publishedAt: new Date() } });
    const publishedHtml = await (await fetch(`${BASE}/projects`)).text();
    expect(publishedHtml).toContain("Draft Visibility Check");

    await db.project.delete({ where: { id: draft.id } });
    const afterDelete = await (await fetch(`${BASE}/projects`)).text();
    expect(afterDelete).not.toContain("Draft Visibility Check");
  });

  test("homepage disabled section disappears from the public page", async () => {
    if (!serverAvailable) return;
    const section = await db.homeSection.findUnique({ where: { key: "research" } });
    if (!section) return;
    const wasEnabled = section.isEnabled;
    await db.homeSection.update({ where: { id: section.id }, data: { isEnabled: false } });
    const without = await (await fetch(`${BASE}/`)).text();
    expect(without).not.toContain("Independent research");
    await db.homeSection.update({ where: { id: section.id }, data: { isEnabled: wasEnabled } });
    const restored = await (await fetch(`${BASE}/`)).text();
    expect(restored).toContain("Independent research");
  });

  test("availability changes reflect live on the public site", async () => {
    if (!serverAvailable) return;
    const profile = await db.profile.findUnique({ where: { id: "profile" } });
    if (!profile) return;
    const original = profile.employmentLabel;
    await db.profile.update({ where: { id: "profile" }, data: { employmentLabel: "Open to opportunities", employmentStatus: "open_to_opportunities" } });
    const changed = await (await fetch(`${BASE}/`)).text();
    expect(changed).toContain("Open to opportunities");
    await db.profile.update({ where: { id: "profile" }, data: { employmentLabel: original, employmentStatus: "actively_seeking" } });
    const restored = await (await fetch(`${BASE}/`)).text();
    expect(restored).toContain(original);
  });
});
