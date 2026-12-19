/// <reference types="bun-types" />
import { describe, expect, test } from "bun:test";
import { hashPassword, verifyPassword } from "../src/lib/adapters/auth";

describe("scrypt password hashing (AD-05)", () => {
  test("roundtrip verify", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
  });

  test("wrong password fails", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword("wrong password entirely", hash)).toBe(false);
  });

  test("hashes are salted — same password yields different hashes", async () => {
    const a = await hashPassword("same-password-12");
    const b = await hashPassword("same-password-12");
    expect(a).not.toBe(b);
  });

  test("stored hash never contains the password", async () => {
    const password = "super-secret-123!";
    const hash = await hashPassword(password);
    expect(hash.includes(password)).toBe(false);
  });
});
