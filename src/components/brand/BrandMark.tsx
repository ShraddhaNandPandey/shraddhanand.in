import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * BrandMark — SHRADDHANAND. flagship brand monogram & wordmark:
 *  - Rounded obsidian squircle (rx="14") with subtle warm rim highlight.
 *  - Bold geometric "S" in crisp white paired with a warm Firebase amber-gold
 *    orbital trajectory arc launching up and right to an illuminated apex node.
 *  - React `useId()` guarantees unique SVG gradient IDs across multiple instances.
 */

export const BRAND_S_PATH =
  "M37 19 H19 L15 23 V29 L19 32.5 H35 L39 36 V43 L35 46.5 H16";

type BrandMarkProps = {
  /** Height of the mark in px; width scales with variant. */
  size?: number;
  /** mark = monogram only; lockup = monogram + wordmark. */
  variant?: "mark" | "lockup";
  /** Wordmark color class; defaults to primary text ink. */
  wordmarkClassName?: string;
  className?: string;
};

export function BrandMark({
  size = 28,
  variant = "lockup",
  wordmarkClassName,
  className,
}: BrandMarkProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `shr-arc-${uid}`;

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden={variant === "lockup" ? true : undefined}
        role={variant === "mark" ? "img" : undefined}
        aria-label={variant === "mark" ? "SHRADDHANAND. monogram" : undefined}
        className="shrink-0 transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="15"
            y1="55"
            x2="56"
            y2="9"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#71717A" stopOpacity="0.25" />
            <stop offset="55%" stopColor="#D4D4D8" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Pure black squircle badge with white hairline rim */}
        <rect width="64" height="64" rx="14" fill="#000000" />
        <rect
          x="0.75"
          y="0.75"
          width="62.5"
          height="62.5"
          rx="13.25"
          stroke="#FFFFFF"
          strokeOpacity="0.24"
          strokeWidth="1.5"
        />

        {/* Bold geometric "S" */}
        <path
          d={BRAND_S_PATH}
          stroke="#FFFFFF"
          strokeWidth="4.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Sweeping platinum-to-white orbital trajectory arc */}
        <path
          d="M15 54 C39 53 53 38 55 11"
          stroke={`url(#${gradId})`}
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Illuminated orbital apex node */}
        <circle cx="55" cy="10.5" r="2.5" fill="#FFFFFF" />
      </svg>

      {variant === "lockup" ? (
        <span
          className={cn(
            "font-heading text-xs font-semibold uppercase tracking-[0.11em] whitespace-nowrap text-foreground select-none sm:text-[13px] sm:tracking-[0.14em]",
            wordmarkClassName
          )}
          style={{ lineHeight: 1 }}
        >
          SHRADDHANAND
          <span className="text-brand-600 dark:text-brand-300">.</span>
        </span>
      ) : null}
    </span>
  );
}
