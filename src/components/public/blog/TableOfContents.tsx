"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * TableOfContents — auto-generated heading list with scroll-spy (v2 §7.7).
 * Keyboard accessible anchor links; the active heading tracks scroll.
 */
export function TableOfContents({
  entries,
}: {
  entries: { id: string; text: string; level: "h2" | "h3" }[];
}) {
  const [activeId, setActiveId] = useState<string | null>(entries[0]?.id ?? null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (observed) => {
        const visible = observed
          .filter((item) => item.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: 0 }
    );

    for (const entry of entries) {
      const element = document.getElementById(entry.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [entries]);

  if (entries.length === 0) return null;

  return (
    <nav aria-label="Table of contents" className="flex flex-col gap-1">
      <p className="mb-2 font-mono text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">
        On this page
      </p>
      <ul className="flex flex-col gap-0.5 border-l border-border">
        {entries.map((entry) => (
          <li key={entry.id}>
            <a
              href={`#${entry.id}`}
              aria-current={activeId === entry.id ? "true" : undefined}
              className={cn(
                "-ml-px flex min-h-9 items-center border-l-2 py-1.5 pr-2 text-sm leading-snug break-words outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                entry.level === "h3" ? "pl-7" : "pl-3",
                activeId === entry.id
                  ? "border-foreground font-medium text-foreground"
                  : "border-transparent text-ink-muted hover:border-border-strong hover:text-foreground"
              )}
            >
              {entry.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
