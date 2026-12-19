import { db } from "@/lib/adapters/db";
import { fromJson } from "@/lib/serialize";
import {
  resolveLearningViewer,
  toPublicLearningEntry,
  type LearningViewer,
} from "@/lib/learning-access";
import type {
  LearningAccessTier,
  LearningConfidence,
  LearningEntryRecord,
  LearningPublicationStatus,
  LearningQuizItem,
  LearningResource,
  LearningStats,
  PublicLearningEntry,
} from "@/lib/learning-types";

export function getTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, (m! - 1), d!));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

type RawLearningRow = {
  id: string;
  slug: string;
  date: string;
  title: string;
  topic: string;
  summary: string;
  explanationMd: string;
  keyTakeaway: string | null;
  tagsJson: string;
  resourcesJson: string;
  quizJson?: string;
  timeSpentMins: number | null;
  confidence: string;
  accessTier: string;
  publicationStatus: string;
  createdAt: Date | number | string;
  updatedAt: Date | number | string;
};

function toIsoDateTime(value: Date | number | string): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "number") return new Date(value).toISOString();
  const num = Number(value);
  return Number.isFinite(num) ? new Date(num).toISOString() : new Date(value).toISOString();
}

function mapRow(row: RawLearningRow): LearningEntryRecord {
  const confidence: LearningConfidence =
    row.confidence === "exploring" || row.confidence === "applied"
      ? row.confidence
      : "understood";
  const accessTier: LearningAccessTier =
    row.accessTier === "subscriber" ? "subscriber" : "free";
  const publicationStatus: LearningPublicationStatus =
    row.publicationStatus === "draft" || row.publicationStatus === "archived"
      ? row.publicationStatus
      : "published";

  return {
    id: row.id,
    slug: row.slug,
    date: row.date,
    title: row.title,
    topic: row.topic,
    summary: row.summary,
    explanationMd: row.explanationMd,
    keyTakeaway: row.keyTakeaway,
    tags: fromJson<string[]>(row.tagsJson, []),
    resources: fromJson<LearningResource[]>(row.resourcesJson, []),
    quiz: fromJson<LearningQuizItem[]>(row.quizJson ?? "[]", []),
    timeSpentMins: row.timeSpentMins === null ? null : Number(row.timeSpentMins),
    confidence,
    accessTier,
    publicationStatus,
    createdAt: toIsoDateTime(row.createdAt),
    updatedAt: toIsoDateTime(row.updatedAt),
  };
}

export function computeLearningStats(
  entries: Pick<LearningEntryRecord, "date" | "topic" | "timeSpentMins">[]
): LearningStats {
  const heatmap: Record<string, number> = {};
  const topics = new Set<string>();
  let totalMinutes = 0;

  for (const entry of entries) {
    heatmap[entry.date] = (heatmap[entry.date] ?? 0) + 1;
    topics.add(entry.topic);
    if (entry.timeSpentMins && entry.timeSpentMins > 0) {
      totalMinutes += entry.timeSpentMins;
    }
  }

  const uniqueDates = Object.keys(heatmap).sort();
  let longestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;

  for (const d of uniqueDates) {
    if (prevDate && addDays(prevDate, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDate = d;
  }

  // Current streak: counts consecutive days ending today or yesterday (IST)
  const todayKey = getTodayIso();
  const yesterdayKey = addDays(todayKey, -1);
  let currentStreak = 0;
  let cursor = heatmap[todayKey]
    ? todayKey
    : heatmap[yesterdayKey]
      ? yesterdayKey
      : null;

  while (cursor && heatmap[cursor]) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    currentStreak,
    longestStreak,
    totalEntries: entries.length,
    activeTopics: topics.size,
    totalMinutes,
    heatmap,
  };
}

export async function getPublishedLearningFeed(viewerOverride?: LearningViewer): Promise<{
  entries: PublicLearningEntry[];
  stats: LearningStats;
  viewer: LearningViewer;
}> {
  const viewer = viewerOverride ?? (await resolveLearningViewer());
  try {
    const rows: RawLearningRow[] =
      db.learningEntry && typeof db.learningEntry.findMany === "function"
        ? await db.learningEntry.findMany({
            where: { publicationStatus: "published", deletedAt: null },
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          })
        : await db.$queryRaw<RawLearningRow[]>`
            SELECT id, slug, date, title, topic, summary, explanationMd, keyTakeaway,
                   tagsJson, resourcesJson, quizJson, timeSpentMins, confidence, accessTier,
                   publicationStatus, createdAt, updatedAt
            FROM LearningEntry
            WHERE publicationStatus = 'published' AND deletedAt IS NULL
            ORDER BY date DESC, createdAt DESC
          `;

    const records = rows.map(mapRow);
    const stats = computeLearningStats(records);

    // Hydrate per-subscriber reading progress & bookmarks when signed in
    const progressMap = new Map<string, { isRead: boolean; isBookmarked: boolean }>();
    if (viewer.subscriberId) {
      try {
        const hasProgressDelegate =
          Boolean(db.learningProgress) &&
          typeof db.learningProgress.findMany === "function";
        const progressRows = hasProgressDelegate
          ? await db.learningProgress.findMany({
              where: { subscriberId: viewer.subscriberId },
              select: { entryId: true, isRead: true, isBookmarked: true },
            })
          : await db.$queryRaw<
              { entryId: string; isRead: number | boolean; isBookmarked: number | boolean }[]
            >`
              SELECT entryId, isRead, isBookmarked
              FROM LearningProgress
              WHERE subscriberId = ${viewer.subscriberId}
            `;
        for (const p of progressRows) {
          progressMap.set(p.entryId, {
            isRead: Boolean(p.isRead),
            isBookmarked: Boolean(p.isBookmarked),
          });
        }
      } catch {
        // Non-fatal: progress table unavailable during first migration
      }
    }

    // Assign chronological Day numbers (oldest = Day 01, newest = Day N)
    const total = records.length;
    const entries = records.map((rec, idx) =>
      toPublicLearningEntry(rec, total - idx, viewer, progressMap.get(rec.id))
    );

    return { entries, stats, viewer };
  } catch (err) {
    console.error("[learning-db] getPublishedLearningFeed failed:", err);
    return {
      entries: [],
      stats: {
        currentStreak: 0,
        longestStreak: 0,
        totalEntries: 0,
        activeTopics: 0,
        totalMinutes: 0,
        heatmap: {},
      },
      viewer,
    };
  }
}

export async function getPublishedLearningBySlug(
  slug: string,
  viewerOverride?: LearningViewer
): Promise<{
  entry: PublicLearningEntry;
  prev: { slug: string; title: string; dayNumber: number } | null;
  next: { slug: string; title: string; dayNumber: number } | null;
  viewer: LearningViewer;
} | null> {
  const { entries, viewer } = await getPublishedLearningFeed(viewerOverride);
  const idx = entries.findIndex((item) => item.slug === slug);
  if (idx === -1) return null;

  const entry = entries[idx]!;
  // Ordered newest -> oldest, so "prev" (older) is idx + 1 and "next" (newer) is idx - 1
  const older = entries[idx + 1] ?? null;
  const newer = entries[idx - 1] ?? null;

  return {
    entry,
    prev: older ? { slug: older.slug, title: older.title, dayNumber: older.dayNumber } : null,
    next: newer ? { slug: newer.slug, title: newer.title, dayNumber: newer.dayNumber } : null,
    viewer,
  };
}

export type LearningSubscriberRow = {
  id: string;
  email: string;
  name: string | null;
  status: string;
  planCode: string | null;
  provider: string | null;
  currentPeriodEnd: string | null;
  createdAt: string;
};

export type LearningPaymentRow = {
  id: string;
  subscriberEmail: string;
  planCode: string;
  amountPaise: number;
  currency: string;
  providerOrderId: string;
  providerPaymentId: string | null;
  status: string;
  periodDays: number;
  paidAt: string | null;
  createdAt: string;
};

export async function getAllLearningEntriesAdmin(): Promise<{
  entries: LearningEntryRecord[];
  stats: LearningStats;
  subscriberCount: number;
  activeProCount: number;
  subscribers: LearningSubscriberRow[];
  totalRevenuePaise: number;
  payments: LearningPaymentRow[];
}> {
  const hasDelegate =
    Boolean(db.learningEntry) && typeof db.learningEntry.findMany === "function";

  if (hasDelegate) {
    const now = new Date();
    const hasPaymentDelegate =
      Boolean(db.learningPayment) && typeof db.learningPayment.findMany === "function";

    const [rows, subscriberCount, activeProCount, subRows, paymentRows, revenueAgg] = await Promise.all([
      db.learningEntry.findMany({
        where: { deletedAt: null },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      db.learningSubscriber.count(),
      db.learningSubscriber.count({
        where: {
          status: "active",
          OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
        },
      }),
      db.learningSubscriber.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      hasPaymentDelegate
        ? db.learningPayment.findMany({
            orderBy: { createdAt: "desc" },
            take: 30,
            include: { subscriber: { select: { email: true } } },
          })
        : Promise.resolve([]),
      hasPaymentDelegate
        ? db.learningPayment.aggregate({
            where: { status: "paid" },
            _sum: { amountPaise: true },
          })
        : Promise.resolve({ _sum: { amountPaise: 0 } }),
    ]);

    const entries = rows.map(mapRow);
    const published = entries.filter((e) => e.publicationStatus === "published");
    const payments: LearningPaymentRow[] = paymentRows.map((p) => ({
      id: p.id,
      subscriberEmail: p.subscriber.email,
      planCode: p.planCode,
      amountPaise: p.amountPaise,
      currency: p.currency,
      providerOrderId: p.providerOrderId,
      providerPaymentId: p.providerPaymentId,
      status: p.status,
      periodDays: p.periodDays,
      paidAt: p.paidAt ? p.paidAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
    }));
    const totalRevenuePaise = revenueAgg._sum.amountPaise ?? 0;

    return {
      entries,
      stats: computeLearningStats(published),
      subscriberCount,
      activeProCount,
      subscribers: subRows.map((s) => ({
        id: s.id,
        email: s.email,
        name: s.name,
        status: s.status,
        planCode: s.planCode,
        provider: s.provider,
        currentPeriodEnd: s.currentPeriodEnd ? s.currentPeriodEnd.toISOString() : null,
        createdAt: s.createdAt.toISOString(),
      })),
      totalRevenuePaise,
      payments,
    };
  }

  // Fallback for hot-reloaded dev process before restarting `next dev`
  const [rows, subRows] = await Promise.all([
    db.$queryRaw<RawLearningRow[]>`
      SELECT id, slug, date, title, topic, summary, explanationMd, keyTakeaway,
             tagsJson, resourcesJson, quizJson, timeSpentMins, confidence, accessTier,
             publicationStatus, createdAt, updatedAt
      FROM LearningEntry
      WHERE deletedAt IS NULL
      ORDER BY date DESC, createdAt DESC
    `,
    db.$queryRaw<
      {
        id: string;
        email: string;
        name: string | null;
        status: string;
        planCode: string | null;
        provider: string | null;
        currentPeriodEnd: Date | number | string | null;
        createdAt: Date | number | string;
      }[]
    >`
      SELECT id, email, name, status, planCode, provider, currentPeriodEnd, createdAt
      FROM LearningSubscriber
      ORDER BY createdAt DESC
      LIMIT 100
    `,
  ]);
  const entries = rows.map(mapRow);
  const published = entries.filter((e) => e.publicationStatus === "published");
  const nowMs = Date.now();
  const mappedSubs: LearningSubscriberRow[] = subRows.map((s) => ({
    id: s.id,
    email: s.email,
    name: s.name,
    status: s.status,
    planCode: s.planCode,
    provider: s.provider,
    currentPeriodEnd: s.currentPeriodEnd ? toIsoDateTime(s.currentPeriodEnd) : null,
    createdAt: toIsoDateTime(s.createdAt),
  }));
  const activeProCount = mappedSubs.filter(
    (s) =>
      s.status === "active" &&
      (!s.currentPeriodEnd || new Date(s.currentPeriodEnd).getTime() > nowMs)
  ).length;
  return {
    entries,
    stats: computeLearningStats(published),
    subscriberCount: mappedSubs.length,
    activeProCount,
    subscribers: mappedSubs,
    totalRevenuePaise: 0,
    payments: [],
  };
}

export async function getLearningEntryByIdAdmin(id: string): Promise<LearningEntryRecord | null> {
  if (db.learningEntry && typeof db.learningEntry.findFirst === "function") {
    const row = await db.learningEntry.findFirst({
      where: { id, deletedAt: null },
    });
    return row ? mapRow(row) : null;
  }
  const rows = await db.$queryRaw<RawLearningRow[]>`
    SELECT id, slug, date, title, topic, summary, explanationMd, keyTakeaway,
           tagsJson, resourcesJson, quizJson, timeSpentMins, confidence, accessTier,
           publicationStatus, createdAt, updatedAt
    FROM LearningEntry
    WHERE id = ${id} AND deletedAt IS NULL
    LIMIT 1
  `;
  return rows[0] ? mapRow(rows[0]) : null;
}
