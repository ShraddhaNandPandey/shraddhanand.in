"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { addInquiryNoteAction, archiveInquiryAction, deleteInquiryNoteAction, setInquiryStatusAction } from "@/server/actions/inquiries";

const STATUS_OPTIONS = ["new", "reviewed", "contacted", "in_discussion", "proposal_sent", "converted", "closed"] as const;

/**
 * Inquiry CRM detail interactions (v2 §9.2 #14): status workflow, internal
 * notes and follow-up activity, archiving. Notes are internal-only — never
 * public, never AI knowledge (register §C).
 */
export function InquiryActions({
  inquiryId,
  status,
  archived,
}: {
  inquiryId: string;
  status: string;
  archived: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [noteDraft, setNoteDraft] = useState("");
  const [noteKind, setNoteKind] = useState<"note" | "follow_up">("note");

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string, onSuccess?: () => void) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) {
        onSuccess?.();
        toast.success(success);
        router.refresh();
      } else {
        toast.error(result.error ?? "Action failed.");
      }
    });

  const submitNote = () => {
    const body = noteDraft.trim();
    if (!body) {
      toast.error("Write the note text first.");
      return;
    }
    void run(
      () => addInquiryNoteAction(inquiryId, { body, kind: noteKind }),
      noteKind === "note" ? "Internal note added." : "Follow-up recorded.",
      () => setNoteDraft("")
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border border-border bg-card p-5 shadow-e1">
        <h2 className="font-heading text-base font-semibold text-foreground">Status workflow</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              disabled={pending}
              onClick={() => run(() => setInquiryStatusAction(inquiryId, option), `Status set to ${option.replace("_", " ")}.`)}
              aria-pressed={status === option}
              className={
                status === option
                  ? "inline-flex min-h-9 items-center rounded-full bg-brand-600 px-3 text-xs font-semibold text-white outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  : "inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 text-xs font-medium text-ink-muted outline-none hover:border-border-strong focus-visible:ring-[3px] focus-visible:ring-ring/50"
              }
            >
              {option.replace("_", " ")}
            </button>
          ))}
        </div>
        <Button variant="outline" className="mt-4 h-11" disabled={pending} onClick={() => run(() => archiveInquiryAction(inquiryId), archived ? "Unarchived." : "Archived.")}>
          {archived ? "Unarchive inquiry" : "Archive inquiry"}
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-e1">
        <h2 className="font-heading text-base font-semibold text-foreground">Add internal note or follow-up</h2>
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="note-kind" className="text-xs text-ink-muted">Type</Label>
            <Select value={noteKind} onValueChange={(value) => setNoteKind(value as "note" | "follow_up")}>
              <SelectTrigger id="note-kind" className="h-10 w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="note">Internal note</SelectItem>
                <SelectItem value="follow_up">Follow-up activity</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Textarea
            id="note-body"
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            rows={4}
            maxLength={2000}
            placeholder={noteKind === "note" ? "Private context — never public, never in the AI knowledge base…" : "What happened in this follow-up (call, email, meeting)…"}
          />
          <Button className="h-11 self-start px-5" disabled={pending} onClick={submitNote}>
            Add {noteKind === "note" ? "note" : "follow-up"}
          </Button>
          <p className="text-xs text-ink-faint">Notes are visible only in this admin CRM and are excluded from every public surface and the AI knowledge pipeline.</p>
        </div>
      </div>
    </div>
  );
}

export function DeleteNoteButton({ noteId }: { noteId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-8 text-xs text-ink-muted"
        disabled={pending}
        onClick={() => setConfirmOpen(true)}
      >
        Delete
      </Button>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this note?</AlertDialogTitle>
            <AlertDialogDescription>
              This internal note will be permanently removed from the inquiry timeline.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-error text-white hover:bg-error/90"
              onClick={(event) => {
                event.preventDefault();
                setConfirmOpen(false);
                startTransition(async () => {
                  const result = await deleteInquiryNoteAction(noteId);
                  if (result.ok) {
                    toast.success("Note deleted.");
                    router.refresh();
                  } else {
                    toast.error(result.error ?? "Delete failed.");
                  }
                });
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function InquiryStatusBadge({ status }: { status: string }) {
  const tone = useMemo(
    () =>
      status === "new"
        ? "border-info/30 bg-info-tint text-info"
        : status === "converted"
          ? "border-success/30 bg-success-tint text-success"
          : status === "closed"
            ? "border-border bg-bg-subtle text-ink-muted"
            : "border-warning/30 bg-warning-tint text-warning",
    [status]
  );
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {status.replace("_", " ")}
    </span>
  );
}
