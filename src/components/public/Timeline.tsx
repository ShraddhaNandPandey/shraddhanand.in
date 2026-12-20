"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronDown,
  ChevronUp,
  GitCommitHorizontal,
  LayoutList,
  Terminal,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { CompanyLogo } from "@/components/public/CompanyLogo";
import { StatusBadge } from "@/components/public/StatusBadge";
import type { Education, Role } from "@/lib/content/types";
import { cn } from "@/lib/utils";

function formatStep(index: number) {
  return String(index + 1).padStart(2, "0");
}

function isMazagonOrg(org: string): boolean {
  return /mazag?o?a?n|mazgaon/i.test(org);
}

/**
 * Timeline — Engineering Commit-Graph Workbench & Full Log:
 *  - Split-pane IDE / flight-telemetry layout: interactive vertical
 *    chronological commit graph on the left, live role specification
 *    inspector on the right.
 *  - Keyboard ArrowUp / ArrowDown / Home / End stepping.
 *  - Interactive stack provenance: clicking any technology traces and
 *    highlights every role on the graph that shares it.
 *  - Full chronological log view + print-ready output.
 */
export function Timeline({ roles }: { roles: Role[] }) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [viewMode, setViewMode] = useState<"workbench" | "log">("workbench");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);

  if (roles.length === 0) return null;

  const safeIndex = Math.min(activeIndex, roles.length - 1);
  const activeRole = roles[safeIndex]!;

  const selectRole = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(roles.length - 1, nextIndex));
    if (clamped === safeIndex) return;
    setDirection(clamped > safeIndex ? 1 : -1);
    setActiveIndex(clamped);
    rowRefs.current[clamped]?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  };

  const toggleTag = (tag: string) => {
    setSelectedTag((prev) => (prev === tag ? null : tag));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      selectRole(safeIndex + 1);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      selectRole(safeIndex - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectRole(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectRole(roles.length - 1);
    }
  };

  const matchingCount = selectedTag
    ? roles.filter((r) => r.tags.includes(selectedTag)).length
    : 0;

  return (
    <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-e1">
      {/* Top Engineering Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-bg-subtle/80 px-3.5 py-3 sm:gap-3 sm:px-5 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-foreground">
            <Terminal className="size-3.5 text-ink-faint" aria-hidden="true" />
            career.log
          </span>
          <span className="text-border-strong" aria-hidden="true">
            /
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-faint tabular-nums">
            {String(roles.length).padStart(2, "0")}{" "}
            {roles.length === 1 ? "entry" : "entries"}
          </span>

          {selectedTag ? (
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-foreground bg-foreground px-3 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-background transition-colors hover:bg-foreground/90"
            >
              <span>
                trace:{selectedTag} ({matchingCount}/{roles.length})
              </span>
              <X className="size-3" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div
          role="group"
          aria-label="Timeline view mode"
          className="inline-flex gap-1 rounded-full border border-border bg-card p-0.5"
        >
          <button
            type="button"
            onClick={() => setViewMode("workbench")}
            aria-pressed={viewMode === "workbench"}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors",
              viewMode === "workbench"
                ? "bg-primary text-primary-foreground"
                : "text-ink-muted hover:bg-bg-subtle hover:text-foreground"
            )}
          >
            <GitCommitHorizontal className="size-3.5" aria-hidden="true" />
            Inspector
          </button>
          <button
            type="button"
            onClick={() => setViewMode("log")}
            aria-pressed={viewMode === "log"}
            className={cn(
              "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors",
              viewMode === "log"
                ? "bg-primary text-primary-foreground"
                : "text-ink-muted hover:bg-bg-subtle hover:text-foreground"
            )}
          >
            <LayoutList className="size-3.5" aria-hidden="true" />
            Full log
          </button>
        </div>
      </div>

      {/* Mode 1: Split-Pane Engineering Workbench (Left Graph Track + Right Live Inspector) */}
      {viewMode === "workbench" ? (
        <div
          className="grid grid-cols-1 outline-none lg:grid-cols-[340px_minmax(0,1fr)] lg:divide-x lg:divide-border print:hidden"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          aria-label="Interactive career commit graph"
        >
          {/* Left Pane: Vertical Chronological Commit Graph */}
          <div className="flex min-w-0 flex-col border-b border-border bg-bg-subtle/35 lg:border-b-0">
            <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:px-4">
              <span>Sequence</span>
              <span>Period</span>
            </div>

            <div className="flex min-w-0 flex-col divide-y divide-border/70">
              {roles.map((role, index) => {
                const isActive = index === safeIndex;
                const isFirst = index === 0;
                const isLast = index === roles.length - 1;
                const matchesTag = selectedTag
                  ? role.tags.includes(selectedTag)
                  : true;

                return (
                  <button
                    key={`${role.organization}-${role.period}`}
                    ref={(el) => {
                      rowRefs.current[index] = el;
                    }}
                    type="button"
                    data-drone-nfz={
                      isMazagonOrg(role.organization)
                        ? "MAZAGON DOCK · NAVAL NO-FLY ZONE"
                        : undefined
                    }
                    onClick={() => selectRole(index)}
                    aria-current={isActive ? "step" : undefined}
                    className={cn(
                      "group relative flex w-full min-w-0 items-stretch gap-2.5 overflow-hidden px-3.5 py-3.5 text-left outline-none transition-colors duration-150 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:gap-3 sm:px-4 sm:py-4",
                      isActive
                        ? "bg-card"
                        : "bg-transparent hover:bg-card/60",
                      selectedTag && !matchesTag && "opacity-30 hover:opacity-75"
                    )}
                  >
                    {/* Animated active left cursor bar */}
                    {isActive ? (
                      <motion.span
                        layoutId="career-graph-cursor"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-brand-400"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 400, damping: 34 }
                        }
                      />
                    ) : null}

                    {/* Vertical Commit Graph Column */}
                    <div
                      className="relative flex w-5 shrink-0 flex-col items-center"
                      aria-hidden="true"
                    >
                      {!isFirst ? (
                        <span
                          className={cn(
                            "absolute -top-4 bottom-1/2 w-px transition-colors",
                            index <= safeIndex ? "bg-foreground/70" : "bg-border-strong"
                          )}
                        />
                      ) : null}
                      {!isLast ? (
                        <span
                          className={cn(
                            "absolute top-1/2 -bottom-4 w-px transition-colors",
                            index < safeIndex ? "bg-foreground/70" : "bg-border-strong"
                          )}
                        />
                      ) : null}

                      {/* Commit Node */}
                      <span className="relative z-10 my-auto flex size-4 items-center justify-center">
                        {isActive ? (
                          <motion.span
                            layoutId="career-graph-node"
                            className="absolute inset-0 rounded-full border border-foreground bg-background"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { type: "spring", stiffness: 400, damping: 32 }
                            }
                          />
                        ) : null}
                        <span
                          className={cn(
                            "relative size-2 rounded-full transition-colors",
                            role.current
                              ? "bg-success"
                              : isActive
                                ? "bg-foreground"
                                : selectedTag && matchesTag
                                  ? "bg-foreground"
                                  : "border border-border-strong bg-background group-hover:border-foreground/60"
                          )}
                        />
                      </span>
                    </div>

                    {/* Role Identity Row */}
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex min-w-0 items-center justify-between gap-2">
                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={cn(
                              "font-mono text-[10px] font-semibold tracking-[0.14em] tabular-nums",
                              isActive ? "text-foreground" : "text-ink-faint"
                            )}
                          >
                            {formatStep(index)}
                          </span>
                          {role.current ? (
                            <span className="rounded-full bg-success-tint px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-success">
                              HEAD
                            </span>
                          ) : null}
                        </div>
                        <span className="min-w-0 truncate font-mono text-[10px] uppercase tracking-[0.06em] text-ink-faint tabular-nums">
                          {role.period}
                        </span>
                      </div>

                      <div className="flex min-w-0 items-center gap-2.5">
                        <CompanyLogo organization={role.organization} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "truncate font-heading text-xs font-semibold tracking-[-0.01em]",
                              isActive
                                ? "text-foreground"
                                : "text-foreground/80 group-hover:text-foreground"
                            )}
                          >
                            {role.organization}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-ink-muted">
                            {role.title}
                          </p>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Pane: Live Engineering Spec Inspector */}
          <div
            data-drone-nfz={
              isMazagonOrg(activeRole.organization)
                ? "MAZAGON DOCK · NAVAL NO-FLY ZONE"
                : undefined
            }
            className="relative flex min-w-0 flex-col overflow-hidden bg-card"
          >
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.article
                key={`${activeRole.organization}-${activeRole.period}`}
                custom={direction}
                initial={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0, y: direction * 10 }
                }
                animate={{ opacity: 1, y: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: direction * -10 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.05 }
                    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                }
                className="flex min-w-0 flex-1 flex-col"
              >
                {/* Inspector Header */}
                <div className="flex flex-col gap-3 border-b border-border p-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-6">
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                    <CompanyLogo
                      organization={activeRole.organization}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-foreground tabular-nums">
                          {formatStep(safeIndex)} / {formatStep(roles.length - 1)}
                        </span>
                        <span className="text-border-strong" aria-hidden="true">
                          |
                        </span>
                        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted tabular-nums sm:tracking-[0.08em]">
                          {activeRole.period}
                        </span>
                        {activeRole.current ? (
                          <StatusBadge label="Active" tone="success" />
                        ) : null}
                      </div>

                      <h2 className="mt-1.5 break-words font-heading text-lg font-semibold leading-snug tracking-[-0.02em] text-foreground sm:text-h3">
                        {activeRole.title}
                      </h2>

                      <p className="mt-1 break-words text-sm text-ink-muted">
                        <span className="font-medium text-foreground">
                          {activeRole.organization}
                        </span>
                        <span className="mx-1.5 text-border-strong sm:mx-2" aria-hidden="true">
                          /
                        </span>
                        <span>{activeRole.location}</span>
                      </p>
                    </div>
                  </div>

                  {/* Vertical Up / Down Step Controls (44px touch targets) */}
                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => selectRole(safeIndex - 1)}
                      disabled={safeIndex === 0}
                      aria-label="Previous role"
                      className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-bg-subtle text-foreground transition-colors hover:border-brand-400/60 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30"
                    >
                      <ChevronUp className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectRole(safeIndex + 1)}
                      disabled={safeIndex === roles.length - 1}
                      aria-label="Next role"
                      className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-bg-subtle text-foreground transition-colors hover:border-brand-400/60 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30"
                    >
                      <ChevronDown className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Deliverables Execution Diff / Line Gutter */}
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-center justify-between gap-2 border-b border-border bg-bg-subtle/40 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:px-6">
                    <span>Deliverables</span>
                    <span className="shrink-0 tabular-nums">
                      {String(activeRole.responsibilities.length).padStart(2, "0")} items
                    </span>
                  </div>

                  <ol className="flex min-w-0 flex-1 flex-col divide-y divide-border/80">
                    {activeRole.responsibilities.map((item, idx) => (
                      <motion.li
                        key={item}
                        initial={
                          prefersReducedMotion ? false : { opacity: 0, x: 6 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : {
                              duration: 0.16,
                              delay: idx * 0.03,
                              ease: [0.22, 1, 0.36, 1],
                            }
                        }
                        className="group flex min-w-0 items-stretch text-sm leading-relaxed transition-colors hover:bg-bg-subtle/40"
                      >
                        <span
                          aria-hidden="true"
                          className="flex w-9 shrink-0 select-none items-start justify-end border-r border-border/80 bg-bg-subtle/25 px-2 py-3 font-mono text-[11px] text-ink-faint tabular-nums sm:w-12 sm:px-3 sm:py-4"
                        >
                          {formatStep(idx)}
                        </span>
                        <span className="min-w-0 flex-1 break-words px-3 py-3 text-foreground/90 sm:px-5 sm:py-4">
                          {item}
                        </span>
                      </motion.li>
                    ))}
                  </ol>
                </div>

                {/* Stack Provenance Bar */}
                <div className="border-t border-border bg-bg-subtle/25 px-3.5 py-3.5 sm:px-6 sm:py-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                      Stack
                    </span>
                    {activeRole.tags.map((tag) => {
                      const isSelected = selectedTag === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          aria-pressed={isSelected}
                          className={cn(
                            "inline-flex min-h-8 items-center rounded-full border px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card text-foreground hover:border-border-strong"
                          )}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.article>
            </AnimatePresence>
          </div>
        </div>
      ) : null}

      {/* Mode 2: Full Vertical Commit Log (always shown when printing) */}
      <ol
        className={cn(
          "flex flex-col divide-y divide-border",
          viewMode === "workbench" ? "hidden print:flex" : "flex"
        )}
      >
        {roles.map((role, index) => {
          const matchesTag = selectedTag
            ? role.tags.includes(selectedTag)
            : true;
          const isLast = index === roles.length - 1;
          return (
            <li
              key={`${role.organization}-${role.period}`}
              data-drone-nfz={
                isMazagonOrg(role.organization)
                  ? "MAZAGON DOCK · NAVAL NO-FLY ZONE"
                  : undefined
              }
              className={cn(
                "grid grid-cols-1 gap-5 p-3.5 transition-opacity duration-200 sm:gap-6 sm:p-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8",
                selectedTag && !matchesTag ? "opacity-35" : "opacity-100"
              )}
            >
              {/* Left chronological commit axis */}
              <div className="relative flex min-w-0 gap-3.5 sm:gap-4">
                <div
                  className="relative flex flex-col items-center pt-1"
                  aria-hidden="true"
                >
                  <span
                    className={cn(
                      "z-10 size-2.5 shrink-0",
                      role.current
                        ? "rounded-full bg-success"
                        : "border border-foreground/70 bg-background"
                    )}
                  />
                  {!isLast ? (
                    <span className="mt-1.5 w-px flex-1 bg-border" />
                  ) : null}
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold tracking-[0.14em] text-foreground tabular-nums">
                      {formatStep(index)}
                    </span>
                    {role.current ? (
                      <StatusBadge label="HEAD" tone="success" />
                    ) : null}
                  </div>
                  <p className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted tabular-nums">
                    {role.period}
                  </p>
                  <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-faint">
                    {role.location}
                  </p>
                </div>
              </div>

              {/* Right specification column */}
              <article className="min-w-0">
                <div className="flex items-start gap-3.5">
                  <CompanyLogo organization={role.organization} size="sm" />
                  <div className="min-w-0">
                    <h3 className="break-words font-heading text-lg font-semibold tracking-[-0.015em] text-foreground">
                      {role.title}
                    </h3>
                    <p className="mt-0.5 text-sm font-medium text-ink-muted">
                      {role.organization}
                    </p>
                  </div>
                </div>

                <ol className="mt-5 flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border">
                  {role.responsibilities.map((item, idx) => (
                    <li
                      key={item}
                      className="flex items-stretch text-sm leading-relaxed"
                    >
                      <span
                        aria-hidden="true"
                        className="flex w-10 shrink-0 items-start justify-end border-r border-border bg-bg-subtle/30 px-2.5 py-3 font-mono text-[11px] text-ink-faint tabular-nums"
                      >
                        {formatStep(idx)}
                      </span>
                      <span className="min-w-0 flex-1 px-4 py-3 text-foreground/90">
                        {item}
                      </span>
                    </li>
                  ))}
                </ol>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {role.tags.map((tag) => {
                    const isSelected = selectedTag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        aria-pressed={isSelected}
                        className={cn(
                          "inline-flex min-h-8 items-center rounded-full border px-3 py-1 font-mono text-[10.5px] font-medium tracking-[0.04em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-bg-subtle text-foreground hover:border-brand-400/60"
                        )}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </article>
            </li>
          );
        })}
      </ol>

      {/* Bottom Engineering Status Footer */}
      {viewMode === "workbench" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-bg-subtle px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint print:hidden">
          <span className="hidden items-center gap-2 sm:inline-flex">
            <kbd className="rounded-[2px] border border-border bg-card px-1.5 py-0.5 text-[10px] text-ink-muted">
              ↑
            </kbd>
            <kbd className="rounded-[2px] border border-border bg-card px-1.5 py-0.5 text-[10px] text-ink-muted">
              ↓
            </kbd>
            <span>Step</span>
            <span className="text-border-strong" aria-hidden="true">
              ·
            </span>
            <span>Click stack chip to trace across roles</span>
          </span>
          <div className="ml-auto flex items-center gap-1.5" aria-hidden="true">
            {roles.map((role, index) => (
              <span
                key={`${role.organization}-${role.period}`}
                className={cn(
                  "h-1.5 transition-all",
                  index === safeIndex
                    ? "w-4 bg-foreground"
                    : "w-1.5 bg-border-strong"
                )}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Parse a normalized 0–100 fill ratio strictly from verified score strings
 * (e.g. "8.36" CGPA on a 10-point scale → 83.6, "85.19%" → 85.19).
 */
function parseScoreFill(score: string, scoreLabel: string): number | null {
  const numeric = Number.parseFloat(score.replace(/[^0-9.]/g, ""));
  if (Number.isNaN(numeric) || numeric <= 0) return null;
  if (score.includes("%") || scoreLabel.toLowerCase().includes("percent")) {
    return Math.min(100, Math.max(0, numeric));
  }
  if (scoreLabel.toLowerCase().includes("cgpa") || numeric <= 10) {
    return Math.min(100, Math.max(0, (numeric / 10) * 100));
  }
  return null;
}

/**
 * EducationCards — Engineering Academic Transcript (`education.log`):
 *  - Unified hairline container matching the `career.log` workbench.
 *  - Chronological node axis across credentials, key-value metadata rows,
 *    and calibrated tabular score telemetry meters.
 */
export function EducationCards({ education }: { education: Education[] }) {
  if (education.length === 0) return null;

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-e1">
      {/* Top Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 border-b border-border bg-bg-subtle/80 px-4 py-3 sm:gap-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:gap-3">
          <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-foreground">
            <Terminal className="size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
            education.log
          </span>
          <span className="text-border-strong" aria-hidden="true">
            /
          </span>
          <span className="whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.12em] text-ink-faint tabular-nums">
            {String(education.length).padStart(2, "0")}{" "}
            {education.length === 1 ? "credential" : "credentials"}
          </span>
        </div>
        <span className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint sm:inline tabular-nums">
          {education[education.length - 1]?.period.split("–")[0]} →{" "}
          {education[0]?.period.split("–").pop()}
        </span>
      </div>

      {/* Calibrated Credential Columns */}
      <ol className="grid grid-cols-1 gap-px bg-border md:grid-cols-2 lg:grid-cols-3 [&>li:last-child:nth-child(odd)]:md:col-span-2 lg:[&>li:last-child:nth-child(odd)]:col-span-1">
        {education.map((item, index) => {
          const fill = parseScoreFill(item.score, item.scoreLabel);
          const isLatest = index === 0;

          return (
            <li
              key={item.degree}
              className="group flex min-w-0 flex-col justify-between bg-card p-4 transition-colors hover:bg-bg-subtle/35 sm:p-6"
            >
              <div>
                {/* Node + Period Telemetry Row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-2 shrink-0",
                        isLatest
                          ? "bg-foreground"
                          : "border border-foreground/70 bg-background"
                      )}
                    />
                    <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-foreground tabular-nums">
                      {formatStep(index)}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted tabular-nums">
                    {item.period}
                  </span>
                </div>

                {/* Degree Title */}
                <h3 className="mt-4 font-heading text-base font-semibold leading-snug tracking-[-0.015em] text-foreground">
                  {item.degree}
                </h3>

                {/* Key-Value Specification Rows */}
                <dl className="mt-4 flex flex-col divide-y divide-border border-y border-border text-xs">
                  <div className="grid grid-cols-[52px_minmax(0,1fr)] gap-2 py-2.5">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                      Inst
                    </dt>
                    <dd className="min-w-0 leading-snug text-ink-muted">
                      {item.institution}
                    </dd>
                  </div>
                  {item.board ? (
                    <div className="grid grid-cols-[52px_minmax(0,1fr)] gap-2 py-2.5">
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                        Board
                      </dt>
                      <dd className="min-w-0 font-mono text-[11px] uppercase tracking-[0.06em] text-foreground">
                        {item.board}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>

              {/* Calibrated Score Telemetry Readout */}
              <div className="mt-6 pt-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                    {item.scoreLabel}
                  </span>
                  <span className="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
                    {item.score}
                  </span>
                </div>

                {fill !== null ? (
                  <div
                    className="relative mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border"
                    role="img"
                    aria-label={`${item.scoreLabel} ${item.score}`}
                  >
                    <div
                      className="h-full rounded-full bg-foreground transition-[width] duration-500 ease-out motion-reduce:transition-none"
                      style={{ width: `${fill}%` }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-card/70"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-card/70"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-card/70"
                    />
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
