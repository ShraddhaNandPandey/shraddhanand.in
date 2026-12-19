"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/adapters/db";
import { requireAdmin, UnauthorizedError } from "@/lib/adapters/auth";
import { writeAudit } from "@/lib/admin/audit";
import { removeUpload } from "@/lib/adapters/storage";

export type SaveResult = { ok: boolean; error?: string };

async function guard() {
  try {
    return { admin: await requireAdmin() };
  } catch (error) {
    if (error instanceof UnauthorizedError) return { error: "Your session has expired. Please sign in again." };
    throw error;
  }
}

/** Register an uploaded PDF as a resume version (inactive until activated). */
export async function createResumeVersionAction(assetId: string, originalName: string, notes: string): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };

  const asset = await db.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset || asset.detectedMime !== "application/pdf") {
    return { ok: false, error: "The uploaded file is not a valid PDF." };
  }
  if (await db.resumeVersion.findUnique({ where: { storageKey: asset.storageKey } })) {
    return { ok: false, error: "This file is already registered as a resume version." };
  }

  await db.resumeVersion.create({
    data: {
      fileName: asset.storageKey,
      originalName: originalName.slice(0, 200),
      storageKey: asset.storageKey,
      mimeType: asset.detectedMime,
      sizeBytes: asset.sizeBytes,
      fileHash: asset.checksum,
      isActive: false,
      uploadedByAdminId: guarded.admin.id,
      notes: notes.slice(0, 200) || null,
    },
  });
  await writeAudit({
    admin: guarded.admin, action: "resume.version_uploaded", entityType: "ResumeVersion",
    entityId: asset.storageKey, entityLabel: originalName, metadata: { active: false },
  });
  revalidatePath("/admin/resume");
  return { ok: true };
}

/** Activate a version — exactly one is active at a time. */
export async function activateResumeVersionAction(versionId: string): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };
  const version = await db.resumeVersion.findUnique({ where: { id: versionId } });
  if (!version) return { ok: false, error: "Version not found." };

  const currentActive = await db.resumeVersion.findFirst({ where: { isActive: true } });

  // Sequential update (SQLite serializes writes): deactivate all, activate target.
  await db.resumeVersion.updateMany({ where: { isActive: true }, data: { isActive: false } });
  await db.resumeVersion.update({ where: { id: versionId }, data: { isActive: true, activatedAt: new Date() } });

  await writeAudit({
    admin: guarded.admin, action: "resume.activated", entityType: "ResumeVersion",
    entityId: versionId, entityLabel: version.originalName,
    metadata: { previous: currentActive?.id ?? null },
  });
  revalidatePath("/resume");
  revalidatePath("/admin/resume");
  return { ok: true };
}

/** Delete a version (never the active one without deactivating first). */
export async function deleteResumeVersionAction(versionId: string): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };
  const version = await db.resumeVersion.findUnique({ where: { id: versionId } });
  if (!version) return { ok: false, error: "Version not found." };
  if (version.isActive) return { ok: false, error: "Activate another version before deleting this one." };

  await db.resumeVersion.delete({ where: { id: versionId } });
  await removeUpload(version.storageKey).catch(() => undefined);
  await db.mediaAsset.updateMany({ where: { storageKey: version.storageKey }, data: { deletedAt: new Date() } });
  await writeAudit({
    admin: guarded.admin, action: "resume.version_deleted", entityType: "ResumeVersion",
    entityId: versionId, entityLabel: version.originalName,
  });
  revalidatePath("/admin/resume");
  return { ok: true };
}
