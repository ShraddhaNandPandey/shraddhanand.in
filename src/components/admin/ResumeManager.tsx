"use client";

import { CheckCircle2, FileText, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { activateResumeVersionAction } from "@/server/actions/resume";

export type ResumeRow = {
  id: string;
  fileName: string;
  originalName: string;
  sizeKB: number;
  createdAt: string;
  isActive: boolean;
  downloadUrl: string;
};

/**
 * Resume management (v2 §9.2 #13) — upload, replace and activate resume
 * versions; the public /resume page links to the ACTIVE version only.
 * Until a real owner-approved PDF is active, public PDF actions stay
 * disabled (PH-02 — never a fabricated PDF).
 */
export function ResumeManager({ rows }: { rows: ResumeRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = async () => {
    const file = fileInput.current?.files?.[0];
    if (!file) {
      toast.error("Choose a PDF file first.");
      return;
    }
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Only PDF files are accepted for resume versions.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("folder", "resume");
      body.set("altText", notes);
      const response = await fetch("/api/admin/upload", { method: "POST", body });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; asset?: { id: string; originalName: string } };
      if (!response.ok || !payload.asset) {
        toast.error(payload.error ?? "Upload rejected — PDFs only, up to 10 MB.");
        return;
      }
      const { createResumeVersionAction } = await import("@/server/actions/resume");
      const created = await createResumeVersionAction(payload.asset.id, payload.asset.originalName, notes);
      if (!created.ok) {
        toast.error(created.error ?? "Could not register the resume version.");
        return;
      }
      toast.success("Resume version uploaded — it is NOT active until you activate it.");
      setNotes("");
      if (fileInput.current) fileInput.current.value = "";
      router.refresh();
    } catch {
      toast.error("Upload failed — network error.");
    } finally {
      setUploading(false);
    }
  };

  const activate = (row: ResumeRow) =>
    startTransition(async () => {
      const result = await activateResumeVersionAction(row.id);
      if (result.ok) {
        toast.success("Activated — the public /resume page now offers this PDF.");
        router.refresh();
      } else {
        toast.error(result.error ?? "Activation failed.");
      }
    });

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="resume-upload" className="rounded-xl border border-border bg-card p-5 shadow-e1">
        <h2 id="resume-upload" className="font-heading text-base font-semibold text-foreground">Upload a new version</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-faint">PDF only, up to 10 MB, validated by content sniffing. Uploading does not change the public page until the version is activated.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="resume-file">PDF file</Label>
            <Input id="resume-file" type="file" ref={fileInput} accept=".pdf,application/pdf" className="h-11" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="resume-notes">Version note</Label>
            <Input id="resume-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={200} placeholder="e.g. Updated projects section — March 2026" className="h-11" />
          </div>
        </div>
        <Button className="mt-4 h-11 px-5" disabled={uploading} onClick={() => void upload()}>
          {uploading ? "Uploading…" : (
            <>
              <Upload className="size-4" aria-hidden="true" /> Upload version
            </>
          )}
        </Button>
      </section>

      <section aria-labelledby="resume-versions">
        <h2 id="resume-versions" className="font-heading text-lg font-semibold text-foreground">Version history</h2>
        {rows.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-border-strong bg-card px-6 py-12 text-center">
            <FileText className="mx-auto size-8 text-ink-faint" aria-hidden="true" />
            <p className="mt-3 font-heading text-lg font-semibold text-foreground">No resume PDF uploaded yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink-muted">
              This matches PH-02 in the placeholder register: until a real, owner-approved PDF is uploaded and activated, the public /resume page keeps its print-first flow and the PDF buttons stay disabled — the site never fabricates a PDF.
            </p>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
                <div className="min-w-0 max-w-full flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 truncate text-sm font-medium text-ink">
                      {row.originalName}
                    </p>
                    {row.isActive ? (
                      <Badge variant="outline" className="shrink-0 border-success/30 bg-success-tint text-success">active</Badge>
                    ) : null}
                  </div>
                  <p className="break-all text-xs text-ink-faint">
                    {row.fileName} · {row.sizeKB} KB · uploaded {row.createdAt}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a href={row.downloadUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-300">
                    Preview
                  </a>
                  {!row.isActive ? (
                    <Button variant="outline" size="sm" className="h-9" disabled={pending} onClick={() => activate(row)}>
                      <CheckCircle2 className="size-4" aria-hidden="true" /> Activate
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
