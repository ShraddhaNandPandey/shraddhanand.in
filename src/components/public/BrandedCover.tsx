import { FileLock2, Gem, Newspaper, Waves } from "lucide-react";
import { useId } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import type { CoverKind } from "@/lib/content/types";
import { cn } from "@/lib/utils";

/**
 * BrandedCover — pure monochrome cover panel used wherever a real
 * screenshot is unavailable (PH-20): obsidian carbon gradient, crisp
 * engineering grid, category iconography, and S monogram.
 */
const COVER_META: Record<
  CoverKind,
  { icon: typeof Gem; label: string }
> = {
  documents: { icon: FileLock2, label: "Confidential // Enterprise RAG" },
  gem: { icon: Gem, label: "Jewellery E-commerce" },
  spectrum: { icon: Waves, label: "Independent Research" },
  article: { icon: Newspaper, label: "Technical Article" },
};

export function BrandedCover({
  kind,
  title,
  className,
}: {
  kind: CoverKind;
  title: string;
  className?: string;
}) {
  const { icon: Icon, label } = COVER_META[kind];
  const uid = useId().replace(/:/g, "");
  const patternId = `cover-grid-${kind}-${uid}`;

  return (
    <div
      role="img"
      aria-label={`${title} — branded cover illustration`}
      className={cn(
        "relative flex h-44 items-center justify-center overflow-hidden border-b border-border bg-linear-to-br from-neutral-50 via-neutral-100 to-neutral-200/70 dark:from-neutral-950 dark:via-neutral-900 dark:to-black",
        className
      )}
    >
      {/* Blueprint engineering grid & corner registration ticks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      >
        <svg
          className="h-full w-full text-neutral-900 opacity-[0.06] dark:text-white dark:opacity-[0.08]"
          viewBox="0 0 400 176"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <pattern id={patternId} width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>
          <rect width="400" height="176" fill={`url(#${patternId})`} />
        </svg>
        <span className="absolute left-3 top-3 h-2.5 w-2.5 border-l border-t border-neutral-900/20 dark:border-white/25" />
        <span className="absolute right-3 top-3 h-2.5 w-2.5 border-r border-t border-neutral-900/20 dark:border-white/25" />
        <span className="absolute bottom-3 left-3 h-2.5 w-2.5 border-b border-l border-neutral-900/20 dark:border-white/25" />
      </div>

      <div className="relative flex flex-col items-center gap-2 px-4 text-center transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:gap-3 sm:px-6">
        <span className="flex size-10 items-center justify-center rounded-xl border border-neutral-900/15 bg-white/85 backdrop-blur-xs transition-colors duration-200 group-hover:border-neutral-900/35 group-hover:bg-white dark:border-white/20 dark:bg-white/5 dark:group-hover:border-white/40 dark:group-hover:bg-white/10 sm:size-12">
          <Icon className="size-5 text-neutral-900 dark:text-white" aria-hidden="true" />
        </span>
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-700 dark:text-neutral-300">
          {label}
        </p>
      </div>

      <span className="absolute bottom-2.5 right-2.5 flex size-7 items-center justify-center rounded-lg border border-neutral-900/15 bg-white shadow-xs dark:border-white/20 dark:bg-white/95 sm:bottom-3 sm:right-3 sm:size-8">
        <BrandMark variant="mark" size={20} />
      </span>
    </div>
  );
}
