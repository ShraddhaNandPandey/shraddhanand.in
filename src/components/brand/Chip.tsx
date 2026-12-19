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
        "inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.06]",
        "font-mono text-[11px] font-medium leading-none tracking-[0.04em] text-ink",
        "transition-colors duration-150 motion-reduce:transition-none",
        "hover:bg-foreground/[0.11]",
        floating ? "px-3.5 py-2 shadow-e2" : "px-3 py-1.5",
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
