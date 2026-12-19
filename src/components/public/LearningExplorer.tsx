"use client";

import { ArrowUpRight, Bookmark, BookOpen, Check, Clock, Flame, Lock, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/public/EmptyState";
import {
  LearningHeatmap,
  type DayEntryPreview,
} from "@/components/public/LearningHeatmap";
import {
  LearningPaywallGate,
  type PublicBillingConfig,
} from "@/components/public/LearningPaywallGate";
import type { LearningViewer } from "@/lib/learning-access";
import type { LearningStats, PublicLearningEntry } from "@/lib/learning-types";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/store/ui-store";

function formatDisplayDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt
    .toLocaleDateString("en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .toUpperCase();
}

const CONFIDENCE_STYLE: Record<
  PublicLearningEntry["confidence"],
  { label: string; cls: string }
> = {
  exploring: { label: "Exploring", cls: "text-warning" },
  understood: { label: "Understood", cls: "text-brand-600 dark:text-brand-300" },
  applied: { label: "Applied", cls: "text-success" },
};

/**
 * LearningExplorer — focused, editorial paid-knowledge workspace:
 *  - Search & Member Sign-In live cleanly in the dedicated Learning Navbar (PublicNav).
 *  - Top strip: Compact topic filter pills + active filter reset.
 *  - Left (Main): High-clarity, plain-language concept feed designed for effortless reading.
 *  - Right (Sticky Rail): Live Streak & Consistency Matrix + Membership Value card.
 */
export function LearningExplorer({
  entries,
  stats,
  todayIso,
  viewer,
  billing,
}: {
  entries: PublicLearningEntry[];
  stats: LearningStats;
  todayIso: string;
  viewer: LearningViewer;
  billing: PublicBillingConfig;
}) {
  const query = useUiStore((s) => s.learningQuery);
  const setQuery = useUiStore((s) => s.setLearningQuery);
  const topic = useUiStore((s) => s.learningTopic);
  const setTopic = useUiStore((s) => s.setLearningTopic);
  const tierFilter = useUiStore((s) => s.learningTierFilter);
  const setTierFilter = useUiStore((s) => s.setLearningTierFilter);
  const setLearningAuthOpen = useUiStore((s) => s.setLearningAuthOpen);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const entriesByDate = useMemo(() => {
    const map: Record<string, DayEntryPreview[]> = {};
    for (const e of entries) {
      if (!map[e.date]) map[e.date] = [];
      map[e.date]!.push({ title: e.title, topic: e.topic, slug: e.slug });
    }
    return map;
  }, [entries]);

  const readerStats = useMemo(() => {
    let readCount = 0;
    let savedCount = 0;
    for (const e of entries) {
      if (e.isRead) readCount++;
      if (e.isBookmarked) savedCount++;
    }
    return { readCount, savedCount, totalCount: entries.length };
  }, [entries]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (topic && entry.topic !== topic) return false;
      if (tierFilter === "free" && entry.accessTier !== "free") return false;
      if (tierFilter === "subscriber" && entry.accessTier !== "subscriber") return false;
      if (tierFilter === "bookmarked" && !entry.isBookmarked) return false;
      if (selectedDate && entry.date !== selectedDate) return false;
      if (!needle) return true;
      const hay = [entry.title, entry.summary, entry.topic, ...entry.tags]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [entries, topic, tierFilter, selectedDate, query]);

  const hasFilters =
    topic !== null ||
    tierFilter !== "all" ||
    selectedDate !== null ||
    query.trim() !== "";

  const clearFilters = () => {
    setTopic(null);
    setTierFilter("all");
    setQuery("");
    setSelectedDate(null);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Subtle Active Filter Indicator (only shown when a topic, date, or search filter is active) */}
      {hasFilters ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 font-mono text-[10px] uppercase tracking-[0.12em]">
          <div className="flex flex-wrap items-center gap-2 text-ink-muted">
            <span className="text-ink-faint">Filtered:</span>
            {topic ? (
              <span className="border border-foreground bg-foreground px-2 py-0.5 text-background">
                {topic}
              </span>
            ) : null}
            {tierFilter !== "all" ? (
              <span className="border border-border-strong bg-bg-subtle px-2 py-0.5 text-foreground">
                {tierFilter === "subscriber" ? "PRO" : tierFilter.toUpperCase()}
              </span>
            ) : null}
            {selectedDate ? (
              <span className="border border-border-strong bg-bg-subtle px-2 py-0.5 text-foreground">
                {selectedDate}
              </span>
            ) : null}
            {query.trim() ? (
              <span className="max-w-full break-all border border-border bg-bg-subtle px-2 py-0.5 text-foreground">
                &ldquo;{query.trim()}&rdquo;
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="text-foreground underline underline-offset-4 hover:opacity-75"
          >
            Reset all
          </button>
        </div>
      ) : null}

      {/* Focused 2-Column Workspace: Left Editorial Feed + Right Sticky Streak & Membership Rail */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_316px]">
        {/* Left Main Column: Plain-Language Concept Library */}
        <div className="min-w-0">
          {filtered.length > 0 ? (
            <div className="flex flex-col gap-5">
              {filtered.map((entry) => {
                const conf = CONFIDENCE_STYLE[entry.confidence];
                return (
                  <article
                    key={entry.id}
                    className="group flex flex-col border border-border bg-card transition-all duration-200 hover:border-foreground/50 hover:shadow-e2"
                  >
                    {/* Top Metadata Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle/40 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] sm:px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                          DAY {String(entry.dayNumber).padStart(2, "0")}
                        </span>
                        <span className="text-border-strong" aria-hidden="true">
                          /
                        </span>
                        <span className="whitespace-nowrap text-ink-faint">{formatDisplayDate(entry.date)}</span>
                        <span className="text-border-strong" aria-hidden="true">
                          /
                        </span>
                        <span className="font-medium text-foreground">{entry.topic}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {entry.isRead ? (
                          <span className="inline-flex items-center gap-0.5 border border-success/40 bg-success-tint px-1.5 py-0.5 text-[9px] font-semibold text-success">
                            <Check className="size-2.5" aria-hidden="true" />
                            READ
                          </span>
                        ) : null}
                        {entry.isBookmarked ? (
                          <span
                            title="Bookmarked"
                            aria-label="Bookmarked"
                            className="inline-flex items-center border border-border bg-card p-1 text-foreground"
                          >
                            <Bookmark className="size-2.5 fill-current" aria-hidden="true" />
                          </span>
                        ) : null}
                        <span className={cn("text-[9px] font-semibold", conf.cls)}>
                          {conf.label}
                        </span>
                        {entry.accessTier === "subscriber" ? (
                          <span className="inline-flex items-center gap-1 border border-warning/40 bg-warning-tint px-1.5 py-0.5 text-[9px] font-semibold text-warning">
                            <Lock className="size-2.5" aria-hidden="true" />
                            PRO
                          </span>
                        ) : (
                          <span className="border border-border bg-card px-1.5 py-0.5 text-[9px] text-ink-faint">
                            FREE
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Concept Content */}
                    <div className="p-5 sm:p-6">
                      <h2 className="font-heading text-xl font-semibold uppercase leading-snug tracking-[0.02em] text-foreground">
                        <Link
                          href={`/learning/${entry.slug}`}
                          className="outline-none transition-colors hover:text-brand-600 focus-visible:underline dark:hover:text-brand-300"
                        >
                          {entry.title}
                        </Link>
                      </h2>

                      {/* Highlighted "In Simple Words" Value Hook */}
                      <div className="mt-3.5 border-l-2 border-foreground/75 bg-bg-subtle/60 px-4 py-3">
                        <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                          In Simple Words
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-foreground sm:text-[15px]">
                          {entry.summary}
                        </p>
                      </div>

                      {entry.tags.length > 0 ? (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {entry.tags.slice(0, 5).map((tag) => (
                            <span
                              key={tag}
                              className="border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {/* Footer Action Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-bg-subtle/40 px-4 py-3 sm:px-5">
                      <Link
                        href={`/learning/${entry.slug}`}
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground transition-colors hover:text-brand-600 dark:hover:text-brand-300"
                      >
                        <span>
                          {entry.isLocked ? "Preview Subscriber Note" : "Read Full Breakdown"}
                        </span>
                        <ArrowUpRight
                          className="size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </Link>

                      {entry.timeSpentMins ? (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-[10px] tabular-nums text-ink-faint">
                          <Clock className="size-3" aria-hidden="true" />
                          {entry.timeSpentMins} MIN
                        </span>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : hasFilters ? (
            <div className="flex flex-col items-center justify-center border border-border bg-card px-6 py-12 text-center">
              <Search className="size-6 text-ink-faint" aria-hidden="true" />
              <p className="mt-3 font-heading text-base font-semibold uppercase text-foreground">
                No matching concepts
              </p>
              <p className="mt-1 max-w-md text-sm text-ink-muted">
                No learning note matches your current search or filter.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 inline-flex h-10 items-center border border-foreground bg-foreground px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-background transition-colors hover:bg-transparent hover:text-foreground"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="Daily learning notes coming soon"
              explanation="Plain-language explanations of AI, automation, and software concepts are posted here daily."
              action={
                viewer.isAdmin
                  ? { label: "Log first entry in Admin", href: "/admin/learning/new" }
                  : { label: "Explore Projects", href: "/projects" }
              }
            />
          )}
        </div>

        {/* Right Sticky Rail: Live Streak + Compact Activity Matrix + Membership Card */}
        <aside className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 lg:sticky lg:top-20 lg:flex lg:flex-col">
          {/* Streak & Consistency Tracker Card */}
          <div className="border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <Flame className="size-3.5 text-warning" aria-hidden="true" />
                LEARNING STREAK
              </span>
              <span className="tabular-nums text-success">LIVE</span>
            </div>

            {/* Hero Streak Readout */}
            <div className="flex items-baseline justify-between border-b border-border px-4 py-4 font-mono">
              <div>
                <p className="text-3xl font-bold tabular-nums text-foreground">
                  {String(stats.currentStreak).padStart(2, "0")}
                  <span className="ml-1.5 text-xs font-medium uppercase tracking-[0.12em] text-ink-muted">
                    {stats.currentStreak === 1 ? "DAY" : "DAYS"}
                  </span>
                </p>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                  Current consecutive streak
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {String(stats.longestStreak).padStart(2, "0")}D
                </p>
                <p className="text-[9px] uppercase tracking-[0.12em] text-ink-faint">Best</p>
              </div>
            </div>

            {/* Compact Totals Strip */}
            <div className="grid grid-cols-2 gap-px border-b border-border bg-border font-mono">
              <div className="bg-card px-4 py-2.5">
                <p className="text-[9px] uppercase tracking-[0.12em] text-ink-faint">Concepts</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                  {String(stats.totalEntries).padStart(2, "0")}
                </p>
              </div>
              <div className="bg-card px-4 py-2.5">
                <p className="text-[9px] uppercase tracking-[0.12em] text-ink-faint">Topics</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                  {String(stats.activeTopics).padStart(2, "0")}
                </p>
              </div>
            </div>

            {/* Embedded Compact 16-Week Heatmap */}
            <div className="p-4">
              <LearningHeatmap
                heatmap={stats.heatmap}
                entriesByDate={entriesByDate}
                todayIso={todayIso}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                weeksCount={16}
                embedded
              />
            </div>
          </div>

          {/* Premium Membership & Subscribe Value Card */}
          <LearningPaywallGate
            mode="sidebar"
            billing={billing}
            viewer={viewer}
            readerStats={readerStats}
            onOpenSignIn={() => setLearningAuthOpen(true)}
          />
        </aside>
      </div>
    </div>
  );
}
