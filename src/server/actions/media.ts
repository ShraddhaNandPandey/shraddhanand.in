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

/** References across every model that can point at a MediaAsset. */
async function findReferences(assetId: string): Promise<string[]> {
  const [inProjects, inResearch, inBlogCovers, asProfile, asOg] = await Promise.all([
    db.projectMedia.count({ where: { assetId } }),
    db.researchMedia.count({ where: { assetId } }),
    db.blogPost.count({ where: { coverAssetId: assetId } }),
    db.profile.count({ where: { profileImageAssetId: assetId } }),
    db.siteSettings.count({ where: { ogImageAssetId: assetId } }),
  ]);
  const refs: string[] = [];
  if (inProjects) refs.push("project galleries");
  if (inResearch) refs.push("research documents");
  if (inBlogCovers) refs.push("blog covers");
  if (asProfile) refs.push("the profile image");
  if (asOg) refs.push("the social share image");
  return refs;
}

export async function deleteMediaAssetAction(assetId: string, force: boolean): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };

  const asset = await db.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset) return { ok: false, error: "Asset not found." };

  const refs = await findReferences(assetId);
  if (refs.length > 0 && !force) {
    return { ok: false, error: `This asset is still referenced by ${refs.join(", ")}. Remove those references first, or delete with confirmation.` };
  }

  // Hard cleanup only when unreferenced; otherwise soft-delete keeps history.
  try {
    if (refs.length === 0) {
      await removeUpload(asset.storageKey);
      await db.mediaAsset.delete({ where: { id: assetId } });
    } else {
      await db.mediaAsset.update({ where: { id: assetId }, data: { deletedAt: new Date() } });
    }
  } catch {
    await db.mediaAsset.update({ where: { id: assetId }, data: { deletedAt: new Date() } });
  }

  await writeAudit({
    admin: guarded.admin, action: "media.delete", entityType: "MediaAsset",
    entityId: assetId, entityLabel: asset.originalName,
    metadata: { hardDelete: refs.length === 0, stillReferenced: refs },
  });
  revalidatePath("/admin/media");
  return { ok: true };
}

export async function updateMediaAssetAction(assetId: string, altText: string): Promise<SaveResult> {
  const guarded = await guard();
  if ("error" in guarded) return { ok: false, error: guarded.error };
  const asset = await db.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset) return { ok: false, error: "Asset not found." };
  await db.mediaAsset.update({ where: { id: assetId }, data: { altText: altText.slice(0, 300) || null } });
  await writeAudit({
    admin: guarded.admin, action: "media.update", entityType: "MediaAsset",
    entityId: assetId, entityLabel: asset.originalName, metadata: { fields: ["altText"] },
  });
  revalidatePath("/admin/media");
  return { ok: true };
}

/** Reference info for the library UI. */
export async function mediaReferences(assetId: string): Promise<string[]> {
  await requireAdmin();
  return findReferences(assetId);
}
