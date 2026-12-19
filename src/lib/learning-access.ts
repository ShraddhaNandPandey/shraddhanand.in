import { getSession } from "@/lib/adapters/auth";
import { getSubscriberSession } from "@/lib/learning-auth";
import type { LearningEntryRecord, PublicLearningEntry } from "@/lib/learning-types";

export type LearningViewer = {
  isAdmin: boolean;
  isActiveSubscriber: boolean;
  subscriberId: string | null;
  subscriberEmail: string | null;
  subscriberName: string | null;
  planCode: string | null;
  currentPeriodEnd: string | null;
};

export const ANONYMOUS_LEARNING_VIEWER: LearningViewer = {
  isAdmin: false,
  isActiveSubscriber: false,
  subscriberId: null,
  subscriberEmail: null,
  subscriberName: null,
  planCode: null,
  currentPeriodEnd: null,
};

/**
 * Extracts only top-level `## ` headings from Markdown so locked Pro notes
 * can show a "What's Inside" preview outline without ever leaking gated body text.
 */
export function extractLearningOutline(explanationMd: string): string[] {
  const headings: string[] = [];
  for (const rawLine of explanationMd.replace(/\r\n/g, "\n").split("\n")) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("## ")) {
      const clean = trimmed
        .slice(3)
        .replace(/[`*_~]/g, "")
        .trim();
      if (clean) headings.push(clean);
      if (headings.length >= 6) break;
    }
  }
  return headings;
}

/**
 * Resolves the current viewer's learning access rights on the server.
 * - Logged-in Admin always has full preview access to subscriber entries.
 * - Paid members are validated via the isolated `shr_sub_session` cookie against
 *   `LearningSubscriber` (status === "active" && currentPeriodEnd > now).
 */
export async function resolveLearningViewer(): Promise<LearningViewer> {
  try {
    const adminSession = await getSession();
    if (adminSession) {
      return {
        isAdmin: true,
        isActiveSubscriber: true,
        subscriberId: null,
        subscriberEmail: adminSession.admin.email,
        subscriberName: adminSession.admin.name,
        planCode: "admin",
        currentPeriodEnd: null,
      };
    }
  } catch {
    // Unauthenticated or static generation context
  }

  try {
    const subSession = await getSubscriberSession();
    if (subSession) {
      return {
        isAdmin: false,
        isActiveSubscriber: true,
        subscriberId: subSession.subscriber.id,
        subscriberEmail: subSession.subscriber.email,
        subscriberName: subSession.subscriber.name,
        planCode: subSession.subscriber.planCode,
        currentPeriodEnd: subSession.subscriber.currentPeriodEnd
          ? subSession.subscriber.currentPeriodEnd.toISOString()
          : null,
      };
    }
  } catch {
    // Unauthenticated or static generation context
  }

  return {
    isAdmin: false,
    isActiveSubscriber: false,
    subscriberId: null,
    subscriberEmail: null,
    subscriberName: null,
    planCode: null,
    currentPeriodEnd: null,
  };
}

/**
 * Authoritative server-side paywall check.
 */
export function canAccessLearningEntry(
  entry: Pick<LearningEntryRecord, "accessTier">,
  viewer: LearningViewer
): boolean {
  if (entry.accessTier !== "subscriber") return true;
  return viewer.isAdmin || viewer.isActiveSubscriber;
}

/**
 * Projects a full DB record into a public-safe object.
 * Gated fields are strictly nulled out on the server when locked.
 */
export function toPublicLearningEntry(
  entry: LearningEntryRecord,
  dayNumber: number,
  viewer: LearningViewer,
  progress?: { isRead: boolean; isBookmarked: boolean }
): PublicLearningEntry {
  const unlocked = canAccessLearningEntry(entry, viewer);
  return {
    id: entry.id,
    slug: entry.slug,
    dayNumber,
    date: entry.date,
    title: entry.title,
    topic: entry.topic,
    summary: entry.summary,
    explanationMd: unlocked ? entry.explanationMd : null,
    keyTakeaway: unlocked ? entry.keyTakeaway : null,
    outline: extractLearningOutline(entry.explanationMd),
    tags: entry.tags,
    resources: unlocked ? entry.resources : [],
    quiz: unlocked ? entry.quiz : [],
    timeSpentMins: entry.timeSpentMins,
    confidence: entry.confidence,
    accessTier: entry.accessTier,
    isLocked: !unlocked,
    isRead: Boolean(progress?.isRead),
    isBookmarked: Boolean(progress?.isBookmarked),
  };
}
