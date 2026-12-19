import { cn } from "@/lib/utils";

/**
 * BrandMark — SpaceX-inspired monochrome aerospace identity:
 *  - Pure obsidian black (#000000) sharp square (rx="2") with a crisp 1px
 *    white hairline border (#FFFFFF at 25% opacity).
 *  - Bold angular geometric "S" in pure #FFFFFF paired with a sweeping
 *    orbital trajectory arc launching up and right to an apex node.
 *  - Wide-tracked uppercase aerospace wordmark (SHRADDHANAND.).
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
  const idSuffix = `${size}-${variant}`;

  return (
    <span className={cn("inline-flex items-center gap-2 sm:gap-3", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        role="img"
        aria-label="SHRADDHANAND. monogram"
        className="shrink-0 transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      >
        <defs>
          <linearGradient
            id={`shr-arc-${idSuffix}`}
            x1="15"
            y1="55"
            x2="56"
            y2="9"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Obsidian aerospace square with crisp 1px hairline border */}
        <rect width="64" height="64" rx="2" fill="#000000" />
        <rect
          x="0.5"
          y="0.5"
          width="63"
          height="63"
          rx="1.5"
          stroke="#FFFFFF"
          strokeOpacity="0.25"
          strokeWidth="1"
        />

        {/* Bold angular geometric "S" */}
        <path
          d={BRAND_S_PATH}
          stroke="#FFFFFF"
          strokeWidth="4.8"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />

        {/* Sweeping SpaceX-style orbital trajectory arc */}
        <path
          d="M15 55 C39 54 53 38 56 9.5"
          stroke={`url(#shr-arc-${idSuffix})`}
          strokeWidth="2.4"
          strokeLinecap="butt"
        />

        {/* Orbital apex telemetry point */}
        <rect x="54.2" y="7.5" width="3.2" height="3.2" fill="#FFFFFF" />
      </svg>

      {variant === "lockup" ? (
        <span
          className={cn(
            "font-heading font-semibold uppercase tracking-[0.12em] whitespace-nowrap text-foreground select-none sm:tracking-[0.22em]",
            wordmarkClassName
          )}
          style={{ fontSize: `clamp(11px, ${size * 0.52}px, 5vw)`, lineHeight: 1 }}
        >
          SHRADDHANAND
          <span className="text-foreground/55">.</span>
        </span>
      ) : null}
    </span>
  );
}
