"use client";

import { ExternalLink, Loader2, Lock, Mail, Unlock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import {
  broadcastLearningNoteAction,
  toggleLearningTierAction,
} from "@/server/actions/learning";

export function LearningTierToggle({
  id,
  accessTier,
}: {
  id: string;
  accessTier: "free" | "subscriber";
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isPro = accessTier === "subscriber";

  const onToggle = () => {
    const nextTier = isPro ? "free" : "subscriber";
    startTransition(async () => {
      const res = await toggleLearningTierAction(id, nextTier);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to update tier.");
        return;
      }
      toast.success(
        nextTier === "subscriber"
          ? "Locked behind Subscriber paywall."
          : "Unlocked as Free public note."
      );
      router.refresh();
    });
  };

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={onToggle}
      title={isPro ? "Click to make Free" : "Click to lock for Subscribers"}
      className={
        isPro
          ? "inline-flex items-center gap-1 border border-warning/40 bg-warning-tint px-2 py-0.5 font-mono text-[10px] uppercase text-warning transition-opacity hover:opacity-80 disabled:opacity-50"
          : "inline-flex items-center gap-1 border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[10px] uppercase text-ink-muted transition-colors hover:border-foreground hover:text-foreground disabled:opacity-50"
      }
    >
      {isPending ? (
        <Loader2 className="size-2.5 animate-spin" aria-hidden="true" />
      ) : isPro ? (
        <Lock className="size-2.5" aria-hidden="true" />
      ) : (
        <Unlock className="size-2.5" aria-hidden="true" />
      )}
      <span>{isPro ? "Subscriber" : "Free"}</span>
    </button>
  );
}

export function LearningRowLinks({
  id,
  slug,
  title,
  accessTier,
  isPublished,
}: {
  id: string;
  slug: string;
  title: string;
  accessTier: "free" | "subscriber";
  isPublished: boolean;
}) {
  const [isNotifying, startNotify] = useTransition();

  const onBroadcast = () => {
    const audience =
      accessTier === "subscriber" ? "active Pro subscribers" : "all Pro & waitlist subscribers";
    if (!window.confirm(`Send an email alert for "${title}" to ${audience}?`)) {
      return;
    }
    startNotify(async () => {
      const res = await broadcastLearningNoteAction(id);
      if (!res.ok) {
        toast.error(res.error ?? "Could not notify subscribers.");
        return;
      }
      toast.success(
        `Sent note alert to ${res.sentCount ?? 0} subscriber${res.sentCount === 1 ? "" : "s"}${
          res.failedCount ? ` (${res.failedCount} failed)` : ""
        }.`
      );
    });
  };

  return (
    <div className="inline-flex items-center justify-end gap-3">
      {isPublished ? (
        <>
          <button
            type="button"
            disabled={isNotifying}
            onClick={onBroadcast}
            title="Email this note to subscribers"
            className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted transition-colors hover:text-foreground disabled:opacity-50"
          >
            {isNotifying ? (
              <Loader2 className="size-3 animate-spin" aria-hidden="true" />
            ) : (
              <Mail className="size-3" aria-hidden="true" />
            )}
            <span>Notify</span>
          </button>
          <Link
            href={`/learning/${slug}`}
            target="_blank"
            className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted hover:text-foreground"
          >
            View
            <ExternalLink className="size-3" aria-hidden="true" />
          </Link>
        </>
      ) : null}
      <Link
        href={`/admin/learning/${id}`}
        className="font-mono text-xs font-medium uppercase tracking-[0.1em] text-foreground underline-offset-4 hover:underline"
      >
        Edit
      </Link>
    </div>
  );
}
