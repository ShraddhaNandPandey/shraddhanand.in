import { FileLock2, Gem, Newspaper, Waves } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import type { CoverKind } from "@/lib/content/types";
import { cn } from "@/lib/utils";

/**
 * BrandedCover — monochrome aerospace cover panel used wherever a real
 * screenshot is unavailable (PH-20): obsidian carbon gradient, crisp white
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
  return (
    <div
      role="img"
      aria-label={`${title} — branded cover illustration`}
      className={cn(
        "relative flex h-44 items-center justify-center overflow-hidden border-b border-border bg-linear-to-br from-slate-50 via-blue-50/70 to-slate-100 dark:from-neutral-950 dark:via-neutral-900 dark:to-black",
        className
      )}
    >
      {/* Blueprint engineering grid & corner registration ticks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      >
        <svg
          className="h-full w-full text-slate-900 opacity-[0.07] dark:text-white dark:opacity-[0.09]"
          viewBox="0 0 400 176"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <pattern id={`cover-grid-${kind}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>
          <rect width="400" height="176" fill={`url(#cover-grid-${kind})`} />
        </svg>
        <span className="absolute left-3 top-3 h-2.5 w-2.5 border-l border-t border-slate-900/25 dark:border-white/30" />
        <span className="absolute right-3 top-3 h-2.5 w-2.5 border-r border-t border-slate-900/25 dark:border-white/30" />
        <span className="absolute bottom-3 left-3 h-2.5 w-2.5 border-b border-l border-slate-900/25 dark:border-white/30" />
      </div>

      <div className="relative flex flex-col items-center gap-2 px-4 text-center transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:gap-3 sm:px-6">
        <span className="flex size-10 items-center justify-center rounded-none border border-slate-900/20 bg-white/80 backdrop-blur-xs transition-colors duration-200 group-hover:border-slate-900/40 group-hover:bg-white dark:border-white/25 dark:bg-white/5 dark:group-hover:border-white/50 dark:group-hover:bg-white/10 sm:size-12">
          <Icon className="size-5 text-slate-900 dark:text-white" aria-hidden="true" />
        </span>
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-slate-700 dark:text-neutral-300">
          {label}
        </p>
      </div>

      <span className="absolute bottom-2.5 right-2.5 flex size-7 items-center justify-center rounded-[2px] border border-slate-900/15 bg-white shadow-xs dark:border-white/20 dark:bg-white/95 sm:bottom-3 sm:right-3 sm:size-8">
        <BrandMark variant="mark" size={20} />
      </span>
    </div>
  );
}
