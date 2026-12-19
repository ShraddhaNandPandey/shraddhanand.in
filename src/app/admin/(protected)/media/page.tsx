import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { MediaLibrary, type MediaRow } from "@/components/admin/MediaLibrary";

export const metadata: Metadata = { title: "Media" };
export const dynamic = "force-dynamic";

/** Media library (v2 §9.2 #15). */
export default async function AdminMediaPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const assets = await db.mediaAsset.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 120,
  });

  const rows: MediaRow[] = assets.map((asset) => ({
    id: asset.id,
    url: `/api/media/${asset.storageKey}`,
    originalName: asset.originalName,
    detectedMime: asset.detectedMime,
    sizeKB: Math.max(1, Math.round(asset.sizeBytes / 1024)),
    dimensions: asset.widthPx && asset.heightPx ? `${asset.widthPx}×${asset.heightPx}` : "",
    folder: asset.folder,
    altText: asset.altText ?? "",
    createdAt: asset.createdAt.toLocaleDateString("en-GB", { month: "short", day: "numeric" }),
  }));

  return (
    <>
      <AdminPageHeader
        title="Media library"
        description="Upload, preview, describe and delete approved assets. Files live on disk with MediaAsset metadata rows; deletion is reference-checked against published content."
      />
      <MediaLibrary rows={rows} />
    </>
  );
}
