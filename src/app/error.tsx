"use client";

import { RefreshCcw } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";

/** Branded error boundary (v2 §6.2) — retry + report hint, on brand. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-bg-tint px-6">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-10 text-center shadow-e1">
        <div className="mx-auto flex w-fit flex-col items-center gap-4">
          <BrandMark variant="lockup" size={36} />
        </div>
        <p className="mt-8 eyebrow">Unexpected error</p>
        <h1 className="mt-2 text-h2 text-foreground">Something went wrong.</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          An unexpected runtime error occurred while rendering this page. You
          can retry — if it persists, the issue is recorded in the server log
          for diagnosis.
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-xs text-ink-faint">
            digest: {error.digest}
          </p>
        ) : null}
        <div className="mt-6 flex justify-center">
          <Button onClick={reset} className="h-11 px-5">
            <RefreshCcw className="size-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
