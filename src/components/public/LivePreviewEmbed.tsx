"use client";

import { ExternalLink, Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Interactive live-site iframe preview with Desktop / Mobile viewport toggle.
 * Note: the target origin must allow framing via CSP `frame-ancestors` and
 * must not send `X-Frame-Options: DENY` or `SAMEORIGIN`.
 */
export function LivePreviewEmbed({ url, title }: { url: string; title: string }) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");

  return (
    <div className="overflow-hidden rounded-none border border-border bg-card">
      {/* Browser chrome bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-bg-subtle px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
            <span className="size-2 rounded-none bg-border-strong" />
            <span className="size-2 rounded-none bg-border-strong" />
            <span className="size-2 rounded-none bg-border-strong" />
          </div>
          <span className="ml-2 truncate rounded-[2px] border border-border bg-background px-2.5 py-1 font-mono text-xs text-ink-muted">
            {url}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Preview viewport size"
            className="inline-flex rounded-none border border-border bg-background p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              aria-pressed={viewport === "desktop"}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-none px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors",
                viewport === "desktop"
                  ? "bg-foreground text-background"
                  : "text-ink-muted hover:text-foreground"
              )}
            >
              <Monitor className="size-3.5" aria-hidden="true" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              aria-pressed={viewport === "mobile"}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-none px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors",
                viewport === "mobile"
                  ? "bg-foreground text-background"
                  : "text-ink-muted hover:text-foreground"
              )}
            >
              <Smartphone className="size-3.5" aria-hidden="true" />
              Mobile
            </button>
          </div>

          <Button variant="outline" size="sm" asChild className="h-9 rounded-none font-mono text-[11px] uppercase tracking-[0.1em]">
            <a href={url} target="_blank" rel="noopener noreferrer">
              Open
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>

      {/* Responsive iframe container */}
      <div className="flex justify-center bg-bg-subtle/50 p-2 sm:p-4">
        <div
          className={cn(
            "overflow-hidden rounded-none border border-border bg-white transition-all duration-300 motion-reduce:transition-none",
            viewport === "desktop"
              ? "h-[min(560px,68dvh)] min-h-[320px] w-full"
              : "h-[min(640px,72dvh)] min-h-[360px] w-full max-w-[390px]"
          )}
        >
          <iframe
            src={url}
            title={`${title} — live preview`}
            loading="lazy"
            className="h-full w-full border-0"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      </div>
    </div>
  );
}
