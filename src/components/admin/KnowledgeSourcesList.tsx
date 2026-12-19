"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toggleKnowledgeSourceAction } from "@/server/actions/settings";

export type KnowledgeRow = {
  id: string;
  sourceType: string;
  sourceSlug: string | null;
  title: string;
  isVisible: boolean;
};

/** Knowledge-source visibility toggles (v2 §8.7) — Phase 5 ingests chunks; visibility is managed from now. */
export function KnowledgeSourcesList({ rows }: { rows: KnowledgeRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const toggle = (row: KnowledgeRow, visible: boolean) =>
    startTransition(async () => {
      const result = await toggleKnowledgeSourceAction(row.id, visible);
      if (result.ok) {
        toast.success(visible ? "Knowledge source enabled." : "Knowledge source disabled — it will be excluded from retrieval at Phase 5.");
        router.refresh();
      } else {
        toast.error(result.error ?? "Update failed.");
      }
    });

  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-bg-subtle px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{row.title}</p>
            <p className="text-xs text-ink-faint">
              {row.sourceType}
              {row.sourceSlug ? ` · ${row.sourceSlug}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className={row.isVisible ? "border-success/30 bg-success-tint text-success" : "border-border bg-bg-subtle text-ink-muted"}>
              {row.isVisible ? "in knowledge" : "excluded"}
            </Badge>
            <Switch checked={row.isVisible} disabled={pending} onCheckedChange={(checked) => toggle(row, checked)} aria-label={`Toggle knowledge source ${row.title}`} />
          </div>
        </li>
      ))}
    </ul>
  );
}
