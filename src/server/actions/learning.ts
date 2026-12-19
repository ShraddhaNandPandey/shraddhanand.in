"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import { requireAdmin, UnauthorizedError } from "@/lib/adapters/auth";
import { email as emailAdapter } from "@/lib/adapters/email";
import { absoluteUrl } from "@/lib/adapters/request-context";
import { writeAudit } from "@/lib/admin/audit";
import { revokeAllSubscriberSessions } from "@/lib/learning-auth";
import { toJson } from "@/lib/serialize";

export type LearningActionResult = {
  ok: boolean;
  id?: string;
  slug?: string;
  error?: string;
};

type GuardSuccess = {
  admin: Awaited<ReturnType<typeof requireAdmin>>;
  request: Request;
};

const learningSchema = z.object({
  id: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD."),
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(160),
  topic: z.string().trim().min(2, "Topic is required.").max(60),
  summary: z.string().trim().min(10, "Write a short 1-sentence summary in simple words.").max(400),
  explanationMd: z.string().trim().min(10, "Write the concept explanation.").max(30000),
  keyTakeaway: z.string().trim().max(400).optional().or(z.literal("")),
  tags: z.array(z.string().trim().min(1).max(40)).max(12),
  resources: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(120),
        url: z.string().trim().url().max(500),
      })
    )
    .max(10),
  quiz: z
    .array(
      z.object({
        question: z.string().trim().min(5).max(300),
        options: z.array(z.string().trim().min(1).max(240)).min(2).max(5),
        answerIndex: z.number().int().min(0).max(4),
        explanation: z.string().trim().min(3).max(400),
      })
    )
    .max(8)
    .optional(),
  timeSpentMins: z.number().int().min(1).max(1440).nullable().optional(),
  confidence: z.enum(["exploring", "understood", "applied"]),
  accessTier: z.enum(["free", "subscriber"]),
  publicationStatus: z.enum(["draft", "published", "archived"]),
});

function slugify(date: string, title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${date}-${base || "note"}`;
}

async function guard(): Promise<GuardSuccess | LearningActionResult> {
  try {
    const admin = await requireAdmin();
    const h = await headers();
    return { admin, request: new Request("http://internal.local/", { headers: h }) };
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return { ok: false, error: "Your session has expired. Please sign in again." };
    }
    throw err;
  }
}

function revalidateLearning(slug?: string) {
  revalidatePath("/");
  revalidatePath("/learning");
  revalidatePath("/admin/learning");
  revalidatePath("/sitemap.xml");
  if (slug) revalidatePath(`/learning/${slug}`);
}

export async function saveLearningEntryAction(
  input: z.infer<typeof learningSchema>
): Promise<LearningActionResult> {
  const ctx = await guard();
  if ("ok" in ctx) return ctx;

  const parsed = learningSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please check the form fields.",
    };
  }

  const data = parsed.data;

  try {
    if (data.id) {
      const existing = await db.learningEntry.findFirst({
        where: { id: data.id, deletedAt: null },
      });
      if (!existing) return { ok: false, error: "Entry not found." };

      const updated = await db.learningEntry.update({
        where: { id: data.id },
        data: {
          date: data.date,
          title: data.title,
          topic: data.topic,
          summary: data.summary,
          explanationMd: data.explanationMd,
          keyTakeaway: data.keyTakeaway ? data.keyTakeaway : null,
          tagsJson: toJson(data.tags),
          resourcesJson: toJson(data.resources),
          ...(data.quiz !== undefined ? { quizJson: toJson(data.quiz) } : {}),
          timeSpentMins: data.timeSpentMins ?? null,
          confidence: data.confidence,
          accessTier: data.accessTier,
          publicationStatus: data.publicationStatus,
        },
      });

      await writeAudit({
        admin: ctx.admin,
        action: "learning.update",
        entityType: "LearningEntry",
        entityId: updated.id,
        entityLabel: updated.title,
        metadata: { accessTier: updated.accessTier, status: updated.publicationStatus },
        request: ctx.request,
      });

      revalidateLearning(updated.slug);
      return { ok: true, id: updated.id, slug: updated.slug };
    }

    let candidateSlug = slugify(data.date, data.title);
    const conflict = await db.learningEntry.findUnique({ where: { slug: candidateSlug } });
    if (conflict) {
      candidateSlug = `${candidateSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const created = await db.learningEntry.create({
      data: {
        slug: candidateSlug,
        date: data.date,
        title: data.title,
        topic: data.topic,
        summary: data.summary,
        explanationMd: data.explanationMd,
        keyTakeaway: data.keyTakeaway ? data.keyTakeaway : null,
        tagsJson: toJson(data.tags),
        resourcesJson: toJson(data.resources),
        quizJson: toJson(data.quiz ?? []),
        timeSpentMins: data.timeSpentMins ?? null,
        confidence: data.confidence,
        accessTier: data.accessTier,
        publicationStatus: data.publicationStatus,
      },
    });

    await writeAudit({
      admin: ctx.admin,
      action: "learning.create",
      entityType: "LearningEntry",
      entityId: created.id,
      entityLabel: created.title,
      metadata: { accessTier: created.accessTier, status: created.publicationStatus },
      request: ctx.request,
    });

    revalidateLearning(created.slug);
    return { ok: true, id: created.id, slug: created.slug };
  } catch {
    return { ok: false, error: "Could not save learning entry." };
  }
}

export async function toggleLearningTierAction(
  id: string,
  nextTier: "free" | "subscriber"
): Promise<LearningActionResult> {
  const ctx = await guard();
  if ("ok" in ctx) return ctx;

  try {
    const updated = await db.learningEntry.update({
      where: { id },
      data: { accessTier: nextTier },
    });

    await writeAudit({
      admin: ctx.admin,
      action: "learning.tier_change",
      entityType: "LearningEntry",
      entityId: updated.id,
      entityLabel: updated.title,
      metadata: { accessTier: nextTier },
      request: ctx.request,
    });

    revalidateLearning(updated.slug);
    return { ok: true, id: updated.id, slug: updated.slug };
  } catch {
    return { ok: false, error: "Could not update access tier." };
  }
}

export async function deleteLearningEntryAction(id: string): Promise<LearningActionResult> {
  const ctx = await guard();
  if ("ok" in ctx) return ctx;

  try {
    const deleted = await db.learningEntry.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await writeAudit({
      admin: ctx.admin,
      action: "learning.delete",
      entityType: "LearningEntry",
      entityId: deleted.id,
      entityLabel: deleted.title,
      request: ctx.request,
    });

    revalidateLearning(deleted.slug);
    return { ok: true, id: deleted.id };
  } catch {
    return { ok: false, error: "Could not delete entry." };
  }
}

const grantProSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  days: z.union([z.literal(30), z.literal(365)]),
});

export async function grantLearningProAction(
  input: z.infer<typeof grantProSchema>
): Promise<LearningActionResult> {
  const ctx = await guard();
  if ("ok" in ctx) return ctx;

  const parsed = grantProSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid subscriber details.",
    };
  }

  const email = parsed.data.email.toLowerCase();
  const planCode = parsed.data.days === 365 ? "pro_yearly" : "pro_monthly";

  try {
    const existing = await db.learningSubscriber.findUnique({ where: { email } });
    const now = new Date();
    const base =
      existing &&
      existing.status === "active" &&
      existing.currentPeriodEnd &&
      existing.currentPeriodEnd.getTime() > now.getTime()
        ? existing.currentPeriodEnd
        : now;
    const nextPeriodEnd = new Date(
      base.getTime() + parsed.data.days * 24 * 60 * 60 * 1000
    );

    const subscriber = await db.learningSubscriber.upsert({
      where: { email },
      create: {
        email,
        status: "active",
        planCode,
        provider: "manual",
        currentPeriodEnd: nextPeriodEnd,
      },
      update: {
        status: "active",
        planCode,
        provider: existing?.provider || "manual",
        currentPeriodEnd: nextPeriodEnd,
      },
    });

    await writeAudit({
      admin: ctx.admin,
      action: "learning.subscriber_grant_pro",
      entityType: "LearningSubscriber",
      entityId: subscriber.id,
      entityLabel: subscriber.email,
      metadata: { days: parsed.data.days, planCode, currentPeriodEnd: nextPeriodEnd.toISOString() },
      request: ctx.request,
    });

    revalidateLearning();
    return { ok: true, id: subscriber.id };
  } catch {
    return { ok: false, error: "Could not grant Pro access right now." };
  }
}

export async function revokeLearningProAction(
  subscriberId: string
): Promise<LearningActionResult> {
  const ctx = await guard();
  if ("ok" in ctx) return ctx;

  try {
    const updated = await db.learningSubscriber.update({
      where: { id: subscriberId },
      data: {
        status: "canceled",
        currentPeriodEnd: new Date(),
      },
    });

    await revokeAllSubscriberSessions(subscriberId, "admin_revoked");

    await writeAudit({
      admin: ctx.admin,
      action: "learning.subscriber_revoke_pro",
      entityType: "LearningSubscriber",
      entityId: updated.id,
      entityLabel: updated.email,
      request: ctx.request,
    });

    revalidateLearning();
    return { ok: true, id: updated.id };
  } catch {
    return { ok: false, error: "Could not revoke Pro access." };
  }
}

export type LearningBroadcastResult = {
  ok: boolean;
  sentCount?: number;
  failedCount?: number;
  error?: string;
};

/**
 * 1-click Admin broadcast: emails today's published Daily Learning note
 * to active Pro members (and waitlist readers if the note is Free).
 */
export async function broadcastLearningNoteAction(
  entryId: string
): Promise<LearningBroadcastResult> {
  const ctx = await guard();
  if ("ok" in ctx) return ctx;

  try {
    const entry = await db.learningEntry.findFirst({
      where: { id: entryId, deletedAt: null, publicationStatus: "published" },
    });
    if (!entry) {
      return { ok: false, error: "Published learning entry not found." };
    }

    const now = new Date();
    const isProOnly = entry.accessTier === "subscriber";
    const recipients = await db.learningSubscriber.findMany({
      where: isProOnly
        ? {
            status: "active",
            OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
          }
        : {
            OR: [
              { status: "waitlist" },
              {
                status: "active",
                OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
              },
            ],
          },
      select: { email: true },
    });

    if (recipients.length === 0) {
      return {
        ok: false,
        error: isProOnly
          ? "No active Pro subscribers to notify yet."
          : "No subscribers on the list to notify yet.",
      };
    }

    const noteUrl = absoluteUrl(`/learning/${entry.slug}`);
    let sentCount = 0;
    let failedCount = 0;

    for (const r of recipients) {
      const res = await emailAdapter.send("learning-digest", {
        to: r.email,
        subject: `${isProOnly ? "[Pro] " : ""}${entry.title} — Daily Learning`,
        lines: [
          `Topic: ${entry.topic} · Date: ${entry.date}`,
          "",
          "In Simple Words:",
          entry.summary,
          "",
          `Read the full breakdown here: ${noteUrl}`,
        ],
      });
      if (res.status === "failed") failedCount += 1;
      else sentCount += 1;
    }

    await writeAudit({
      admin: ctx.admin,
      action: "learning.broadcast_sent",
      entityType: "LearningEntry",
      entityId: entry.id,
      entityLabel: entry.title,
      metadata: { sentCount, failedCount, accessTier: entry.accessTier },
      request: ctx.request,
    });

    return { ok: true, sentCount, failedCount };
  } catch {
    return { ok: false, error: "Could not send subscriber notification right now." };
  }
}
