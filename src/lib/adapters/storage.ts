import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * AD-06 `storage` adapter — local disk in development, Supabase Storage in
 * production when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set.
 * MediaAsset rows keep storage keys either way.
 */

export const UPLOAD_ROOT = path.join(process.cwd(), "uploads");

function getSupabaseStorageConfig(): { url: string; serviceRoleKey: string; bucket: string } | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "portfolio-media";
  return { url, serviceRoleKey, bucket };
}

function encodeStorageKey(storageKey: string): string {
  return storageKey.split("/").map((segment) => encodeURIComponent(segment)).join("/");
}

export const STORAGE_FOLDERS = ["profile", "projects", "research", "blog", "resume", "misc"] as const;
export type StorageFolder = (typeof STORAGE_FOLDERS)[number];

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

/** Content types allowed for upload — SVG is deliberately excluded (script injection risk). */
export const ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
] as const;

const EXTENSION_FOR: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

export class StorageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageValidationError";
  }
}

/**
 * Sniff the real MIME type from magic bytes. The declared Content-Type is
 * never trusted on its own — unknown bytes yield "application/octet-stream",
 * which the allowlist rejects.
 */
export function detectMimeType(bytes: Uint8Array): string {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length >= 12) {
    const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  }
  if (bytes.length >= 6) {
    const gif = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
    if (gif === "GIF87a" || gif === "GIF89a") return "image/gif";
  }
  if (bytes.length >= 5) {
    const pdf = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4]);
    if (pdf === "%PDF-") return "application/pdf";
  }
  return "application/octet-stream";
}

/** Validate raw upload bytes + declared metadata. Throws StorageValidationError. */
export function validateUpload(input: {
  bytes: Uint8Array;
  declaredMime: string;
  fileName: string;
  folder: string;
}): { detectedMime: string; extension: string; checksum: string } {
  if (!STORAGE_FOLDERS.includes(input.folder as StorageFolder)) {
    throw new StorageValidationError("Unknown upload folder.");
  }
  if (input.bytes.byteLength === 0) {
    throw new StorageValidationError("Empty file.");
  }
  if (input.bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new StorageValidationError(`File exceeds the ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB limit.`);
  }
  const detectedMime = detectMimeType(input.bytes);
  if (!ALLOWED_MIME_TYPES.includes(detectedMime as (typeof ALLOWED_MIME_TYPES)[number])) {
    throw new StorageValidationError("File type is not allowed. Accepted: PNG, JPEG, WebP, GIF, PDF.");
  }
  const declaredAllowed = ALLOWED_MIME_TYPES.includes(input.declaredMime as (typeof ALLOWED_MIME_TYPES)[number]);
  if (declaredAllowed && detectedMime !== input.declaredMime) {
    // A deliberate mismatch between an allowlisted declaration and the real
    // bytes is a spoofing attempt — reject. Harmless wrong declarations are
    // fine: the sniffed type is authoritative and is what gets served.
    throw new StorageValidationError("Declared content type does not match the file contents.");
  }
  const safeName = path.basename(input.fileName).replace(/[^\w.\- ]+/g, "_");
  if (!safeName || safeName === "." || safeName.startsWith(".")) {
    throw new StorageValidationError("Invalid file name.");
  }
  return {
    detectedMime,
    extension: EXTENSION_FOR[detectedMime],
    checksum: createHash("sha256").update(input.bytes).digest("hex"),
  };
}

export function storagePath(storageKey: string): string {
  // storageKey format: "<folder>/<uuid>.<ext>" — reject traversal attempts.
  const normalized = path.normalize(storageKey);
  if (normalized.startsWith("..") || path.isAbsolute(normalized) || normalized.split(path.sep).includes("..")) {
    throw new StorageValidationError("Invalid storage key.");
  }
  const resolved = path.join(UPLOAD_ROOT, normalized);
  if (!resolved.startsWith(UPLOAD_ROOT + path.sep)) {
    throw new StorageValidationError("Invalid storage key.");
  }
  return resolved;
}

export async function saveUpload(
  input: { bytes: Uint8Array; declaredMime: string; fileName: string; folder: string }
): Promise<{ storageKey: string; detectedMime: string; sizeBytes: number; checksum: string; folder: StorageFolder }> {
  const info = validateUpload(input);
  const folder = input.folder as StorageFolder;
  const storageKey = `${folder}/${randomUUID()}.${info.extension}`;
  const target = storagePath(storageKey);
  const supabase = getSupabaseStorageConfig();
  if (supabase) {
    const endpoint = `${supabase.url}/storage/v1/object/${encodeURIComponent(supabase.bucket)}/${encodeStorageKey(storageKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${supabase.serviceRoleKey}`,
        apikey: supabase.serviceRoleKey,
        "Content-Type": info.detectedMime,
        "x-upsert": "true",
      },
      body: Buffer.from(input.bytes),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      throw new Error(`Supabase Storage upload failed (${res.status}).`);
    }
  } else {
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, input.bytes);
  }
  return {
    storageKey,
    detectedMime: info.detectedMime,
    sizeBytes: input.bytes.byteLength,
    checksum: info.checksum,
    folder,
  };
}

export async function removeUpload(storageKey: string): Promise<void> {
  const target = storagePath(storageKey);
  const supabase = getSupabaseStorageConfig();
  if (supabase) {
    const endpoint = `${supabase.url}/storage/v1/object/${encodeURIComponent(supabase.bucket)}/${encodeStorageKey(storageKey)}`;
    const res = await fetch(endpoint, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${supabase.serviceRoleKey}`,
        apikey: supabase.serviceRoleKey,
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`Supabase Storage delete failed (${res.status}).`);
    }
    return;
  }
  if (existsSync(target)) {
    await unlink(target);
  }
}

export async function readUpload(storageKey: string): Promise<Uint8Array> {
  const target = storagePath(storageKey);
  const supabase = getSupabaseStorageConfig();
  if (supabase) {
    const endpoint = `${supabase.url}/storage/v1/object/${encodeURIComponent(supabase.bucket)}/${encodeStorageKey(storageKey)}`;
    const res = await fetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${supabase.serviceRoleKey}`,
        apikey: supabase.serviceRoleKey,
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      throw new Error(`Supabase Storage read failed (${res.status}).`);
    }
    return new Uint8Array(await res.arrayBuffer());
  }
  const buffer = await readFile(target);
  return new Uint8Array(buffer);
}

/** Public URL served through the validated media route handler. */
export function publicUrl(storageKey: string): string {
  return `/api/media/${storageKey}`;
}

export const storage = {
  save: saveUpload,
  remove: removeUpload,
  read: readUpload,
  publicUrl,
  validate: validateUpload,
  detectMimeType,
};

/** PNG/JPEG dimension probe (header parse — no image library dependency). */
export function imageDimensions(bytes: Uint8Array, mime: string): { widthPx: number; heightPx: number } | null {
  try {
    if (mime === "image/png" && bytes.length >= 24) {
      return { widthPx: (bytes[16]! << 24 | bytes[17]! << 16 | bytes[18]! << 8 | bytes[19]!) >>> 0, heightPx: (bytes[20]! << 24 | bytes[21]! << 16 | bytes[22]! << 8 | bytes[23]!) >>> 0 };
    }
    if (mime === "image/jpeg") {
      let offset = 2;
      while (offset + 3 < bytes.length) {
        if (bytes[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = bytes[offset + 1];
        if (marker === undefined) break;
        if (marker === 0xff) {
          offset += 1;
          continue;
        }
        if (marker === 0xd9 || marker === 0xda) break; // EOI / SOS
        if (marker === 0x00 || marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          offset += 2;
          continue;
        }
        const len = (bytes[offset + 2]! << 8) | bytes[offset + 3]!;
        if (len < 2) break;
        if (
          marker >= 0xc0 &&
          marker <= 0xcf &&
          marker !== 0xc4 &&
          marker !== 0xc8 &&
          marker !== 0xcc &&
          offset + 8 < bytes.length
        ) {
          const height = (bytes[offset + 5]! << 8) | bytes[offset + 6]!;
          const width = (bytes[offset + 7]! << 8) | bytes[offset + 8]!;
          return { widthPx: width, heightPx: height };
        }
        offset += 2 + len;
      }
    }
  } catch {
    return null;
  }
  return null;
}
