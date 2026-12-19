"use client";

import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type DayEntryPreview = {
  title: string;
  topic: string;
  slug: string;
};

type DayCell = {
  date: string;
  count: number;
  entries: DayEntryPreview[];
  label: string;
};

function parseIsoParts(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split("-").map(Number);
  return { year: y!, month: m! - 1, day: d! };
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const dt = new Date(Date.UTC(year, monthIndex, day));
  return dt.toISOString().slice(0, 10);
}

function formatShortDate(dateKey: string): string {
  const { year, month, day } = parseIsoParts(dateKey);
  const dt = new Date(Date.UTC(year, month, day));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatMonthLabel(dateKey: string): string {
  const { year, month, day } = parseIsoParts(dateKey);
  const dt = new Date(Date.UTC(year, month, day));
  return dt
    .toLocaleDateString("en-US", {
      month: "short",
      timeZone: "UTC",
    })
    .toUpperCase();
}

function formatMonthYear(year: number, monthIndex: number): string {
  const dt = new Date(Date.UTC(year, monthIndex, 1));
  return dt
    .toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
    .toUpperCase();
}

const WEEKDAY_LABELS = ["", "M", "", "W", "", "F", ""];
const CALENDAR_HEADERS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/**
 * LearningHeatmap — interactive aerospace contribution grid + theme-matched date picker:
 *  - Month labels across the top + compact M/W/F weekday markers on the left
 *  - Instant hover/focus inspector showing exact date, topic of the day, and concept title
 *  - Custom sharp 0px Aerospace Calendar Popover (Dark Obsidian & Light Blueprint synced)
 *    highlighting logged days in emerald and syncing hover previews live
 */
export function LearningHeatmap({
  heatmap,
  entriesByDate = {},
  todayIso,
  selectedDate,
  onSelectDate,
  weeksCount = 16,
  embedded = false,
}: {
  heatmap: Record<string, number>;
  entriesByDate?: Record<string, DayEntryPreview[]>;
  todayIso: string;
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
  weeksCount?: number;
  embedded?: boolean;
}) {
  const todayParts = useMemo(() => parseIsoParts(todayIso), [todayIso]);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() =>
    selectedDate ? parseIsoParts(selectedDate).year : todayParts.year
  );
  const [viewMonth, setViewMonth] = useState(() =>
    selectedDate ? parseIsoParts(selectedDate).month : todayParts.month
  );
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
        setHoveredDate(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPickerOpen(false);
        setHoveredDate(null);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [pickerOpen]);

  const { weeks, monthLabels } = useMemo(() => {
    const { year, month, day } = todayParts;
    const end = new Date(Date.UTC(year, month, day));
    const dayOfWeek = end.getUTCDay();
    const gridEnd = new Date(end);
    gridEnd.setUTCDate(gridEnd.getUTCDate() + (6 - dayOfWeek));

    const totalDays = weeksCount * 7;
    const gridStart = new Date(gridEnd);
    gridStart.setUTCDate(gridStart.getUTCDate() - (totalDays - 1));

    const cols: DayCell[][] = [];
    const months: (string | null)[] = [];
    const cursor = new Date(gridStart);
    let lastMonth = -1;
    let lastLabelCol = -4;

    for (let w = 0; w < weeksCount; w++) {
      const col: DayCell[] = [];
      let colMonthLabel: string | null = null;

      for (let d = 0; d < 7; d++) {
        const key = cursor.toISOString().slice(0, 10);
        const curMonth = cursor.getUTCMonth();

        if (
          curMonth !== lastMonth &&
          (d === 0 || cursor.getUTCDate() === 1) &&
          w - lastLabelCol >= 3 &&
          w <= weeksCount - 2
        ) {
          colMonthLabel = formatMonthLabel(key);
          lastMonth = curMonth;
          lastLabelCol = w;
        } else if (curMonth !== lastMonth && d === 0) {
          lastMonth = curMonth;
        }

        const isFuture = key > todayIso;
        const dayEntries = isFuture ? [] : (entriesByDate[key] ?? []);
        const count = isFuture ? -1 : Math.max(heatmap[key] ?? 0, dayEntries.length);

        const firstEntry = dayEntries[0];
        const tooltipLabel =
          count < 0
            ? ""
            : firstEntry
              ? `${formatShortDate(key)} — ${firstEntry.topic}: ${firstEntry.title}${dayEntries.length > 1 ? ` (+${dayEntries.length - 1} more)` : ""
              }`
              : `${formatShortDate(key)} — No concept logged`;

        col.push({
          date: key,
          count,
          entries: dayEntries,
          label: tooltipLabel,
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }

      cols.push(col);
      months.push(colMonthLabel);
    }

    return { weeks: cols, monthLabels: months };
  }, [heatmap, entriesByDate, todayIso, todayParts, weeksCount]);

  // Month calendar cells for the custom theme-matched date picker
  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
    const startOffset = firstOfMonth.getUTCDay(); // 0 = Sun
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: { date: string; dayNum: number; inMonth: boolean }[] = [];
    for (let i = 0; i < totalSlots; i++) {
      const dt = new Date(Date.UTC(viewYear, viewMonth, 1 - startOffset + i));
      cells.push({
        date: dt.toISOString().slice(0, 10),
        dayNum: dt.getUTCDate(),
        inMonth: dt.getUTCMonth() === viewMonth,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const canGoNextMonth =
    viewYear < todayParts.year ||
    (viewYear === todayParts.year && viewMonth < todayParts.month);

  const shiftMonth = (delta: -1 | 1) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
  };

  const openPicker = () => {
    const anchor = selectedDate ? parseIsoParts(selectedDate) : todayParts;
    setViewYear(anchor.year);
    setViewMonth(anchor.month);
    setPickerOpen((prev) => !prev);
  };

  // Active cell for the live hover/selected inspector panel
  const inspectedDate = hoveredDate ?? selectedDate;
  const inspectedEntries = inspectedDate ? (entriesByDate[inspectedDate] ?? []) : [];
  const inspectedFirst = inspectedEntries[0] ?? null;

  const cellColor = (count: number, isSelected: boolean, isHovered: boolean) => {
    if (count < 0) return "bg-transparent border-transparent pointer-events-none";
    if (isSelected) return "bg-foreground border-foreground";
    if (count === 0) {
      return isHovered
        ? "bg-bg-subtle border-foreground/60"
        : "bg-bg-subtle border-border/70 hover:border-foreground/50";
    }
    if (count === 1) return "bg-success/55 border-success/65 hover:border-foreground";
    if (count === 2) return "bg-success/80 border-success/85 hover:border-foreground";
    return "bg-success border-success hover:border-foreground";
  };

  return (
    <div className={cn(!embedded && "border border-border bg-card p-4")}>
      {/* Header Row: Legend */}
      <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
        <span>LAST {weeksCount} WEEKS</span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          <span className="size-2 border border-border/70 bg-bg-subtle" />
          <span className="size-2 border border-success/65 bg-success/55" />
          <span className="size-2 border border-success bg-success" />
          <span>More</span>
        </div>
      </div>

      {/* Month Labels aligned over week columns */}
      <div className="mb-1 flex items-end gap-1.5">
        <div className="w-3 shrink-0" aria-hidden="true" />
        <div
          className="grid flex-1 gap-1 font-mono text-[8px] uppercase tracking-[0.06em] text-ink-faint"
          style={{ gridTemplateColumns: `repeat(${weeksCount}, minmax(0, 1fr))` }}
        >
          {monthLabels.map((lbl, idx) => (
            <span key={idx} className="overflow-visible whitespace-nowrap leading-none">
              {lbl ?? ""}
            </span>
          ))}
        </div>
      </div>

      {/* Weekday Labels + Interactive Contribution Grid */}
      <div
        className="flex items-stretch gap-1.5"
        onMouseLeave={() => setHoveredDate(null)}
      >
        <div className="grid w-3 shrink-0 grid-rows-7 gap-1 font-mono text-[8px] leading-none text-ink-faint">
          {WEEKDAY_LABELS.map((dayLbl, i) => (
            <span key={i} className="flex items-center justify-center">
              {dayLbl}
            </span>
          ))}
        </div>

        <div
          className="grid max-w-[360px] flex-1 gap-1"
          style={{ gridTemplateColumns: `repeat(${weeksCount}, minmax(0, 1fr))` }}
        >
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1">
              {week.map((day) => {
                const isSelected = selectedDate === day.date;
                const isHovered = hoveredDate === day.date;
                const isFuture = day.count < 0;

                return (
                  <button
                    key={day.date}
                    type="button"
                    disabled={isFuture}
                    title={day.label}
                    aria-label={day.label || undefined}
                    onMouseEnter={() => {
                      if (!isFuture) setHoveredDate(day.date);
                    }}
                    onFocus={() => {
                      if (!isFuture) setHoveredDate(day.date);
                    }}
                    onBlur={() => setHoveredDate(null)}
                    onClick={() => {
                      if (day.count > 0 || isSelected) {
                        onSelectDate(isSelected ? null : day.date);
                      }
                    }}
                    className={cn(
                      "aspect-square w-full min-w-[9px] border transition-colors duration-100 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      cellColor(day.count, isSelected, isHovered),
                      day.count > 0 || isSelected ? "cursor-pointer" : "cursor-default"
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Live Hover / Selected Topic-of-the-Day Readout */}
      <div className="mt-3 min-h-[54px] border border-border bg-bg-subtle/60 px-2.5 py-2">
        {inspectedDate ? (
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.12em]">
              <span className="shrink-0 font-semibold text-foreground">
                {formatShortDate(inspectedDate)}
              </span>
              {inspectedFirst ? (
                <span className="max-w-full truncate border border-success/40 bg-success-tint px-1.5 py-0.5 text-[8px] font-semibold text-success">
                  {inspectedFirst.topic}
                </span>
              ) : (
                <span className="text-ink-faint">NO ENTRY</span>
              )}
            </div>
            {inspectedFirst ? (
              <p className="line-clamp-1 text-[11px] font-medium text-ink-muted">
                {inspectedFirst.title}
                {inspectedEntries.length > 1 ? ` (+${inspectedEntries.length - 1})` : ""}
              </p>
            ) : (
              <p className="text-[11px] text-ink-faint">
                Hover a highlighted square to preview its topic.
              </p>
            )}
          </div>
        ) : (
          <div className="flex h-full flex-col justify-center">
            <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              DAY INSPECTOR
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Hover any date to see its topic · Click to filter
            </p>
          </div>
        )}
      </div>

      {/* Custom Theme-Matched Aerospace Date Picker */}
      <div ref={pickerRef} className="relative mt-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openPicker}
            aria-expanded={pickerOpen}
            aria-haspopup="dialog"
            className={cn(
              "flex h-8 flex-1 items-center justify-between gap-2 border px-2.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors outline-none focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/30",
              pickerOpen || selectedDate
                ? "border-foreground bg-bg-subtle text-foreground"
                : "border-border bg-background text-ink-muted hover:border-foreground/50 hover:text-foreground"
            )}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Calendar className="size-3 shrink-0" aria-hidden="true" />
              <span>{selectedDate ? formatShortDate(selectedDate) : "Filter by date"}</span>
            </span>
            <ChevronDown
              className={cn(
                "size-3 shrink-0 transition-transform duration-150",
                pickerOpen && "rotate-180"
              )}
              aria-hidden="true"
            />
          </button>

          {selectedDate ? (
            <button
              type="button"
              onClick={() => {
                onSelectDate(null);
                setPickerOpen(false);
              }}
              aria-label="Clear date filter"
              className="inline-flex h-8 shrink-0 items-center gap-1 border border-border bg-bg-subtle px-2 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-foreground transition-colors hover:border-foreground"
            >
              <X className="size-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          ) : null}
        </div>

        {/* Sharp 0px Aerospace Calendar Popover (Dark Obsidian & Light Blueprint native) */}
        {pickerOpen ? (
          <div
            role="dialog"
            aria-label="Choose a date to filter daily learning notes"
            className="absolute bottom-full left-0 z-50 mb-1.5 w-full max-w-[320px] border border-border-strong bg-card shadow-e2"
            onMouseLeave={() => setHoveredDate(null)}
          >
            {/* Popover Month Header */}
            <div className="flex items-center justify-between border-b border-border bg-bg-subtle px-2.5 py-2 font-mono">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="flex size-6 items-center justify-center border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-card hover:text-foreground"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
              </button>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
                {formatMonthYear(viewYear, viewMonth)}
              </span>
              <button
                type="button"
                disabled={!canGoNextMonth}
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="flex size-6 items-center justify-center border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-card hover:text-foreground disabled:opacity-30 disabled:hover:border-transparent disabled:hover:bg-transparent"
              >
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Weekday Columns */}
            <div className="grid grid-cols-7 border-b border-border/60 bg-bg-subtle/40 px-2 py-1.5 text-center font-mono text-[8px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              {CALENDAR_HEADERS.map((h) => (
                <span key={h}>{h}</span>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-1 p-2 font-mono">
              {calendarDays.map((cell) => {
                const isFuture = cell.date > todayIso;
                const isSelected = selectedDate === cell.date;
                const isToday = cell.date === todayIso;
                const dayEntries = entriesByDate[cell.date] ?? [];
                const hasNote = dayEntries.length > 0 || (heatmap[cell.date] ?? 0) > 0;

                return (
                  <button
                    key={cell.date}
                    type="button"
                    disabled={isFuture}
                    onMouseEnter={() => {
                      if (!isFuture) setHoveredDate(cell.date);
                    }}
                    onClick={() => {
                      onSelectDate(isSelected ? null : cell.date);
                      setPickerOpen(false);
                    }}
                    className={cn(
                      "relative flex h-7 w-full items-center justify-center border text-[10px] tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isFuture && "cursor-not-allowed border-transparent text-ink-faint/30",
                      !isFuture &&
                      !isSelected &&
                      !hasNote &&
                      (cell.inMonth
                        ? "border-transparent text-ink-muted hover:border-border hover:bg-bg-subtle hover:text-foreground"
                        : "border-transparent text-ink-faint/45 hover:border-border hover:bg-bg-subtle"),
                      !isFuture &&
                      !isSelected &&
                      hasNote &&
                      "border-success/45 bg-success-tint font-semibold text-foreground hover:border-foreground",
                      isSelected &&
                      "border-foreground bg-foreground font-semibold text-background",
                      isToday && !isSelected && "border-foreground/50"
                    )}
                  >
                    <span>{cell.dayNum}</span>
                    {hasNote && !isSelected ? (
                      <span
                        className="absolute bottom-0.5 size-1 bg-success"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Footer Quick Actions */}
            <div className="flex items-center justify-between border-t border-border bg-bg-subtle/60 px-2.5 py-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em]">
              <button
                type="button"
                onClick={() => {
                  onSelectDate(null);
                  setPickerOpen(false);
                }}
                className="text-ink-muted transition-colors hover:text-foreground"
              >
                Clear
              </button>
              <span className="inline-flex items-center gap-1 text-[8px] font-normal text-ink-faint">
                <span className="size-1.5 bg-success" aria-hidden="true" />
                Logged day
              </span>
              <button
                type="button"
                onClick={() => {
                  const todayDate = toIsoDate(todayParts.year, todayParts.month, todayParts.day);
                  onSelectDate(todayDate);
                  setViewYear(todayParts.year);
                  setViewMonth(todayParts.month);
                  setPickerOpen(false);
                }}
                className="text-foreground underline underline-offset-4 hover:opacity-75"
              >
                Today
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
