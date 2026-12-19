"use client";

import { Loader2, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deleteMediaAssetAction, updateMediaAssetAction } from "@/server/actions/media";

export type MediaRow = {
  id: string;
  url: string;
  originalName: string;
  detectedMime: string;
  sizeKB: number;
  dimensions: string;
  folder: string;
  altText: string;
  createdAt: string;
};

const FOLDERS = ["profile", "projects", "research", "blog", "resume", "misc"] as const;

/** Media library interactions (v2 §9.2 #15): validated upload, alt text, reference-checked delete. */
export function MediaLibrary({ rows }: { rows: MediaRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [folder, setFolder] = useState<string>("misc");
  const [altText, setAltText] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<MediaRow | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = async () => {
    const file = fileInput.current?.files?.[0];
    if (!file) {
      toast.error("Choose a file first.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("folder", folder);
      body.set("altText", altText);
      const response = await fetch("/api/admin/upload", { method: "POST", body });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        toast.error(payload.error ?? "Upload rejected.");
        return;
      }
      toast.success("Uploaded and validated.");
      setAltText("");
      if (fileInput.current) fileInput.current.value = "";
      router.refresh();
    } catch {
      toast.error("Upload failed — network error.");
    } finally {
      setUploading(false);
    }
  };

  const saveAlt = (row: MediaRow, value: string) =>
    startTransition(async () => {
      const result = await updateMediaAssetAction(row.id, value);
      if (result.ok) {
        toast.success("Alt text saved.");
        router.refresh();
      } else {
        toast.error(result.error ?? "Save failed.");
      }
    });

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="upload-heading" className="rounded-xl border border-border bg-card p-5 shadow-e1">
        <h2 id="upload-heading" className="font-heading text-base font-semibold text-foreground">Upload</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-faint">
          PNG, JPEG, WebP, GIF and PDF up to 10 MB. The real file type is verified from the bytes (the declared type is never trusted); SVG is not accepted.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_180px]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="media-file">File</Label>
            <Input id="media-file" type="file" ref={fileInput} accept=".png,.jpg,.jpeg,.webp,.gif,.pdf" className="h-11" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="media-folder">Folder</Label>
            <select id="media-folder" value={folder} onChange={(event) => setFolder(event.target.value)} className="h-11 rounded-md border border-input bg-transparent px-3 text-sm">
              {FOLDERS.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="media-alt">Alt text / description</Label>
            <Input id="media-alt" value={altText} onChange={(event) => setAltText(event.target.value)} maxLength={300} placeholder="Describe the asset for accessibility" className="h-11" />
          </div>
        </div>
        <Button className="mt-4 h-11 px-5" disabled={uploading} onClick={() => void upload()}>
          {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
          {uploading ? "Uploading…" : "Upload"}
        </Button>
      </section>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-card px-6 py-14 text-center">
          <p className="font-heading text-lg font-semibold text-foreground">No media assets yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink-muted">
            Uploaded files appear here with previews, metadata and reference-checked deletion. Every upload is validated server-side.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <article key={row.id} className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-e1">
              <div className="flex h-40 items-center justify-center border-b border-border bg-bg-subtle">
                {row.detectedMime === "application/pdf" ? (
                  <span className="rounded-lg bg-error-tint px-3 py-1.5 text-xs font-semibold text-error">PDF</span>
                ) : (
                  <img src={row.url} alt={row.altText || row.originalName} className="max-h-40 w-auto object-contain p-2" loading="lazy" />
                )}
              </div>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <p className="truncate text-sm font-medium text-ink" title={row.originalName}>{row.originalName}</p>
                <p className="text-xs text-ink-faint">
                  {row.detectedMime} · {row.sizeKB} KB{row.dimensions ? ` · ${row.dimensions}` : ""} · {row.folder} · {row.createdAt}
                </p>
                <Input
                  defaultValue={row.altText}
                  placeholder="Alt text"
                  aria-label={`Alt text for ${row.originalName}`}
                  className="h-9 text-xs"
                  onBlur={(event) => {
                    if (event.target.value !== row.altText) saveAlt(row, event.target.value);
                  }}
                />
                <div className="mt-auto flex items-center justify-between pt-1">
                  <a href={row.url} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-300">
                    Open
                  </a>
                  <Button variant="ghost" size="sm" className="h-8 text-xs text-error" disabled={pending} onClick={() => setConfirmDelete(row)}>
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <AlertDialog open={confirmDelete !== null} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{confirmDelete?.originalName}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The asset is checked against every published reference first. Unreferenced files are removed from disk; referenced ones are only retired from the library.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-error text-white hover:bg-error/90"
              onClick={(event) => {
                event.preventDefault();
                const row = confirmDelete;
                setConfirmDelete(null);
                if (row) {
                  startTransition(async () => {
                    try {
                      const result = await deleteMediaAssetAction(row.id, true);
                      if (result.ok) toast.success("Asset deleted.");
                      else toast.error(result.error);
                      router.refresh();
                    } catch {
                      toast.error("Delete failed.");
                    }
                  });
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
