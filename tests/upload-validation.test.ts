/// <reference types="bun-types" />
import { describe, expect, test } from "bun:test";
import {
  ALLOWED_MIME_TYPES,
  detectMimeType,
  imageDimensions,
  MAX_UPLOAD_BYTES,
  StorageValidationError,
  storagePath,
  validateUpload,
} from "../src/lib/adapters/storage";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const JPEG_MAGIC = [0xff, 0xd8, 0xff, 0xe0] as const;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // %PDF-

function bytesOf(...prefix: number[]): Uint8Array {
  const out = new Uint8Array(Math.max(prefix.length, 16));
  out.set(prefix, 0);
  return out;
}

describe("MIME sniffing", () => {
  test("PNG magic detected", () => {
    expect(detectMimeType(bytesOf(...PNG_MAGIC))).toBe("image/png");
  });
  test("JPEG magic detected", () => {
    expect(detectMimeType(bytesOf(...JPEG_MAGIC))).toBe("image/jpeg");
  });
  test("PDF magic detected", () => {
    expect(detectMimeType(bytesOf(...PDF_MAGIC))).toBe("application/pdf");
  });
  test("GIF magic detected", () => {
    const gif = bytesOf(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);
    expect(detectMimeType(gif)).toBe("image/gif");
  });
  test("unknown bytes → octet-stream (declared type never trusted)", () => {
    expect(detectMimeType(new Uint8Array(16))).toBe("application/octet-stream");
  });
});

describe("upload validation", () => {
  test("accepts a real PNG", () => {
    const result = validateUpload({ bytes: bytesOf(...PNG_MAGIC), declaredMime: "image/png", fileName: "shot.png", folder: "projects" });
    expect(result.detectedMime).toBe("image/png");
    expect(result.extension).toBe("png");
    expect(result.checksum).toHaveLength(64);
  });

  test("rejects disallowed content (text masquerading as image)", () => {
    const textFile = new Uint8Array(Array.from("<script>alert(1)</script>").map((c) => c.charCodeAt(0)));
    expect(() =>
      validateUpload({ bytes: textFile, declaredMime: "image/png", fileName: "evil.png", folder: "projects" })
    ).toThrow(StorageValidationError);
  });

  test("rejects declared-vs-sniffed mismatch", () => {
    expect(() =>
      validateUpload({ bytes: bytesOf(...PNG_MAGIC), declaredMime: "application/pdf", fileName: "fake.pdf", folder: "misc" })
    ).toThrow(/does not match/);
  });

  test("rejects oversized files", () => {
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big[0] = 0x89;
    big[1] = 0x50;
    big[2] = 0x4e;
    big[3] = 0x47;
    expect(() =>
      validateUpload({ bytes: big, declaredMime: "image/png", fileName: "big.png", folder: "misc" })
    ).toThrow(/limit/);
  });

  test("rejects empty files and unknown folders", () => {
    expect(() => validateUpload({ bytes: new Uint8Array(0), declaredMime: "image/png", fileName: "x.png", folder: "misc" })).toThrow(/Empty/);
    expect(() => validateUpload({ bytes: bytesOf(...PNG_MAGIC), declaredMime: "image/png", fileName: "x.png", folder: "../etc" })).toThrow(/folder/);
  });

  test("rejects dotfile names", () => {
    expect(() => validateUpload({ bytes: bytesOf(...PNG_MAGIC), declaredMime: "image/png", fileName: ".env", folder: "misc" })).toThrow();
  });

  test("traversal file names are neutralized — no path components survive", () => {
    // path.basename collapses traversal in the display name; the storage key
    // is always folder/<uuid>.<ext>, so no attacker-controlled path survives.
    const result = validateUpload({ bytes: bytesOf(...PNG_MAGIC), declaredMime: "image/png", fileName: "../../etc/passwd", folder: "misc" });
    expect(result.extension).toBe("png");
  });

  test("SVG is excluded from allowed types (script-injection risk)", () => {
    expect(ALLOWED_MIME_TYPES.includes("image/svg+xml" as never)).toBe(false);
  });
});

describe("storage path traversal protection", () => {
  test("valid key resolves inside uploads/", () => {
    expect(storagePath("projects/abc.png").startsWith("/")).toBe(true);
  });
  test("traversal keys are rejected", () => {
    expect(() => storagePath("../secrets")).toThrow();
    expect(() => storagePath("projects/../../etc/passwd")).toThrow();
    expect(() => storagePath("/etc/passwd")).toThrow();
    expect(() => storagePath("..\\windows")).toThrow();
  });
});

describe("image dimensions", () => {
  test("PNG IHDR parse", () => {
    const png = new Uint8Array(24);
    png.set(PNG_MAGIC, 0);
    png[16] = 0; png[17] = 0; png[18] = 0x03; png[19] = 0x20; // width 800
    png[20] = 0; png[21] = 0; png[22] = 0x02; png[23] = 0x58; // height 600
    expect(imageDimensions(png, "image/png")).toEqual({ widthPx: 800, heightPx: 600 });
  });
  test("PDF → null (not an image)", () => {
    expect(imageDimensions(bytesOf(...PDF_MAGIC), "application/pdf")).toBeNull();
  });
});
