import { NextResponse } from "next/server";
import { db } from "@/lib/adapters/db";
import { readUpload, storagePath } from "@/lib/adapters/storage";

export const runtime = "nodejs";

const CONTENT_TYPES: Record<string, string> = {
  "image/png": "image/png",
  "image/jpeg": "image/jpeg",
  "image/webp": "image/webp",
  "image/gif": "image/gif",
  "application/pdf": "application/pdf",
};

/**
 * Media serving — DB-validated storage keys only (no direct disk mapping of
 * arbitrary paths). Traversal-safe: the key must match a MediaAsset row and
 * resolve inside uploads/; the served content type is the SNIFFED type.
 */
export async function GET(_request: Request, context: { params: Promise<{ key: string[] }> }) {
  const { key } = await context.params;
  // Storage keys contain a folder segment ("misc/<uuid>.png") — the catch-all
  // route joins the segments back before the DB-validated lookup.
  let storageKey: string;
  try {
    storageKey = key.map((segment) => decodeURIComponent(segment)).join("/");
  } catch (error) {
    if (error instanceof URIError) {
      return NextResponse.json({ error: "Invalid media key" }, { status: 400 });
    }
    throw error;
  }

  const asset = await db.mediaAsset.findFirst({
    where: { storageKey, deletedAt: null },
  });
  if (!asset) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    storagePath(storageKey); // traversal check
    const bytes = await readUpload(storageKey);
    const contentType = CONTENT_TYPES[asset.detectedMime] ?? "application/octet-stream";
    return new NextResponse(bytes as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
