import { cn } from "@/lib/utils";

/**
 * AvailabilityBadge — sharp rectangular telemetry status tag.
 * Monochrome aerospace styling with status tones and subtle pulsing
 * telemetry indicator for active states.
 */

export type AvailabilityTone = "success" | "brand" | "info" | "muted";

const TONE_CLASSES: Record<AvailabilityTone, string> = {
  success: "border-success/40 bg-success-tint text-success",
  brand: "border-foreground/30 bg-foreground/10 text-foreground",
  info: "border-info/40 bg-info-tint text-info",
  muted: "border-border bg-bg-subtle text-ink-muted",
};

export function AvailabilityBadge({
  label,
  tone = "muted",
  className,
}: {
  label: string;
  tone?: AvailabilityTone;
  className?: string;
}) {
  const isActive = tone === "success" || tone === "brand";
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-2 rounded-[2px] border px-2.5 py-1.5 text-left",
        "font-mono text-[11px] font-medium uppercase leading-snug tracking-[0.12em]",
        TONE_CLASSES[tone],
        className
      )}
    >
      <span
        aria-hidden="true"
        className="relative flex size-2 shrink-0 items-center justify-center"
      >
        {isActive ? (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:animate-none" />
        ) : null}
        <span className="relative inline-flex size-1.5 rounded-full bg-current" />
      </span>
      {label}
    </span>
  );
}
