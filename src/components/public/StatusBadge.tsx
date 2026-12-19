import { cn } from "@/lib/utils";

/**
 * StatusBadge — sharp monospace telemetry classification badge for projects
 * and research. Semantic status tones are reserved for real status signals.
 */
const TONES = {
  neutral: "border-border-strong bg-bg-subtle text-foreground",
  success: "border-success/40 bg-success-tint text-success",
  warning: "border-warning/40 bg-warning-tint text-warning",
  info: "border-info/40 bg-info-tint text-info",
  muted: "border-border bg-card text-ink-muted",
} as const;

export function StatusBadge({
  label,
  tone = "neutral",
  className,
}: {
  label: string;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-none border px-2.5 py-1 font-mono text-[10px] font-medium uppercase leading-snug tracking-[0.12em]",
        TONES[tone],
        className
      )}
    >
      {label}
    </span>
  );
}
