"use client";

import React from "react";
import {
  ROTOR_GEOMETRY,
  type DronePhase,
  type ScannerBeamMode,
} from "@/lib/drone-constants";
import type { NfzStage } from "@/lib/drone-nfz";
import { cn } from "@/lib/utils";

/* ============================================================================
 * 100% Coded High-Detail Vector Recon Drone SVG
 * - parked: blades resting motionless on the wireless charging pad
 * - airborne: 4 blades + tip arcs driven at 60fps via refs (zero React jitter)
 * ============================================================================ */
export function TacticalDroneSvg({
  boosting,
  hasLock,
  scannerMode = hasLock ? "target" : "none",
  nfzStage = "clear",
  lowBattery = false,
  parked = false,
  charging = false,
  reducedMotion = false,
  bladeRefs,
  discRefs,
  tipArcRefs,
  gimbalRef,
  lensRef,
  scanPolyRef,
  downwashRingRef,
}: {
  boosting: boolean;
  hasLock: boolean;
  scannerMode?: ScannerBeamMode;
  nfzStage?: NfzStage;
  lowBattery?: boolean;
  parked?: boolean;
  charging?: boolean;
  reducedMotion?: boolean;
  bladeRefs?: React.MutableRefObject<(SVGLineElement | null)[]>;
  discRefs?: React.MutableRefObject<(SVGGElement | null)[]>;
  tipArcRefs?: React.MutableRefObject<(SVGGElement | null)[]>;
  gimbalRef?: React.RefObject<SVGGElement | null>;
  lensRef?: React.RefObject<SVGCircleElement | null>;
  scanPolyRef?: React.RefObject<SVGPolygonElement | null>;
  downwashRingRef?: React.RefObject<SVGEllipseElement | null>;
}) {
  const isNfzCritical = !parked && nfzStage === "intrusion";
  const isNfzWarning = !parked && (nfzStage === "perimeter" || nfzStage === "buffer");
  const isNfzActive = isNfzCritical || isNfzWarning;
  const strobeDur = isNfzCritical
    ? "0.42s"
    : isNfzWarning
      ? "0.75s"
      : lowBattery && !parked
        ? "0.85s"
        : "1.35s";

  const mastLedClass = isNfzCritical
    ? "fill-error"
    : isNfzWarning || (lowBattery && !parked)
      ? "fill-warning"
      : boosting && !parked
        ? "fill-warning"
        : !parked || charging
          ? "fill-success"
          : "fill-ink-faint";

  const resolvedBeamMode: ScannerBeamMode = parked
    ? "none"
    : scannerMode !== "none"
      ? scannerMode
      : hasLock
        ? "target"
        : "none";

  const beamColor =
    resolvedBeamMode === "nfz_critical"
      ? "var(--error)"
      : resolvedBeamMode === "nfz_buffer"
        ? "var(--warning)"
        : "var(--success)";

  const beamOpacity =
    resolvedBeamMode === "nfz_critical"
      ? "0.52"
      : resolvedBeamMode === "nfz_buffer"
        ? "0.42"
        : resolvedBeamMode === "landing"
          ? "0.34"
          : "0.48";

  return (
    <div className="relative flex flex-col items-center">
      {/* Gimbal Optical Scanner Cone: Target Lock (Green), NFZ Threat Lock (Amber/Red), or IR Pad Alignment (Landing) */}
      {resolvedBeamMode !== "none" ? (
        <svg
          viewBox="0 0 120 64"
          className="pointer-events-none absolute top-[40px] h-[60px] w-[120px] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pilot-scan-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={beamColor} stopOpacity={beamOpacity} />
              <stop offset="100%" stopColor={beamColor} stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon
            ref={scanPolyRef}
            points="54,0 66,0 104,54 16,54"
            fill="url(#pilot-scan-grad)"
          />
        </svg>
      ) : null}

      <svg
        viewBox="0 0 144 80"
        className={cn(
          "overflow-visible",
          parked ? "h-[57px] w-[104px]" : "h-[72px] w-[132px]"
        )}
        aria-hidden="true"
      >
        {/* Ground-effect rotor downwash shimmer ring (modulated live near takeoff/landing altitude) */}
        {!parked ? (
          <ellipse
            ref={downwashRingRef}
            cx="72"
            cy="64"
            rx="44"
            ry="6.5"
            fill="none"
            style={{ opacity: 0 }}
            className={boosting ? "stroke-warning/65" : "stroke-success/55"}
            strokeWidth="1.25"
            strokeDasharray="8 6"
          />
        ) : null}

        {/* Outer Carbon-Fiber Boom Arms */}
        <line
          x1="22"
          y1="28"
          x2="54"
          y2="40"
          className="stroke-foreground"
          strokeWidth="3.4"
          strokeLinecap="square"
        />
        <line
          x1="122"
          y1="28"
          x2="90"
          y2="40"
          className="stroke-foreground"
          strokeWidth="3.4"
          strokeLinecap="square"
        />
        {/* Rear Boom Stabilizer Arms */}
        <line x1="38" y1="20" x2="58" y2="34" className="stroke-ink-muted" strokeWidth="2.1" />
        <line x1="106" y1="20" x2="86" y2="34" className="stroke-ink-muted" strokeWidth="2.1" />

        {/* Landing Skids with Inductive Contact Pads */}
        <path
          d="M 55 49 L 47 61 L 57 61 M 89 49 L 97 61 L 87 61"
          fill="none"
          className={charging ? "stroke-success" : "stroke-ink-muted"}
          strokeWidth="2"
        />

        {/* Stealth Carbon Fuselage */}
        <polygon
          points="52,32 92,32 98,42 90,50 54,50 46,42"
          className={cn(
            "fill-card transition-colors",
            isNfzCritical
              ? "stroke-error"
              : boosting && !parked
                ? "stroke-warning"
                : "stroke-foreground"
          )}
          strokeWidth="1.9"
        />

        {/* Fuselage Boost / Counter-UAS Warning Telemetry Striping */}
        {!parked && (boosting || isNfzActive || lowBattery) ? (
          <>
            <line
              x1="54"
              y1="36"
              x2="62"
              y2="36"
              className={
                isNfzCritical
                  ? "stroke-error"
                  : isNfzWarning || lowBattery
                    ? "stroke-warning"
                    : "stroke-warning/90"
              }
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="82"
              y1="36"
              x2="90"
              y2="36"
              className={
                isNfzCritical
                  ? "stroke-error"
                  : isNfzWarning || lowBattery
                    ? "stroke-warning"
                    : "stroke-warning/90"
              }
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </>
        ) : null}

        {/* Wireless Inductive Receiver Coil Strip on Belly */}
        <line
          x1="58"
          y1="50"
          x2="86"
          y2="50"
          className={charging ? "stroke-success" : "stroke-border-strong"}
          strokeWidth="2.4"
        />

        {/* GPS / Telemetry Mast Dome */}
        <rect x="61" y="27" width="22" height="5" className="fill-foreground" />
        <line x1="72" y1="27" x2="72" y2="21" className="stroke-foreground" strokeWidth="1.4" />
        <circle cx="72" cy="20" r="2.2" className={mastLedClass}>
          {!parked && (isNfzActive || lowBattery) && !reducedMotion ? (
            <animate
              attributeName="opacity"
              values="1;0.22;1"
              dur={isNfzCritical ? "0.35s" : "0.7s"}
              repeatCount="indefinite"
            />
          ) : null}
        </circle>

        {/* 3-Axis Horizon-Stabilized Brushless Gimbal Camera (counter-rotates roll + pitch!) */}
        <g ref={gimbalRef} style={{ transformOrigin: "72px 44px" }}>
          <circle
            cx="72"
            cy="44"
            r="6"
            className={cn(
              "fill-background transition-colors",
              isNfzActive ? "stroke-error" : hasLock ? "stroke-success" : "stroke-foreground/80"
            )}
            strokeWidth="1.6"
          />
          <line
            x1="64"
            y1="44"
            x2="66.5"
            y2="44"
            className={isNfzActive ? "stroke-error/85" : "stroke-success/80"}
            strokeWidth="1"
          />
          <line
            x1="77.5"
            y1="44"
            x2="80"
            y2="44"
            className={isNfzActive ? "stroke-error/85" : "stroke-success/80"}
            strokeWidth="1"
          />
          <circle
            ref={lensRef}
            cx="72"
            cy="44"
            r="2.4"
            className={isNfzActive ? "fill-error" : hasLock ? "fill-success" : "fill-foreground"}
          />
        </g>

        {/* FAA / ICAO Navigation Lights: Port (Left) = RED, Starboard (Right) = GREEN */}
        <circle cx="22" cy="30" r="2.4" fill="#ef4444" opacity={parked && !charging ? 0.32 : 1}>
          {(!parked || charging) && !reducedMotion ? (
            <animate
              attributeName="opacity"
              values={parked ? "0.85;0.28;0.85" : isNfzActive ? "1;0.3;1" : "1;0.65;1"}
              dur={isNfzCritical ? "0.45s" : "1.6s"}
              repeatCount="indefinite"
            />
          ) : null}
        </circle>
        <circle cx="122" cy="30" r="2.4" fill="#22c55e" opacity={parked && !charging ? 0.32 : 1}>
          {(!parked || charging) && !reducedMotion ? (
            <animate
              attributeName="opacity"
              values={parked ? "0.28;0.85;0.28" : isNfzActive ? "0.3;1;0.3" : "0.65;1;0.65"}
              dur={isNfzCritical ? "0.45s" : "1.6s"}
              repeatCount="indefinite"
            />
          ) : null}
        </circle>

        {/* FAA Part 107 Anti-Collision Strobe Belly */}
        {!parked && !reducedMotion ? (
          <circle
            cx="72"
            cy="52"
            r={isNfzCritical || boosting ? "2.4" : "2.1"}
            fill={
              isNfzCritical
                ? "#ef4444"
                : isNfzWarning || lowBattery || boosting
                  ? "#f59e0b"
                  : "#ffffff"
            }
            stroke="var(--foreground)"
            strokeWidth="0.65"
          >
            <animate
              attributeName="opacity"
              values={isNfzActive ? "0;1;0;1;0" : "0;1;0;1;0;0;0;0;0"}
              dur={strobeDur}
              repeatCount="indefinite"
            />
          </circle>
        ) : null}

        {/* 4 Independent Quadcopter Rotors (High-RPM Multi-Arc Motion Blur Discs + Tip Streaks) */}
        {ROTOR_GEOMETRY.map((rotor, idx) => (
          <g key={idx}>
            <rect
              x={rotor.cx - 2.6}
              y={rotor.cy}
              width="5.2"
              height="6.2"
              className="fill-foreground"
            />
            {!parked ? (
              <g
                ref={(el) => {
                  if (discRefs) discRefs.current[idx] = el;
                }}
                style={{ opacity: 0 }}
              >
                <ellipse
                  cx={rotor.cx}
                  cy={rotor.cy}
                  rx={rotor.rx}
                  ry={boosting ? "4.6" : "3.9"}
                  className={cn(
                    boosting
                      ? "fill-warning/18 stroke-warning/75"
                      : "fill-foreground/14 stroke-foreground/60"
                  )}
                  strokeWidth="1"
                />
                <g
                  ref={(el) => {
                    if (tipArcRefs) tipArcRefs.current[idx] = el;
                  }}
                  style={{ transformOrigin: `${rotor.cx}px ${rotor.cy}px` }}
                >
                  <path
                    d={`M ${(rotor.cx - rotor.rx * 0.94).toFixed(1)} ${(rotor.cy - 1.2).toFixed(1)} A ${rotor.rx} ${boosting ? 4.6 : 3.9} 0 0 1 ${(rotor.cx - rotor.rx * 0.36).toFixed(1)} ${(rotor.cy - 3.4).toFixed(1)}`}
                    fill="none"
                    className={
                      boosting ? "stroke-warning" : "stroke-sky-400/85 dark:stroke-sky-300/80"
                    }
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${(rotor.cx + rotor.rx * 0.36).toFixed(1)} ${(rotor.cy + 3.4).toFixed(1)} A ${rotor.rx} ${boosting ? 4.6 : 3.9} 0 0 1 ${(rotor.cx + rotor.rx * 0.94).toFixed(1)} ${(rotor.cy + 1.2).toFixed(1)}`}
                    fill="none"
                    className={
                      boosting ? "stroke-warning" : "stroke-sky-400/85 dark:stroke-sky-300/80"
                    }
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </g>
                {boosting ? (
                  <ellipse
                    cx={rotor.cx}
                    cy={rotor.cy}
                    rx={rotor.rx * 1.12}
                    ry="5.1"
                    fill="none"
                    className="stroke-warning/50"
                    strokeWidth="0.95"
                    strokeDasharray="6 4"
                  />
                ) : null}
              </g>
            ) : null}
            {parked ? (
              <line
                x1={rotor.cx - rotor.rx * 0.82}
                y1={rotor.cy}
                x2={rotor.cx + rotor.rx * 0.82}
                y2={rotor.cy}
                className="stroke-foreground/85"
                strokeWidth="2.1"
              />
            ) : (
              <line
                ref={(el) => {
                  if (bladeRefs) bladeRefs.current[idx] = el;
                }}
                x1={rotor.cx - rotor.rx}
                y1={rotor.cy}
                x2={rotor.cx + rotor.rx}
                y2={rotor.cy}
                className="stroke-foreground"
                strokeWidth="2.1"
              />
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ============================================================================
 * 100% Coded Minimalist 2-Coil Wireless Charging Station (Hero Embedded)
 * - Blends seamlessly onto the SpaceX orbital grid (zero box clutter).
 * - Strictly 2 concentric isometric wireless inductive coils + parked drone.
 * - Shows ONLY the battery percentage underneath (hidden when pad is empty).
 * ============================================================================ */
export function HeroWirelessChargingPad({
  dockRef,
  phase,
  batteryPct,
  droneScale = 1,
  padInRange = false,
  reducedMotion = false,
  onTakeOff,
}: {
  dockRef: React.RefObject<HTMLDivElement | null>;
  phase: DronePhase;
  batteryPct: number;
  droneScale?: number;
  padInRange?: boolean;
  reducedMotion?: boolean;
  onTakeOff: () => void;
}) {
  const isDocked = phase === "docked";
  const isFull = batteryPct >= 99.95;
  const isCharging = isDocked && !isFull;
  const isCvTaper = isCharging && batteryPct >= 85;
  const isGuiding = phase === "rth_transit" || phase === "touchdown" || Boolean(padInRange);
  const roundedBatt = isFull ? 100 : Math.floor(batteryPct);
  const canTakeOff = isDocked && batteryPct >= 10;
  const waveDur = isCvTaper ? "2.1s" : "1.25s";
  const waveDelay = isCvTaper ? "1.05s" : "0.625s";

  return (
    <div
      ref={dockRef}
      data-drone-ui="true"
      className="relative flex w-[132px] select-none flex-col items-center sm:w-[164px]"
    >
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={canTakeOff ? onTakeOff : undefined}
        disabled={!canTakeOff}
        aria-label={
          isDocked
            ? isFull
              ? "Recon Drone charged to 100% (standby). Click to launch drone."
              : canTakeOff
                ? `Recon Drone charging at ${roundedBatt}%. Click to launch drone.`
                : `Recon Drone charging at ${roundedBatt}%. Minimum 10% required to launch.`
            : "Recon Drone wireless charging pad (idle)"
        }
        className={cn(
          "group relative flex h-[78px] w-[132px] items-center justify-center bg-transparent outline-none sm:h-[98px] sm:w-[164px]",
          canTakeOff ? "cursor-pointer" : "cursor-default"
        )}
      >
        <svg
          viewBox="0 0 164 98"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="coil-ambient-glow" cx="50%" cy="69%" r="48%">
              <stop
                offset="0%"
                stopColor={isGuiding ? "var(--warning)" : "var(--success)"}
                stopOpacity={
                  isGuiding ? "0.22" : isCharging ? (isCvTaper ? "0.14" : "0.24") : "0"
                }
              />
              <stop offset="100%" stopColor="var(--success)" stopOpacity="0" />
            </radialGradient>

            {/* Glow filter for electric pulse on the coil */}
            <filter
              id="coil-pulse-glow"
              filterUnits="userSpaceOnUse"
              x="-16"
              y="-16"
              width="196"
              height="130"
            >
              <feGaussianBlur stdDeviation="1.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {isCharging || isGuiding ? (
            <ellipse cx="82" cy="68" rx="64" ry="21" fill="url(#coil-ambient-glow)" />
          ) : null}

          <ellipse
            cx="82"
            cy="68"
            rx="54"
            ry="15"
            fill="none"
            className={cn(
              "transition-colors duration-500",
              isGuiding
                ? "stroke-warning"
                : isCharging
                  ? isCvTaper
                    ? "stroke-success/80"
                    : "stroke-success"
                  : "stroke-border-strong"
            )}
            strokeWidth={isCharging || isGuiding ? "1.6" : "1.2"}
          />

          <ellipse
            cx="82"
            cy="68"
            rx="30"
            ry="8.5"
            fill="none"
            className={cn(
              "transition-colors duration-500",
              isGuiding
                ? "stroke-warning"
                : isCharging
                  ? isCvTaper
                    ? "stroke-success/80"
                    : "stroke-success"
                  : "stroke-ink-faint/70"
            )}
            strokeWidth={isCharging ? "1.45" : "1.2"}
            strokeDasharray={isCharging ? "5 3" : undefined}
          />

          {isCharging && !reducedMotion ? (
            <>
              <ellipse
                cx="82"
                cy="68"
                rx="28"
                ry="8"
                fill="none"
                className="stroke-success"
                strokeWidth={isCvTaper ? "1.1" : "1.4"}
              >
                <animate attributeName="cy" values="68;42" dur={waveDur} repeatCount="indefinite" />
                <animate attributeName="rx" values="24;42" dur={waveDur} repeatCount="indefinite" />
                <animate
                  attributeName="opacity"
                  values={isCvTaper ? "0.52;0" : "0.85;0"}
                  dur={waveDur}
                  repeatCount="indefinite"
                />
              </ellipse>
              <ellipse
                cx="82"
                cy="68"
                rx="28"
                ry="8"
                fill="none"
                className="stroke-success"
                strokeWidth={isCvTaper ? "0.95" : "1.2"}
              >
                <animate
                  attributeName="cy"
                  values="68;42"
                  dur={waveDur}
                  begin={waveDelay}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="rx"
                  values="24;42"
                  dur={waveDur}
                  begin={waveDelay}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values={isCvTaper ? "0.48;0" : "0.8;0"}
                  dur={waveDur}
                  begin={waveDelay}
                  repeatCount="indefinite"
                />
              </ellipse>

              {/* ── Electric pulse dots flowing around the outer coil (exact cx=82 cy=68 rx=54 ry=15 ellipse) ── */}
              <g filter="url(#coil-pulse-glow)">
                {/* Pulse 1 — bright green spark */}
                <g>
                  <animateMotion
                    path="M 28 68 A 54 15 0 1 1 136 68 A 54 15 0 1 1 28 68"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                  <circle r="4" fill="#22c55e" fillOpacity="0.28" />
                  <circle r="2" fill="#22c55e" fillOpacity="1" />
                  <circle r="0.8" fill="white" fillOpacity="1" />
                </g>
                {/* Pulse 2 — opposite side of coil (negative begin avoids freezing at 0,0) */}
                <g>
                  <animateMotion
                    path="M 28 68 A 54 15 0 1 1 136 68 A 54 15 0 1 1 28 68"
                    dur="2.4s"
                    begin="-1.2s"
                    repeatCount="indefinite"
                  />
                  <circle r="3.4" fill="#22c55e" fillOpacity="0.22" />
                  <circle r="1.6" fill="#22c55e" fillOpacity="0.85" />
                  <circle r="0.6" fill="white" fillOpacity="0.9" />
                </g>
              </g>
            </>
          ) : null}
        </svg>

        {isDocked ? (
          <div
            style={{ transform: `scale(${droneScale.toFixed(3)})` }}
            className="relative z-10 transition-transform duration-200 group-hover:-translate-y-1"
          >
            <TacticalDroneSvg
              boosting={false}
              hasLock={false}
              parked
              charging={isCharging}
              reducedMotion={reducedMotion}
            />
          </div>
        ) : null}
      </button>

      <span
        aria-hidden={!isDocked}
        className={cn(
          "font-mono text-[11px] font-semibold tabular-nums tracking-[0.16em] transition-all duration-300",
          !isDocked
            ? "pointer-events-none select-none opacity-0"
            : isCharging
              ? "text-success"
              : roundedBatt <= 20
                ? "text-error"
                : "text-foreground/75"
        )}
      >
        {isDocked ? `${roundedBatt}%` : "100%"}
      </span>
    </div>
  );
}
