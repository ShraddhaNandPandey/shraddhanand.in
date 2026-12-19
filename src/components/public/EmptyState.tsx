import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * EmptyState — branded empty/pending state (v2 §4.7): Lucide icon,
 * one-line explanation, primary action. Used by blog listing, filtered
 * listings and pending-content sections. Never fake content.
 */
export function EmptyState({
  icon: Icon,
  title,
  explanation,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  explanation: string;
  action?: { label: string; href: string };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3.5 rounded-none border border-dashed border-border-strong bg-card px-6 py-16 text-center",
        className
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-none border border-border-strong bg-bg-subtle text-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="font-heading text-h4 font-semibold uppercase tracking-[0.04em] text-foreground">
        {title}
      </p>
      <p className="max-w-md text-sm leading-relaxed text-ink-muted">{explanation}</p>
      {action ? (
        <Button asChild variant="outline" className="mt-2 h-11 rounded-none px-5 font-mono text-xs uppercase tracking-[0.12em]">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}
