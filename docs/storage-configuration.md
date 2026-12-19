# Storage configuration guide

## Sandbox (current implementation)

`src/lib/adapters/storage.ts` — local-disk adapter:

- Upload root: `./uploads` (gitignored); folders: profile, projects, research,
  blog, resume, misc.
- Validation on every upload: declared Content-Type is never trusted — real
  MIME is sniffed from magic bytes; allowlist = PNG / JPEG / WebP / GIF / PDF;
  **SVG deliberately excluded** (script-injection risk); 10 MB cap.
- Serving: `/api/media/[...key]` resolves the key against a `MediaAsset` row
  (no arbitrary disk mapping), re-checks traversal, serves the SNIFFED type
  with `Cache-Control: public, max-age=31536000, immutable` and nosniff.
- Deletion: soft-delete in the CMS; referenced media is protected — the admin
  media library blocks deleting assets still referenced by content.
- `next/image` adoption note: every current public visual is an inline-SVG
  branded cover (`BrandedCover`) or the monogram emblem — there are no raster
  media on public pages yet (profile photo PH-01 pending). When the first
  raster asset ships, render it through `next/image` against the media route.

## Production swap (documented, gated)

Re-implement the same interface on **Supabase Storage** (AD-06):

1. Create the bucket (e.g. `portfolio-media`) with folders matching
   `STORAGE_FOLDERS`.
2. Policies: public read for public assets; keep private assets private —
   never upload MDL material or private owner documents to public storage.
3. `MediaAsset` rows keep their storage keys; only the adapter changes, so no
   content migration of URLs is required.
4. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (SECRET,
   server-side only), `SUPABASE_STORAGE_BUCKET` in Vercel.
5. Verify upload, retrieval, deletion and reference-protection in Preview
   before enabling in Production.

Backups for objects: see `download/BACKUP-AND-ROLLBACK-RUNBOOK.md`.
