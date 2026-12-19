import { DATABASE_PROVIDER } from "@/lib/adapters/db";

/**
 * Provider-aware search adapter (AD-04a R2).
 *
 * Prisma `mode: 'insensitive'` is NOT supported by the SQLite connector, so it
 * is never called in development. Two provider behaviors sit behind one
 * interface:
 * - SQLite (development): application-maintained normalized search text
 *   (lowercased, whitespace-collapsed) queried with plain `contains`.
 * - PostgreSQL (production): the same interface may use `mode: 'insensitive'`
 *   (ILIKE) or query the same normalized columns for exact parity — the
 *   per-query choice is recorded below.
 *
 * Cross-provider behavior tests (tests/search-behavior.test.ts) run against
 * SQLite here and are re-executed against scratch PostgreSQL at cutover.
 */

export type SearchWhere = Record<string, unknown>;

/** Normalize a string into search text: lowercase + collapsed whitespace. */
export function normalizeSearchText(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Normalize a user query the same way, so both sides match deterministically. */
export function normalizeQuery(term: string): string {
  return normalizeSearchText(term);
}

/**
 * Which strategy each provider uses (recorded per AD-04a; surfaced in tests):
 * sqlite: contains over normalized columns (case-exact by construction).
 * postgresql: `mode: 'insensitive'` ILIKE over the same columns.
 */
export function searchStrategy(): "normalized-contains" | "insensitive-contains" {
  return DATABASE_PROVIDER === "postgresql" ? "insensitive-contains" : "normalized-contains";
}

/**
 * Build a Prisma `where` fragment for a case-insensitive substring match
 * across the given fields. Callers pass DB column names; for SQLite they must
 * pass normalized columns (maintained via normalizeSearchText on write).
 */
export function buildSearchWhere(fields: string[], term: string, opts?: { normalizedColumns?: boolean }): SearchWhere {
  const q = opts?.normalizedColumns ? normalizeQuery(term) : term;
  if (!q) return {};
  if (DATABASE_PROVIDER === "postgresql" && !opts?.normalizedColumns) {
    return {
      OR: fields.map((field) => ({ [field]: { contains: term, mode: "insensitive" as const } })),
    };
  }
  // SQLite — plain contains against normalized values (never mode:'insensitive').
  return {
    OR: fields.map((field) => ({ [field]: { contains: opts?.normalizedColumns ? q : term } })),
  };
}

/** In-memory normalized substring match (small list filtering; provider-neutral). */
export function matchesNormalized(haystack: string, term: string): boolean {
  const q = normalizeQuery(term);
  if (!q) return true;
  return normalizeSearchText(haystack).includes(q);
}

export const search = {
  normalize: normalizeSearchText,
  query: normalizeQuery,
  strategy: searchStrategy,
  where: buildSearchWhere,
  matches: matchesNormalized,
};
