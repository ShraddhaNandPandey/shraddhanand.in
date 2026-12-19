import { cn } from "@/lib/utils";

/**
 * PageHeader — precision architectural header band: hairline structural grid,
 * monospace telemetry eyebrow, high-contrast H1, concise lede. One H1 per page.
 */
export function PageHeader({
  eyebrow,
  title,
  lede,
  className,
  children,
}: {
  eyebrow: string;
  title: string;
  lede?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "fb-glow-hero relative overflow-hidden bg-bg-subtle/60",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <svg
          className="h-full w-full text-foreground/[0.02]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="page-header-grid"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#page-header-grid)" />
        </svg>
      </div>

      <div className="relative mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:py-16">
        <p className="inline-flex items-center gap-2 rounded-full bg-foreground/[0.06] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          <span className="size-1.5 rounded-full bg-foreground/60" aria-hidden="true" />
          {eyebrow}
        </p>
        <h1 className="mt-4 max-w-4xl break-words font-heading text-h1 font-semibold tracking-[-0.025em] text-foreground">
          {title}
        </h1>
        {lede ? (
          <p className="mt-3.5 max-w-[62ch] text-base leading-relaxed text-ink-muted">
            {lede}
          </p>
        ) : null}
        {children ? (
          <div className="mt-6 flex flex-wrap items-center gap-2.5">{children}</div>
        ) : null}
      </div>
    </section>
  );
}
