import { cn } from "@/lib/utils";

/**
 * SectionHeader — aerospace telemetry eyebrow, uppercase tracked heading,
 * and optional lede block used across public sections.
 */
export function SectionHeader({
  eyebrow,
  title,
  lede,
  align = "left",
  className,
  headingId,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  align?: "left" | "center";
  className?: string;
  /** id for the h2 — sections reference it via aria-labelledby (WCAG 2.1 AA). */
  headingId?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        align === "center" && "items-center text-center",
        className
      )}
    >
      {eyebrow ? (
        <p className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-ink-muted">
          <span
            aria-hidden="true"
            className="h-px w-5 shrink-0 bg-foreground/45"
          />
          <span aria-hidden="true" className="shrink-0 text-foreground/45">
            {"//"}
          </span>
          <span>{eyebrow}</span>
        </p>
      ) : null}
      <h2
        id={headingId}
        className="text-h2 font-semibold uppercase tracking-[0.04em] break-words text-balance text-foreground"
      >
        {title}
      </h2>
      {lede ? (
        <p className="max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
          {lede}
        </p>
      ) : null}
    </div>
  );
}
