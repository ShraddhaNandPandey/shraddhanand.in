/**
 * Typed (de)serialization helpers for provider-neutral TEXT-JSON columns
 * (AD-04: no Prisma Json scalars — serialized JSON in String columns).
 */
export function toJson(value: unknown): string {
  return JSON.stringify(value ?? null);
}

/** Parse a TEXT-JSON column with runtime shape validation; returns `fallback` on invalid types. */
export function fromJson<T>(text: string | null | undefined, fallback: T): T {
  if (text == null || text === "") return fallback;
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback)) {
      return (Array.isArray(parsed) ? parsed : fallback) as T;
    }
    if (typeof fallback === "object" && fallback !== null) {
      return (typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback) as T;
    }
    return typeof parsed === typeof fallback ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

export function toStringArray(text: string | null | undefined): string[] {
  const arr = fromJson<unknown[]>(text, []);
  return arr.filter((item): item is string => typeof item === "string");
}
