"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import { requireAdmin, UnauthorizedError } from "@/lib/adapters/auth";
import { writeAudit } from "@/lib/admin/audit";

export type SaveResult = { ok: boolean; error?: string };

const STATUSES = ["new", "reviewed", "contacted", "in_discussion", "proposal_sent", "converted", "closed"] as const;

async function guard() {
  try {
    return { admin: await requireAdmin() };
  } catch (error) {
    if (error instanceof UnauthorizedError) return { error: "Your session has expired. Please sign in again." };
    throw error;
  }
}

export async function setInquiryStatusAction(inquiryId: string, status: (typeof STATUSES)[number]): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };
  if (!STATUSES.includes(status)) return { ok: false, error: "Unknown status." };

  const inquiry = await db.inquiry.findUnique({ where: { id: inquiryId } });
  if (!inquiry) return { ok: false, error: "Inquiry not found." };

  await db.inquiry.update({ where: { id: inquiryId }, data: { status } });
  await writeAudit({
    admin: guarded.admin, action: "inquiry.status_update", entityType: "Inquiry",
    entityId: inquiryId, entityLabel: inquiry.subject,
    metadata: { from: inquiry.status, to: status },
  });
  revalidatePath("/admin/inquiries");
  revalidatePath(`/admin/inquiries/${inquiryId}`);
  revalidatePath("/admin");
  return { ok: true };
}

const noteSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  kind: z.enum(["note", "follow_up"]),
});

export async function addInquiryNoteAction(inquiryId: string, values: { body: string; kind: "note" | "follow_up" }): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };
  const parsed = noteSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Note text is required (max 2000 characters)." };

  const inquiry = await db.inquiry.findUnique({ where: { id: inquiryId } });
  if (!inquiry) return { ok: false, error: "Inquiry not found." };

  await db.inquiryNote.create({
    data: {
      inquiryId,
      kind: parsed.data.kind,
      body: parsed.data.body,
      createdByAdminId: guarded.admin.id,
    },
  });
  await writeAudit({
    admin: guarded.admin, action: `inquiry.${parsed.data.kind}_added`, entityType: "Inquiry",
    entityId: inquiryId, entityLabel: inquiry.subject, metadata: { kind: parsed.data.kind },
    // Note contents are internal CRM data — never copied into audit metadata.
  });
  revalidatePath(`/admin/inquiries/${inquiryId}`);
  return { ok: true };
}

export async function archiveInquiryAction(inquiryId: string): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };
  const inquiry = await db.inquiry.findUnique({ where: { id: inquiryId } });
  if (!inquiry) return { ok: false, error: "Inquiry not found." };

  await db.inquiry.update({
    where: { id: inquiryId },
    data: inquiry.archivedAt ? { archivedAt: null } : { archivedAt: new Date(), status: inquiry.status === "new" ? "closed" : inquiry.status },
  });
  await writeAudit({
    admin: guarded.admin, action: inquiry.archivedAt ? "inquiry.unarchive" : "inquiry.archive",
    entityType: "Inquiry", entityId: inquiryId, entityLabel: inquiry.subject,
  });
  revalidatePath("/admin/inquiries");
  revalidatePath(`/admin/inquiries/${inquiryId}`);
  return { ok: true };
}

export async function deleteInquiryNoteAction(noteId: string): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };
  const note = await db.inquiryNote.findUnique({ where: { id: noteId } });
  if (!note) return { ok: false, error: "Note not found." };
  await db.inquiryNote.delete({ where: { id: noteId } });
  await writeAudit({
    admin: guarded.admin, action: "inquiry.note_deleted", entityType: "InquiryNote",
    entityId: noteId, entityLabel: note.inquiryId, metadata: { kind: note.kind },
  });
  revalidatePath(`/admin/inquiries/${note.inquiryId}`);
  return { ok: true };
}
