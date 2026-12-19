import { cn } from "@/lib/utils";

/**
 * NodeMotif — subtle SpaceX orbital trajectory & engineering coordinate grid.
 * Purely decorative (aria-hidden), static SVG with deterministic coordinates
 * using currentColor at low opacity so SSR and client markup always match.
 */

const GRID_X = [40, 120, 200, 280, 360];
const GRID_Y = [40, 120, 200, 280];

const WAYPOINTS: Array<{ x: number; y: number }> = [
  { x: 120, y: 200 },
  { x: 248, y: 128 },
  { x: 356, y: 44 },
];

export function NodeMotif({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 320"
      fill="none"
      aria-hidden="true"
      className={cn("pointer-events-none select-none text-foreground", className)}
    >
      {/* Engineering coordinate grid */}
      {GRID_X.map((x) => (
        <line
          key={`vx-${x}`}
          x1={x}
          y1={0}
          x2={x}
          y2={320}
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="0.75"
        />
      ))}
      {GRID_Y.map((y) => (
        <line
          key={`hy-${y}`}
          x1={0}
          y1={y}
          x2={400}
          y2={y}
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="0.75"
        />
      ))}

      {/* Primary orbital trajectory arc */}
      <path
        d="M24 296 C156 268 282 184 368 28"
        stroke="currentColor"
        strokeOpacity="0.42"
        strokeWidth="1.15"
      />

      {/* Secondary dashed transfer orbit */}
      <path
        d="M64 308 C196 286 312 204 388 64"
        stroke="currentColor"
        strokeOpacity="0.24"
        strokeWidth="0.85"
        strokeDasharray="3 5"
      />

      {/* Telemetry waypoint reticles */}
      {WAYPOINTS.map(({ x, y }) => (
        <g key={`${x}-${y}`} stroke="currentColor" strokeOpacity="0.5">
          <line x1={x - 5} y1={y} x2={x + 5} y2={y} strokeWidth="0.85" />
          <line x1={x} y1={y - 5} x2={x} y2={y + 5} strokeWidth="0.85" />
          <rect
            x={x - 1.5}
            y={y - 1.5}
            width="3"
            height="3"
            fill="currentColor"
            fillOpacity="0.6"
            stroke="none"
          />
        </g>
      ))}
    </svg>
  );
}
