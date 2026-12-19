import { cn } from "@/lib/utils";

/**
 * StatusBadge — sharp monospace telemetry classification badge for projects
 * and research. Semantic status tones are reserved for real status signals.
 */
const TONES = {
  neutral: "bg-foreground/[0.07] text-foreground",
  success: "bg-success-tint text-success",
  warning: "bg-warning-tint text-warning",
  info: "bg-info-tint text-info",
  muted: "bg-foreground/[0.05] text-ink-muted",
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
        "inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-semibold uppercase leading-snug tracking-[0.1em]",
        TONES[tone],
        className
      )}
    >
      {label}
    </span>
  );
}
