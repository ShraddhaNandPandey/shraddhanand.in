import { NextResponse } from "next/server";
import { db } from "@/lib/adapters/db";
import { requireAdmin, UnauthorizedError } from "@/lib/adapters/auth";
import { imageDimensions, saveUpload, STORAGE_FOLDERS } from "@/lib/adapters/storage";
import { assertTrustedOrigin } from "@/lib/adapters/request-context";

export const runtime = "nodejs";

/**
 * Media upload API (AD-06) — requireAdmin, Origin check, MIME sniffing,
 * size caps, traversal-safe storage keys, MediaAsset metadata rows.
 * `requireAdmin()` runs before any processing (server-side authorization,
 * never hidden-UI security).
 */
export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    throw error;
  }

  const origin = assertTrustedOrigin(request);
  if (!origin.ok) {
    return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = form.get("file");
  const folderRaw = String(form.get("folder") || "misc");
  const altText = String(form.get("altText") || "").slice(0, 300) || null;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }
  if (!STORAGE_FOLDERS.includes(folderRaw as (typeof STORAGE_FOLDERS)[number])) {
    return NextResponse.json({ error: "Unknown folder." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let saved;
  try {
    saved = await saveUpload({
      bytes,
      declaredMime: file.type || "application/octet-stream",
      fileName: file.name || "upload",
      folder: folderRaw,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload rejected.";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const dims = imageDimensions(bytes, saved.detectedMime);
  const asset = await db.mediaAsset.create({
    data: {
      storageKey: saved.storageKey,
      folder: saved.folder,
      originalName: file.name.slice(0, 200) || "upload",
      mimeType: file.type || saved.detectedMime,
      detectedMime: saved.detectedMime,
      sizeBytes: saved.sizeBytes,
      widthPx: dims?.widthPx ?? null,
      heightPx: dims?.heightPx ?? null,
      altText,
      checksum: saved.checksum,
    },
  });

  return NextResponse.json(
    { ok: true, asset: { ...asset, url: `/api/media/${saved.storageKey}` } },
    { status: 201 }
  );
}
