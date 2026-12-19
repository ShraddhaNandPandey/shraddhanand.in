/**
 * Sandbox walkthrough helper — resets the sandbox admin's password to a
 * fresh strong value stored in /tmp/.shr-walk (0600). Never prints the
 * password. Production owners never use this: the real path is the one-time
 * /admin/setup flow (AD-05). Recorded in the Phase 4 report.
 */
import { readFileSync, writeFileSync, unlinkSync, existsSync, chmodSync } from "node:fs";
import { db } from "../src/lib/adapters/db";
import { hashPassword } from "../src/lib/adapters/auth";

async function main() {
  const email = "owner@shraddhanand.local";
  let password: string;
  const existing = "/tmp/.shr-walk";
  if (existsSync(existing)) {
    password = readFileSync(existing, "utf8").trim();
  } else {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    password = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 22) + "Aa1!";
  }
  const admin = await db.adminUser.findUnique({ where: { email } });
  if (!admin) {
    console.error("[walk-creds] admin not found");
    process.exit(1);
  }
  await db.adminUser.update({
    where: { id: admin.id },
    data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date() },
  });
  // Revoke all sessions (password change semantics)
  await db.adminSession.updateMany({ where: { adminId: admin.id, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: "password_change" } });
  writeFileSync(existing, `${email}\n${password}\n`);
  chmodSync(existing, 0o600);
  console.info(`[walk-creds] password reset for ${email} (stored in ${existing}, never printed)`);
  await db.$disconnect();
}

main().catch((error) => {
  console.error("[walk-creds] failed", error);
  process.exit(1);
});
