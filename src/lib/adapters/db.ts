import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * `db` adapter (v2 §5.2) — Prisma client singleton.
 * SQLite in development; Supabase PostgreSQL in production by swapping the
 * datasource env only (AD-04a — schema is provider-neutral).
 */
const existing = globalForPrisma.prisma;
const isStaleDevClient =
  process.env.NODE_ENV !== "production" &&
  existing !== undefined &&
  (!("learningEntry" in existing) ||
    !("learningOtp" in existing) ||
    !("learningSubscriberSession" in existing) ||
    !("learningPayment" in existing) ||
    !("learningProgress" in existing));

if (isStaleDevClient && existing) {
  void (existing as PrismaClient).$disconnect().catch(() => undefined);
}

export const db =
  !existing || isStaleDevClient
    ? new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      })
    : existing;

globalForPrisma.prisma = db;

/** Active datasource provider — derived from the configured URL, never from request headers. */
export const DATABASE_PROVIDER: "sqlite" | "postgresql" =
  process.env.DATABASE_URL?.startsWith("postgres") ? "postgresql" : "sqlite";
