/// <reference types="bun-types" />
import { beforeAll, describe, expect, test } from "bun:test";
import { db } from "../src/lib/adapters/db";

/**
 * Contact pipeline integration test (Phase 3 DoD) — hits the RUNNING dev
 * server (the single platform-managed one) exactly like a browser would,
 * then verifies persistence through the shared SQLite database.
 *
 * Budget note: the contact rate limit is 5 per 10 min per IP; this suite
 * uses at most 3 successful submissions so the admin walkthrough keeps budget.
 */

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";

async function serverUp(): Promise<boolean> {
  try {
    const response = await fetch(`${BASE}/`, { signal: AbortSignal.timeout(5000) });
    return response.ok;
  } catch {
    return false;
  }
}

const VALID_BODY = () => ({
  name: "Phase 3 Pipeline Test",
  email: "pipeline-test@example.com",
  organization: "Example Org",
  pathway: "freelance",
  topic: "AI solutions",
  subject: "Verifying the contact pipeline",
  message: "This automated test verifies the Phase 3 contact pipeline end to end.",
  reference: "",
  company_website: "",
  form_loaded_at: Date.now() - 10_000,
});

let serverAvailable = false;

beforeAll(async () => {
  serverAvailable = await serverUp();
});

describe("POST /api/contact", () => {
  test("server is reachable", () => {
    if (!serverAvailable) {
      console.info("[contact-api] dev server not running — skipping HTTP assertions (run bun run dev first)");
    }
    expect(serverAvailable).toBe(true);
  });

  test("valid submission → 201 and Inquiry persisted", async () => {
    if (!serverAvailable) return;
    const response = await fetch(`${BASE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(VALID_BODY()),
    });
    expect(response.status).toBe(201);
    const payload = (await response.json()) as { ok: boolean; message: string };
    expect(payload.ok).toBe(true);
    const saved = await db.inquiry.findFirst({ where: { email: "pipeline-test@example.com" } });
    expect(saved).not.toBeNull();
    expect(saved!.status).toBe("new");
    expect(saved!.pathway).toBe("freelance");
  });

  test("honeypot filled → 422 and nothing stored", async () => {
    if (!serverAvailable) return;
    const response = await fetch(`${BASE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...VALID_BODY(), company_website: "spam.example.com", email: "honeypot@example.com" }),
    });
    expect(response.status).toBe(422);
    const stored = await db.inquiry.findFirst({ where: { email: "honeypot@example.com" } });
    expect(stored).toBeNull();
  });

  test("time-trap (sub-3s) → 422", async () => {
    if (!serverAvailable) return;
    const response = await fetch(`${BASE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...VALID_BODY(), form_loaded_at: Date.now(), email: "timetrap@example.com" }),
    });
    expect(response.status).toBe(422);
  });

  test("invalid payload → 422 with field errors", async () => {
    if (!serverAvailable) return;
    const response = await fetch(`${BASE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...VALID_BODY(), email: "not-an-email" }),
    });
    expect(response.status).toBe(422);
    const payload = (await response.json()) as { fieldErrors: Record<string, string[]> };
    expect(Object.keys(payload.fieldErrors ?? {})).toContain("email");
  });

  test("each successful send wrote durable MessageLog rows (AD-07)", async () => {
    if (!serverAvailable) return;
    const inquiry = await db.inquiry.findFirst({
      where: { email: "pipeline-test@example.com" },
      include: { messageLogs: true },
    });
    expect(inquiry).not.toBeNull();
    expect(inquiry!.messageLogs.length).toBeGreaterThanOrEqual(2);
    const statuses = inquiry!.messageLogs.map((log) => log.status);
    expect(statuses.every((s) => ["logged-only", "sent"].includes(s))).toBe(true);
    expect(inquiry!.messageLogs.every((log) => log.provider === "console" || log.provider === "resend")).toBe(true);
  });

  test("cross-origin POST rejected (403)", async () => {
    if (!serverAvailable) return;
    const response = await fetch(`${BASE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://evil.example.com" },
      body: JSON.stringify(VALID_BODY()),
    });
    expect(response.status).toBe(403);
  });
});
