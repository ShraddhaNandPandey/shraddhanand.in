"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { reindexKnowledgeAction } from "@/server/actions/settings";

/**
 * Admin-triggered knowledge re-index (authorization §5/§15). Runs the full
 * ingest pipeline (collect → normalize → chunk → embed → store → mirror)
 * and surfaces the result; audited as ai.reindex on the server.
 */
export function ReindexButton({ chunkCount }: { chunkCount: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const result = await reindexKnowledgeAction();
      if (result.ok) {
        toast.success(result.stats ?? "Knowledge re-indexed.");
        router.refresh();
      } else {
        toast.error(result.error ?? "Re-index failed.");
      }
    });

  return (
    <Button type="button" onClick={run} disabled={pending} className="gap-2">
      <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
      {pending ? "Re-indexing…" : `Re-index knowledge (${chunkCount} chunks)`}
    </Button>
  );
}
