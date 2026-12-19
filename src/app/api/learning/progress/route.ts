import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import { assertTrustedOrigin } from "@/lib/adapters/request-context";
import { getSubscriberSession } from "@/lib/learning-auth";

const progressSchema = z.object({
  entryId: z.string().uuid(),
  isRead: z.boolean().optional(),
  isBookmarked: z.boolean().optional(),
});

/**
 * POST /api/learning/progress
 * Updates the signed-in Pro subscriber's read/bookmark state for a learning note.
 */
export async function POST(request: Request) {
  const originCheck = assertTrustedOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { ok: false, error: originCheck.reason ?? "Untrusted origin." },
      { status: 403 }
    );
  }

  const session = await getSubscriberSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Sign in as a Pro member to save progress and bookmarks." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json().catch(() => null)) as unknown;
    const parsed = progressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid progress payload." },
        { status: 400 }
      );
    }

    const { entryId, isRead, isBookmarked } = parsed.data;
    const subscriberId = session.subscriber.id;
    const now = new Date();

    const entryExists =
      Boolean(db.learningEntry) && typeof db.learningEntry.findFirst === "function"
        ? await db.learningEntry.findFirst({
            where: { id: entryId, publicationStatus: "published", deletedAt: null },
            select: { id: true },
          })
        : (
            await db.$queryRaw<{ id: string }[]>`
              SELECT id FROM LearningEntry
              WHERE id = ${entryId} AND publicationStatus = 'published' AND deletedAt IS NULL
              LIMIT 1
            `
          )[0];

    if (!entryExists) {
      return NextResponse.json(
        { ok: false, error: "Learning entry not found." },
        { status: 404 }
      );
    }

    const hasDelegate =
      Boolean(db.learningProgress) &&
      typeof db.learningProgress.upsert === "function";

    if (hasDelegate) {
      const existing = await db.learningProgress.findUnique({
        where: { subscriberId_entryId: { subscriberId, entryId } },
      });

      const nextRead = isRead !== undefined ? isRead : (existing?.isRead ?? false);
      const nextBookmarked =
        isBookmarked !== undefined ? isBookmarked : (existing?.isBookmarked ?? false);

      const saved = await db.learningProgress.upsert({
        where: { subscriberId_entryId: { subscriberId, entryId } },
        create: {
          subscriberId,
          entryId,
          isRead: nextRead,
          isBookmarked: nextBookmarked,
          readAt: nextRead ? now : null,
        },
        update: {
          isRead: nextRead,
          isBookmarked: nextBookmarked,
          readAt: nextRead ? (existing?.readAt ?? now) : null,
        },
      });

      return NextResponse.json({
        ok: true,
        isRead: saved.isRead,
        isBookmarked: saved.isBookmarked,
      });
    }

    // Raw SQL fallback for hot-reloaded dev before restarting `next dev`
    const existingRows = await db.$queryRaw<
      { id: string; isRead: number; isBookmarked: number; readAt: string | null }[]
    >`
      SELECT id, isRead, isBookmarked, readAt
      FROM LearningProgress
      WHERE subscriberId = ${subscriberId} AND entryId = ${entryId}
      LIMIT 1
    `;
    const cur = existingRows[0];
    const nextRead = isRead !== undefined ? isRead : Boolean(cur?.isRead);
    const nextBookmarked =
      isBookmarked !== undefined ? isBookmarked : Boolean(cur?.isBookmarked);
    const nowIso = now.toISOString();
    const nextReadAt = nextRead ? (cur?.readAt ?? nowIso) : null;

    if (cur) {
      await db.$executeRaw`
        UPDATE LearningProgress
        SET isRead = ${nextRead ? 1 : 0},
            isBookmarked = ${nextBookmarked ? 1 : 0},
            readAt = ${nextReadAt},
            updatedAt = ${nowIso}
        WHERE id = ${cur.id}
      `;
    } else {
      const id = randomUUID();
      await db.$executeRaw`
        INSERT INTO LearningProgress (id, subscriberId, entryId, isRead, isBookmarked, readAt, createdAt, updatedAt)
        VALUES (${id}, ${subscriberId}, ${entryId}, ${nextRead ? 1 : 0}, ${nextBookmarked ? 1 : 0}, ${nextReadAt}, ${nowIso}, ${nowIso})
        ON CONFLICT (subscriberId, entryId) DO UPDATE SET
          isRead = excluded.isRead,
            isBookmarked = excluded.isBookmarked,
          readAt = COALESCE(LearningProgress.readAt, excluded.readAt),
          updatedAt = excluded.updatedAt
      `;
    }

    return NextResponse.json({
      ok: true,
      isRead: nextRead,
      isBookmarked: nextBookmarked,
    });
  } catch (err) {
    console.error("[api/learning/progress] Failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not save reading progress right now." },
      { status: 500 }
    );
  }
}
