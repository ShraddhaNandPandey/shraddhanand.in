import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Chip — sharp rectangular aerospace telemetry tag with optional icon.
 * Used for technology stacks, metadata indicators, and floating callouts.
 */
export function Chip({
  icon: Icon,
  label,
  floating = false,
  className,
}: {
  icon?: LucideIcon;
  label: string;
  /** Floating chips render elevated surfaces (hero profile card). */
  floating?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-card",
        "font-mono text-[11px] font-medium uppercase leading-none tracking-[0.12em] text-ink",
        "transition-colors duration-150 motion-reduce:transition-none",
        "hover:border-foreground/50 hover:bg-bg-subtle",
        floating ? "px-3 py-2 shadow-e2" : "px-2.5 py-1.5",
        className
      )}
    >
      {Icon ? (
        <Icon
          aria-hidden="true"
          className="size-3.5 shrink-0 text-ink-muted"
        />
      ) : null}
      {label}
    </span>
  );
}
