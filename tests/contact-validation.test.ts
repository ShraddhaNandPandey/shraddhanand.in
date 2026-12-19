/// <reference types="bun-types" />
import { describe, expect, test } from "bun:test";
import { rateLimit, resetRateLimits } from "../src/lib/adapters/ratelimit";
import { CONTACT_TIME_TRAP_MS, contactSubmissionSchema } from "../src/lib/validation/contact";

describe("rate limiter (AD-14)", () => {
  test("allows up to the limit then rejects with retryAfter", () => {
    resetRateLimits();
    const key = `test:${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    }
    const blocked = rateLimit(key, 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
    expect(blocked.retryAfterMs).toBeLessThanOrEqual(60_000);
  });

  test("windows slide — old hits expire", async () => {
    resetRateLimits();
    const key = `test-slide:${Math.random()}`;
    expect(rateLimit(key, 1, 30).ok).toBe(true);
    expect(rateLimit(key, 1, 30).ok).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(rateLimit(key, 1, 30).ok).toBe(true);
  });

  test("keys are isolated", () => {
    resetRateLimits();
    expect(rateLimit("a", 1, 60_000).ok).toBe(true);
    expect(rateLimit("b", 1, 60_000).ok).toBe(true);
  });
});

describe("contact validation + spam traps", () => {
  const validBase = {
    name: "Test Person",
    email: "person@example.com",
    pathway: "freelance" as const,
    topic: "AI solutions",
    subject: "RAG application for my documents",
    message: "I would like to discuss building a document question-answering system for our team.",
    form_loaded_at: Date.now() - 10_000,
  };

  test("valid submission passes", () => {
    expect(contactSubmissionSchema.safeParse(validBase).success).toBe(true);
  });

  test("honeypot filled → invalid", () => {
    const result = contactSubmissionSchema.safeParse({ ...validBase, company_website: "spam.example.com" });
    expect(result.success).toBe(false);
  });

  test("short message → invalid", () => {
    expect(contactSubmissionSchema.safeParse({ ...validBase, message: "hi" }).success).toBe(false);
  });

  test("unknown pathway → invalid", () => {
    expect(contactSubmissionSchema.safeParse({ ...validBase, pathway: "marketing" }).success).toBe(false);
  });

  test("time-trap window is 3 seconds", () => {
    expect(CONTACT_TIME_TRAP_MS).toBe(3000);
  });
});
