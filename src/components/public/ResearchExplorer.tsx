"use client";

import { ArrowUpRight, FlaskConical, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { BrandedCover } from "@/components/public/BrandedCover";
import { EmptyState } from "@/components/public/EmptyState";
import type { ResearchEntry } from "@/lib/content/types";
import { cn } from "@/lib/utils";

/**
 * ResearchExplorer — compact, distraction-free research card grid matching
 * the aerospace portfolio design system. Preserves URL-synced filtering
 * (?status=, ?category=) without displaying empty filter bars.
 */
export function ResearchExplorer({
  entries,
  initialStatus,
  initialCategory,
}: {
  entries: ResearchEntry[];
  initialStatus: string | null;
  initialCategory: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(initialStatus);
  const [category, setCategory] = useState<string | null>(initialCategory);
  const [, startTransition] = useTransition();

  const clearAll = () => {
    setStatus(null);
    setCategory(null);
    startTransition(() => {
      router.replace("/research", { scroll: false });
    });
  };

  const propKey = `${initialStatus ?? ""}|${initialCategory ?? ""}`;
  const [prevPropKey, setPrevPropKey] = useState(propKey);
  if (propKey !== prevPropKey) {
    setPrevPropKey(propKey);
    setStatus(initialStatus);
    setCategory(initialCategory);
  }

  useEffect(() => {
    const onPop = () => {
      const params = new URLSearchParams(window.location.search);
      setStatus(params.get("status"));
      setCategory(params.get("category"));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const filtered = entries.filter((entry) => {
    if (status && entry.publicationLabel !== status) return false;
    if (category && !entry.categories.includes(category)) return false;
    return true;
  });

  const hasFilters = status !== null || category !== null;

  return (
    <div className="flex flex-col gap-6">
      {hasFilters ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-3 font-mono text-[11px] uppercase tracking-[0.12em]">
          <p className="min-w-0 break-words text-ink-muted" role="status">
            Filtered: {[status, category].filter(Boolean).join(" · ")} ({String(filtered.length).padStart(2, "0")})
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="shrink-0 whitespace-nowrap text-foreground underline underline-offset-4 transition-opacity hover:opacity-75"
          >
            Show all
          </button>
        </div>
      ) : null}

      {filtered.length > 0 ? (
        <div
          className={cn(
            "grid grid-cols-1 gap-6 md:grid-cols-2",
            filtered.length >= 3 && "lg:grid-cols-3"
          )}
        >
          {filtered.map((entry, idx) => {
            const idxLabel = String(idx + 1).padStart(2, "0");
            const visibleAreas = entry.areas.slice(0, 4);
            const overflowCount = entry.areas.length - visibleAreas.length;

            return (
              <article
                key={entry.slug}
                className="fb-card group relative flex min-w-0 flex-col overflow-hidden hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <Link
                  href={`/research/${entry.slug}`}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="relative block aspect-[16/9] w-full overflow-hidden border-b border-border bg-bg-subtle"
                >
                  <BrandedCover
                    kind={entry.cover}
                    title={entry.title}
                    className="h-full w-full border-b-0"
                  />
                  <span className="pointer-events-none absolute left-3 top-3 rounded-full border border-border bg-card/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums tracking-[0.12em] text-foreground backdrop-blur-md">
                    {idxLabel}
                  </span>
                  <span className="pointer-events-none absolute right-3 top-3 max-w-[65%] truncate rounded-full border border-border bg-card/85 px-2.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-foreground backdrop-blur-md">
                    {entry.publicationLabel}
                  </span>
                </Link>

                <div className="flex flex-1 flex-col p-5">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                    {entry.categories.join(" · ")}
                  </p>

                  <h2 className="mt-1.5 font-heading text-lg font-semibold uppercase leading-snug tracking-[0.02em] text-foreground">
                    <Link
                      href={`/research/${entry.slug}`}
                      className="outline-none transition-colors hover:text-brand-600 focus-visible:underline dark:hover:text-brand-300"
                    >
                      {entry.title}
                    </Link>
                  </h2>

                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
                    {entry.summary}
                  </p>

                  {visibleAreas.length > 0 ? (
                    <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
                      {visibleAreas.map((area) => (
                        <span
                          key={area}
                          className="border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted"
                        >
                          {area}
                        </span>
                      ))}
                      {overflowCount > 0 ? (
                        <span className="border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[10px] text-ink-faint">
                          +{overflowCount}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center justify-between border-t border-border bg-bg-subtle/40 px-5 py-3">
                  <Link
                    href={`/research/${entry.slug}`}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground outline-none transition-colors hover:text-brand-600 focus-visible:underline dark:hover:text-brand-300"
                  >
                    <span>Read Research</span>
                    <ArrowUpRight
                      className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </Link>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                    RES // {idxLabel}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={hasFilters ? Search : FlaskConical}
          title={hasFilters ? "No research matches" : "No research published"}
          explanation={
            hasFilters
              ? "No research entry matches the active filter."
              : "Research entries appear here as they are published."
          }
          action={hasFilters ? { label: "Show all research", href: "/research" } : undefined}
        />
      )}
    </div>
  );
}
