"use client";

import { Bookmark, Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * LearningProgressControls — Mark as Read & Bookmark toggles for signed-in Pro members.
 */
export function LearningProgressControls({
  entryId,
  initialRead,
  initialBookmarked,
  canTrack,
}: {
  entryId: string;
  initialRead: boolean;
  initialBookmarked: boolean;
  canTrack: boolean;
}) {
  const router = useRouter();
  const [isRead, setIsRead] = useState(initialRead);
  const [isBookmarked, setIsBookmarked] = useState(initialBookmarked);
  const [saving, setSaving] = useState<"read" | "bookmark" | null>(null);

  if (!canTrack) return null;

  const updateProgress = async (
    kind: "read" | "bookmark",
    payload: { isRead?: boolean; isBookmarked?: boolean }
  ) => {
    setSaving(kind);
    try {
      const res = await fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId, ...payload }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        isRead?: boolean;
        isBookmarked?: boolean;
      };
      if (res.ok && data.ok) {
        if (typeof data.isRead === "boolean") setIsRead(data.isRead);
        if (typeof data.isBookmarked === "boolean") setIsBookmarked(data.isBookmarked);
        router.refresh();
      }
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={saving !== null}
        onClick={() => updateProgress("read", { isRead: !isRead })}
        aria-pressed={isRead}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 border px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors disabled:opacity-60",
          isRead
            ? "border-success/50 bg-success-tint text-success"
            : "border-border bg-card text-ink-muted hover:border-foreground hover:text-foreground"
        )}
      >
        {saving === "read" ? (
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        ) : (
          <Check className="size-3" aria-hidden="true" />
        )}
        <span>{isRead ? "Completed" : "Mark as Read"}</span>
      </button>

      <button
        type="button"
        disabled={saving !== null}
        onClick={() => updateProgress("bookmark", { isBookmarked: !isBookmarked })}
        aria-pressed={isBookmarked}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 border px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition-colors disabled:opacity-60",
          isBookmarked
            ? "border-foreground bg-foreground text-background"
            : "border-border bg-card text-ink-muted hover:border-foreground hover:text-foreground"
        )}
      >
        {saving === "bookmark" ? (
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        ) : (
          <Bookmark
            className={cn("size-3", isBookmarked && "fill-current")}
            aria-hidden="true"
          />
        )}
        <span>{isBookmarked ? "Saved" : "Bookmark"}</span>
      </button>
    </div>
  );
}
