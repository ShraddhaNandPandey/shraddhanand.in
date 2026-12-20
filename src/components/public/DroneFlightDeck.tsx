"use client";

import { motion } from "framer-motion";
import {
  Battery,
  BatteryLow,
  Camera,
  Compass,
  Crosshair,
  Flame,
  Maximize2,
  Minus,
  Navigation,
  Power,
  Radar,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FLIGHT_MODE_SPEC,
  SITE_SECTORS,
  WIND_PRESET_SPEC,
  type ActiveDirState,
  type AvionicsTelemetry,
  type DronePhase,
  type FlightMode,
  type LockedTarget,
  type SectorTarget,
  type StickVector,
  type WindPreset,
} from "@/lib/drone-constants";
import { cn } from "@/lib/utils";

type DroneFlightDeckProps = {
  phase: DronePhase;
  flightMode: FlightMode;
  windPreset: WindPreset;
  hudMinimized: boolean;
  setHudMinimized: (v: boolean) => void;
  telemetry: AvionicsTelemetry;
  roundedBattery: number;
  lockedTarget: LockedTarget | null;
  muted: boolean;
  autoEnterOnHover: boolean;
  setAutoEnterOnHover: React.Dispatch<React.SetStateAction<boolean>>;
  activeDirs: ActiveDirState;
  currentSectorKey: string | null;
  effectiveVisited: string[];
  selectFlightMode: (mode: FlightMode) => void;
  cycleWindPreset: () => void;
  engageTarget: (target: LockedTarget | null) => void;
  capturePhoto: () => void;
  toggleMute: () => void;
  initiateRthLand: (reason?: "manual" | "low_battery") => void;
  flyToSector: (sector: SectorTarget) => void;
  onStickChange: (vec: StickVector) => void;
  onBoostHold: (pressed: boolean, e?: React.PointerEvent<HTMLButtonElement>) => void;
};

/** 360° Proportional Real-Game Virtual Analog Thumbstick for touch & pointer flight control. */
function AnalogThumbstick({
  activeDirs,
  boosting,
  disabled,
  variant = "dock",
  onStickChange,
}: {
  activeDirs: ActiveDirState;
  boosting: boolean;
  disabled: boolean;
  variant?: "dock" | "game";
  onStickChange: (vec: StickVector) => void;
}) {
  const isGame = variant === "game";
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [puckOffset, setPuckOffset] = useState<{
    x: number;
    y: number;
    normX: number;
    normY: number;
    dragging: boolean;
  }>({
    x: 0,
    y: 0,
    normX: 0,
    normY: 0,
    dragging: false,
  });

  const updateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const maxRadius = Math.max(22, Math.min(36, rect.width * 0.34));
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius && dist > 0) {
        const scale = maxRadius / dist;
        dx *= scale;
        dy *= scale;
      }

      const normMag = Math.min(1, dist / maxRadius);
      // 10% center deadzone + smooth precision curve (fine hover control near center, full speed at rim)
      const raw = normMag < 0.1 ? 0 : (normMag - 0.1) / 0.9;
      const outScale = 0.65 * raw + 0.35 * raw * raw;
      const inv = dist > 0 ? 1 / dist : 0;
      const vx = dist > 0 ? dx * inv * outScale : 0;
      const vy = dist > 0 ? dy * inv * outScale : 0;

      setPuckOffset({
        x: dx,
        y: dy,
        normX: maxRadius > 0 ? dx / maxRadius : 0,
        normY: maxRadius > 0 ? dy / maxRadius : 0,
        dragging: true,
      });
      onStickChange({ x: vx, y: vy, active: true });
    },
    [onStickChange]
  );

  const releaseStick = useCallback(() => {
    pointerIdRef.current = null;
    setPuckOffset({ x: 0, y: 0, normX: 0, normY: 0, dragging: false });
    onStickChange({ x: 0, y: 0, active: false });
  }, [onStickChange]);

  // If flight phase disables controls mid-drag, cleanly zero out the stick
  useEffect(() => {
    if (disabled && pointerIdRef.current !== null) {
      const id = window.setTimeout(() => releaseStick(), 0);
      return () => window.clearTimeout(id);
    }
  }, [disabled, releaseStick]);

  const kbX = (activeDirs.right ? 1 : 0) - (activeDirs.left ? 1 : 0);
  const kbY = (activeDirs.down ? 1 : 0) - (activeDirs.up ? 1 : 0);
  const kbNorm = kbX !== 0 && kbY !== 0 ? 0.7071 : 1;
  const kbPreviewDist = isGame ? 32 : 24;
  const displayX = puckOffset.dragging ? puckOffset.x : kbX * kbNorm * kbPreviewDist;
  const displayY = puckOffset.dragging ? puckOffset.y : kbY * kbNorm * kbPreviewDist;
  const normX = puckOffset.dragging ? puckOffset.normX : kbX * kbNorm * 0.82;
  const normY = puckOffset.dragging ? puckOffset.normY : kbY * kbNorm * 0.82;
  const mag = Math.min(1, Math.hypot(normX, normY));
  const isEngaged = puckOffset.dragging || kbX !== 0 || kbY !== 0;

  // Directional outer-rim glow arc path in 100x100 SVG space
  const arcAngle = Math.atan2(normY, normX);
  const arcHalfSpread = 0.56; // ~32 deg each side
  const arcR = 46;
  const a1 = arcAngle - arcHalfSpread;
  const a2 = arcAngle + arcHalfSpread;
  const arcPath =
    mag > 0.12
      ? `M ${(50 + Math.cos(a1) * arcR).toFixed(2)} ${(50 + Math.sin(a1) * arcR).toFixed(2)} A ${arcR} ${arcR} 0 0 1 ${(50 + Math.cos(a2) * arcR).toFixed(2)} ${(50 + Math.sin(a2) * arcR).toFixed(2)}`
      : "";

  const accentStroke = boosting ? "#f59e0b" : "#22c55e";

  return (
    <div
      ref={padRef}
      role="slider"
      tabIndex={0}
      aria-label="Flight Stick — Drag for 360 degree proportional velocity and banking (or use WASD / Arrow keys)"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(mag * 100)}
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture is unsupported
        }
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          try {
            navigator.vibrate(6);
          } catch {
            // Ignore haptic errors
          }
        }
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        releaseStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        releaseStick();
      }}
      className={cn(
        "relative flex touch-none select-none items-center justify-center rounded-full border outline-none transition-all duration-150",
        isGame
          ? "size-[122px] bg-black/15 backdrop-blur-[6px] dark:bg-white/[0.04]"
          : "size-[94px] bg-black/15 backdrop-blur-md dark:bg-white/[0.05] sm:size-[100px]",
        isEngaged
          ? boosting
            ? "border-warning/80 opacity-100 shadow-[inset_0_0_24px_rgba(245,158,11,0.18),0_0_22px_rgba(245,158,11,0.28)]"
            : "border-success/80 opacity-100 shadow-[inset_0_0_24px_rgba(34,197,94,0.16),0_0_22px_rgba(34,197,94,0.24)]"
          : isGame
            ? "border-foreground/25 opacity-75 shadow-[inset_0_2px_12px_rgba(0,0,0,0.2)] hover:opacity-95"
            : "border-border-strong/80 hover:border-foreground/50",
        disabled ? "opacity-40" : "cursor-grab active:cursor-grabbing"
      )}
    >
      {/* Inner recessed gimbal ring + deadzone ring */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[8px] rounded-full border border-foreground/15"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute size-8 rounded-full border border-dashed border-foreground/20"
      />

      {/* Live SVG Vector Tether + Directional Rim Glow Arc */}
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        <line x1="50" y1="14" x2="50" y2="86" stroke="currentColor" strokeOpacity="0.1" strokeWidth="0.9" />
        <line x1="14" y1="50" x2="86" y2="50" stroke="currentColor" strokeOpacity="0.1" strokeWidth="0.9" />
        {arcPath ? (
          <path
            d={arcPath}
            fill="none"
            stroke={accentStroke}
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity={0.45 + mag * 0.55}
          />
        ) : null}
        {mag > 0.1 ? (
          <line
            x1="50"
            y1="50"
            x2={50 + normX * 34}
            y2={50 + normY * 34}
            stroke={accentStroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          />
        ) : null}
        <circle cx="50" cy="50" r="2.2" fill="currentColor" opacity="0.3" />
      </svg>

      {/* 4 Cardinal Directional Chevrons that light up when steered */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-[7px] text-[7px] leading-none transition-colors",
          normY < -0.25 ? (boosting ? "text-warning" : "text-success") : "text-foreground/35"
        )}
      >
        ▲
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute bottom-[7px] text-[7px] leading-none transition-colors",
          normY > 0.25 ? (boosting ? "text-warning" : "text-success") : "text-foreground/35"
        )}
      >
        ▼
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-[8px] text-[7px] leading-none transition-colors",
          normX < -0.25 ? (boosting ? "text-warning" : "text-success") : "text-foreground/35"
        )}
      >
        ◄
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute right-[8px] text-[7px] leading-none transition-colors",
          normX > 0.25 ? (boosting ? "text-warning" : "text-success") : "text-foreground/35"
        )}
      >
        ►
      </span>

      {/* Translucent Frosted-Glass Concave Thumbstick Cap */}
      <div
        style={{
          transform: `translate3d(${displayX.toFixed(1)}px, ${displayY.toFixed(1)}px, 0)`,
        }}
        className={cn(
          "pointer-events-none relative flex items-center justify-center rounded-full border backdrop-blur-md transition-colors",
          isGame ? "size-12" : "size-10",
          !puckOffset.dragging && "transition-transform duration-150 ease-out",
          isEngaged
            ? boosting
              ? "border-warning bg-warning/80 text-black shadow-[0_0_20px_rgba(245,158,11,0.55),inset_0_1px_4px_rgba(255,255,255,0.45)]"
              : "border-success bg-success/80 text-black shadow-[0_0_20px_rgba(34,197,94,0.5),inset_0_1px_4px_rgba(255,255,255,0.45)]"
            : "border-foreground/35 bg-background/45 text-foreground shadow-[0_4px_14px_rgba(0,0,0,0.28),inset_0_1px_2px_rgba(255,255,255,0.25)] dark:border-white/35 dark:bg-white/15"
        )}
      >
        {/* Inner concave grip ring + tactile center nub */}
        <span
          aria-hidden="true"
          className={cn(
            "flex items-center justify-center rounded-full border",
            isGame ? "size-6" : "size-5",
            isEngaged ? "border-black/25 bg-black/10" : "border-foreground/25 bg-foreground/5"
          )}
        >
          <span className="size-1.5 rounded-full bg-current opacity-85" />
        </span>
      </div>
    </div>
  );
}

/** Persistent Avionics Flight Deck (Minimized Telemetry Bar + Expanded Cockpit Controls). */
export function DroneFlightDeck({
  phase,
  flightMode,
  windPreset,
  hudMinimized,
  setHudMinimized,
  telemetry,
  roundedBattery,
  lockedTarget,
  muted,
  autoEnterOnHover,
  setAutoEnterOnHover,
  activeDirs,
  currentSectorKey,
  effectiveVisited,
  selectFlightMode,
  cycleWindPreset,
  engageTarget,
  capturePhoto,
  toggleMute,
  initiateRthLand,
  flyToSector,
  onStickChange,
  onBoostHold,
}: DroneFlightDeckProps) {
  return (
    <>
      {/* SPLIT-THUMB MOBILE GAME CONTROLLER (when minimized on phones & touch tablets) */}
      {hudMinimized ? (
        <>
          {/* Left Thumb: Floating Transparent 360° Real-Game Analog Joystick */}
          <motion.div
            data-drone-ui="true"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: phase === "touchdown" ? 0.5 : 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-4 z-[95] [@media(hover:hover)_and_(pointer:fine)]:sm:hidden"
          >
            <AnalogThumbstick
              variant="game"
              activeDirs={activeDirs}
              boosting={activeDirs.boost || telemetry.boosting}
              disabled={phase !== "flying"}
              onStickChange={onStickChange}
            />
          </motion.div>

          {/* Right Thumb: Transparent Frosted-Glass Utility Pill + Ergonomic Thumb-Arc Game Controls */}
          <motion.aside
            data-drone-ui="true"
            aria-label="Mobile Recon Drone game controls"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: phase === "touchdown" ? 0.5 : 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 z-[95] flex flex-col items-end gap-3 [@media(hover:hover)_and_(pointer:fine)]:sm:hidden"
          >
            {/* Ultra-slim transparent glass utility capsule */}
            <div className="flex items-center gap-1 rounded-full border border-foreground/15 bg-background/45 px-1.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] backdrop-blur-md dark:border-white/15 dark:bg-black/35">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  selectFlightMode(
                    flightMode === "cine" ? "norm" : flightMode === "norm" ? "sport" : "cine"
                  )
                }
                title="Cycle Flight Mode"
                className={cn(
                  "h-7 rounded-full px-2 text-[8.5px] font-bold transition-colors active:scale-95",
                  flightMode === "sport"
                    ? "bg-warning/85 text-black"
                    : "bg-foreground/15 text-foreground"
                )}
              >
                {FLIGHT_MODE_SPEC[flightMode].label}
              </button>
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 px-1.5 font-semibold tabular-nums",
                  telemetry.batteryPct <= 20
                    ? "text-error"
                    : telemetry.batteryVolts < 22.4
                      ? "text-warning"
                      : "text-success"
                )}
              >
                {telemetry.batteryPct <= 20 ? (
                  <BatteryLow className="size-3" aria-hidden="true" />
                ) : (
                  <Battery className="size-3" aria-hidden="true" />
                )}
                {roundedBattery}%
              </span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={toggleMute}
                aria-label={muted ? "Unmute drone sound" : "Mute drone sound"}
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-full transition-colors active:scale-95",
                  muted
                    ? "bg-foreground/10 text-ink-faint"
                    : "bg-success/15 text-success"
                )}
              >
                {muted ? <VolumeX className="size-3.5" aria-hidden="true" /> : <Volume2 className="size-3.5" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                disabled={
                  phase === "arming" ||
                  phase === "touchdown" ||
                  (phase === "rth_transit" && telemetry.batteryPct <= 6)
                }
                onClick={() => initiateRthLand("manual")}
                aria-label={phase === "rth_transit" ? "Cancel return to home" : "Land drone"}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-error/15 px-2 text-[8.5px] font-semibold text-error transition-transform active:scale-95 disabled:opacity-45"
              >
                <Power className="size-3" aria-hidden="true" />
                <span>{phase === "rth_transit" ? "RTH" : "LAND"}</span>
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setHudMinimized(false)}
                aria-label="Expand flight controller"
                className="inline-flex size-7 items-center justify-center rounded-full bg-foreground/10 text-foreground/80 transition-transform active:scale-95 hover:text-foreground"
              >
                <Maximize2 className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Ergonomic Translucent Thumb-Arc Game Cluster (BGMI / COD Mobile Layout) */}
            <div className="relative flex items-end gap-3">
              {/* Contextual OPEN target-lock bubble */}
              {lockedTarget && phase === "flying" ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => engageTarget(lockedTarget)}
                  aria-label={`Open ${lockedTarget.label}`}
                  className="mb-1 flex size-[50px] touch-none select-none flex-col items-center justify-center rounded-full border border-success/80 bg-success/25 font-mono text-[8px] font-bold uppercase text-success shadow-[0_0_20px_rgba(34,197,94,0.35)] backdrop-blur-md transition-transform active:scale-90"
                >
                  <Navigation className="size-4" aria-hidden="true" />
                  <span>OPEN</span>
                </button>
              ) : null}

              {/* Secondary Action: Transparent Glass SNAP Shutter (lifted slightly in thumb arc) */}
              <button
                type="button"
                disabled={phase !== "flying"}
                onMouseDown={(e) => e.preventDefault()}
                onClick={capturePhoto}
                aria-label="Snap Recon Photo"
                className={cn(
                  "relative mb-3 flex size-[56px] touch-none select-none flex-col items-center justify-center gap-0.5 rounded-full border font-mono text-[8px] font-bold uppercase backdrop-blur-md transition-all active:scale-90 disabled:opacity-40",
                  telemetry.nfzReconUnlocked
                    ? "border-success/70 bg-success/15 text-success opacity-90 shadow-[0_4px_18px_rgba(34,197,94,0.22)]"
                    : "border-foreground/30 bg-background/35 text-foreground opacity-85 shadow-[0_4px_18px_rgba(0,0,0,0.22)] dark:border-white/30 dark:bg-white/[0.08]"
                )}
              >
                <Camera className="size-4.5" aria-hidden="true" />
                <span>{telemetry.nfzReconUnlocked ? "SNAP" : `${telemetry.reconCapturedCount}/${telemetry.reconRequiredCount}`}</span>
              </button>

              {/* Primary Big Thumb Trigger: Transparent Glass Holdable BOOST */}
              <button
                type="button"
                aria-label="Hold for Turbo Boost"
                onMouseDown={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  onBoostHold(true, e);
                }}
                onPointerUp={(e) => onBoostHold(false, e)}
                onPointerCancel={(e) => onBoostHold(false, e)}
                className={cn(
                  "flex size-[68px] touch-none select-none flex-col items-center justify-center gap-0.5 rounded-full border font-mono text-[8.5px] font-bold uppercase tracking-[0.06em] backdrop-blur-md transition-all active:scale-90",
                  activeDirs.boost || telemetry.boosting
                    ? "border-warning bg-warning/85 text-black opacity-100 shadow-[0_0_26px_rgba(245,158,11,0.6)]"
                    : "border-foreground/30 bg-background/35 text-foreground opacity-80 shadow-[0_4px_18px_rgba(0,0,0,0.24)] dark:border-white/30 dark:bg-white/[0.08]"
                )}
              >
                <Flame className="size-5" aria-hidden="true" />
                <span>BOOST</span>
              </button>
            </div>
          </motion.aside>
        </>
      ) : null}

      {/* DESKTOP MINIMIZED BAR OR FULL EXPANDED AVIONICS COCKPIT */}
      <motion.aside
        data-drone-ui="true"
        aria-label="Recon Drone avionics and flight controller"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: phase === "touchdown" ? 0.55 : 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        transition={{ duration: 0.22 }}
        className={cn(
          "fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] right-4 z-[95] max-h-[calc(100dvh-5rem-env(safe-area-inset-bottom))] overflow-y-auto border border-border-strong bg-card/95 shadow-[0_18px_50px_rgba(0,0,0,0.55)] backdrop-blur-md sm:bottom-5 sm:right-5",
          hudMinimized
            ? "hidden w-auto max-w-[calc(100vw-2rem)] [@media(hover:hover)_and_(pointer:fine)]:sm:block"
            : "left-4 sm:left-auto sm:w-[448px]"
        )}
      >
      {hudMinimized ? (
        <div className="flex flex-wrap items-center gap-2 bg-bg-subtle px-2.5 py-2 font-mono text-[9.5px] uppercase tracking-[0.1em] sm:px-3">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              selectFlightMode(
                flightMode === "cine" ? "norm" : flightMode === "norm" ? "sport" : "cine"
              )
            }
            title="Cycle Flight Mode (1/2/3)"
            className={cn(
              "px-1.5 py-0.5 text-[8.5px] font-bold transition-colors",
              flightMode === "sport" ? "bg-warning text-black" : "bg-foreground text-background"
            )}
          >
            {FLIGHT_MODE_SPEC[flightMode].label}
          </button>

          <span
            className={cn(
              "inline-flex items-center gap-0.5 font-semibold tabular-nums",
              telemetry.batteryPct <= 20
                ? "text-error"
                : telemetry.batteryVolts < 22.4
                  ? "text-warning"
                  : "text-success"
            )}
            title={`Battery ${roundedBattery}% (${telemetry.batteryVolts.toFixed(1)}V)`}
          >
            {telemetry.batteryPct <= 20 ? (
              <BatteryLow className="size-3" aria-hidden="true" />
            ) : (
              <Battery className="size-3" aria-hidden="true" />
            )}
            {roundedBattery}%
          </span>

          <span className="text-ink-faint" aria-hidden="true">
            ·
          </span>

          {telemetry.nfzAlert &&
          (telemetry.nfzZoneCaptured || telemetry.nfzStage === "intrusion") ? (
            <span
              className={cn(
                "font-semibold tabular-nums",
                telemetry.nfzStage === "buffer" && phase === "flying" ? "text-warning" : "text-error"
              )}
            >
              {telemetry.nfzStage === "intrusion" && telemetry.nfzRetreatSec > 0
                ? telemetry.nfzZoneCaptured
                  ? `RF ${telemetry.nfzRetreatSec.toFixed(1)}S`
                  : "BLOCKED"
                : telemetry.nfzStage === "buffer" && phase === "flying"
                  ? "BUF"
                  : telemetry.nfzZoneCaptured
                    ? "NFZ"
                    : "BLOCKED"}
            </span>
          ) : phase === "summoning" && telemetry.summonEtaSec > 0 ? (
            <span className="tabular-nums text-success">
              ETA {telemetry.summonEtaSec.toFixed(1)}S
            </span>
          ) : phase === "rth_transit" || phase === "touchdown" ? (
            <span className="text-warning">{phase === "touchdown" ? "LANDING" : "RTH"}</span>
          ) : phase === "flying" ? (
            <div className="flex items-center gap-1">
              {lockedTarget ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => engageTarget(lockedTarget)}
                  title={`Open ${lockedTarget.label} (E)`}
                  className="inline-flex h-6 items-center gap-1 border border-success bg-success px-1.5 text-[8.5px] font-bold text-black transition-opacity hover:opacity-90"
                >
                  <Navigation className="size-2.5" aria-hidden="true" />
                  <span>OPEN</span>
                </button>
              ) : null}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={capturePhoto}
                title="Snap Recon Photo (Enter)"
                className={cn(
                  "inline-flex h-6 items-center gap-1 border px-1.5 text-[8.5px] font-bold transition-colors",
                  telemetry.nfzReconUnlocked
                    ? "border-success/50 bg-success-tint text-success"
                    : "border-foreground/50 bg-card text-foreground hover:bg-foreground hover:text-background"
                )}
              >
                <Camera className="size-2.5" aria-hidden="true" />
                <span>
                  {telemetry.nfzReconUnlocked
                    ? "SNAP"
                    : `M1 ${telemetry.reconCapturedCount}/${telemetry.reconRequiredCount}`}
                </span>
              </button>
            </div>
          ) : (
            <span className="tabular-nums text-ink-muted">
              {telemetry.speedMs.toFixed(1)} M/S
            </span>
          )}

          <div className="ml-0.5 flex items-center gap-1">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={toggleMute}
              title={muted ? "Unmute rotor & wind audio (M)" : "Mute rotor & wind audio (M)"}
              aria-label={muted ? "Unmute drone sound" : "Mute drone sound"}
              className={cn(
                "inline-flex h-6 w-6 items-center justify-center border transition-colors",
                muted
                  ? "border-border bg-card text-ink-faint hover:text-foreground"
                  : "border-success/40 bg-success-tint text-success"
              )}
            >
              {muted ? (
                <VolumeX className="size-3" aria-hidden="true" />
              ) : (
                <Volume2 className="size-3" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              disabled={
                phase === "arming" ||
                phase === "touchdown" ||
                (phase === "rth_transit" && telemetry.batteryPct <= 6)
              }
              onClick={() => initiateRthLand("manual")}
              title={
                phase === "rth_transit"
                  ? "Cancel RTH & resume manual flight (Esc)"
                  : "Return to Wireless Charging Dock & Land (Esc)"
              }
              aria-label={
                phase === "rth_transit"
                  ? "Cancel return to home"
                  : "Return to charging dock and land"
              }
              className="inline-flex h-6 items-center gap-1 border border-error/40 bg-error/10 px-1.5 text-[8.5px] font-semibold text-error transition-colors hover:bg-error hover:text-white disabled:opacity-50"
            >
              <Power className="size-2.5" aria-hidden="true" />
              <span>
                {phase === "arming"
                  ? "ARMING"
                  : phase === "touchdown"
                    ? "LANDING"
                    : phase === "rth_transit"
                      ? "RTH"
                      : "LAND"}
              </span>
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setHudMinimized(false)}
              title="Expand Flight Deck"
              aria-label="Expand flight controller"
              className="inline-flex h-6 w-6 items-center justify-center border border-border bg-card text-ink-muted transition-colors hover:border-foreground hover:text-foreground"
            >
              <Maximize2 className="size-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Header Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-2.5 py-2 font-mono text-[9.5px] uppercase tracking-[0.06em] sm:px-3.5 sm:tracking-[0.11em]">
            <div className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground">
              <Radar className="size-3.5 shrink-0 text-success" aria-hidden="true" />
              <span className="truncate tabular-nums text-success">
                {telemetry.rpm.toLocaleString()} RPM
              </span>
              <span className="text-ink-faint">·</span>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-0.5 tabular-nums",
                  telemetry.batteryPct <= 20
                    ? "text-error"
                    : telemetry.batteryVolts < 22.4
                      ? "text-warning"
                      : "text-ink-muted"
                )}
                title="6S LiPo Battery Charge & Live Load Voltage"
              >
                {telemetry.batteryPct <= 20 ? (
                  <BatteryLow className="size-3 shrink-0" aria-hidden="true" />
                ) : (
                  <Battery className="size-3 shrink-0" aria-hidden="true" />
                )}
                {roundedBattery}%<span className="hidden sm:inline"> ({telemetry.batteryVolts.toFixed(1)}V)</span>
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setAutoEnterOnHover((v) => !v)}
                title="Automatically open links after hovering 1.2s"
                className={cn(
                  "inline-flex h-7 items-center gap-1 border px-1.5 text-[8.5px] font-semibold transition-colors sm:h-6",
                  autoEnterOnHover
                    ? "border-warning/50 bg-warning-tint text-warning"
                    : "border-border bg-card text-ink-faint hover:text-foreground"
                )}
              >
                <Zap className="size-2.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">AUTO</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={toggleMute}
                title={muted ? "Unmute rotor & wind audio (M)" : "Mute rotor & wind audio (M)"}
                aria-label={muted ? "Unmute drone sound" : "Mute drone sound"}
                className={cn(
                  "inline-flex h-7 items-center gap-1 border px-1.5 text-[8.5px] font-semibold transition-colors sm:h-6",
                  muted
                    ? "border-border bg-card text-ink-faint hover:text-foreground"
                    : "border-success/40 bg-success-tint text-success"
                )}
              >
                {muted ? (
                  <VolumeX className="size-3 shrink-0" aria-hidden="true" />
                ) : (
                  <Volume2 className="size-3 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{muted ? "OFF" : "SFX"}</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                disabled={
                  phase === "arming" ||
                  phase === "touchdown" ||
                  (phase === "rth_transit" && telemetry.batteryPct <= 6)
                }
                onClick={() => initiateRthLand("manual")}
                title={
                  phase === "rth_transit"
                    ? "Cancel RTH & resume manual flight (Esc)"
                    : "Return to Wireless Charging Dock & Land (Esc)"
                }
                aria-label={
                  phase === "rth_transit"
                    ? "Cancel return to home"
                    : "Return to charging dock and land"
                }
                className="inline-flex h-7 items-center gap-1 border border-error/40 bg-error/10 px-1.5 text-[8.5px] font-semibold text-error transition-colors hover:bg-error hover:text-white disabled:opacity-50 sm:h-6"
              >
                <Power className="size-2.5 shrink-0" aria-hidden="true" />
                <span>
                  {phase === "arming"
                    ? "ARMING"
                    : phase === "touchdown"
                      ? "LANDING"
                      : phase === "rth_transit"
                        ? "RTH"
                        : "LAND"}
                </span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setHudMinimized(true)}
                title="Minimize Flight Deck"
                aria-label="Minimize flight controller"
                className="inline-flex h-7 w-7 items-center justify-center border border-border bg-card text-ink-muted transition-colors hover:border-foreground hover:text-foreground sm:h-6 sm:w-6"
              >
                <Minus className="size-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Avionics Strip: Flight Modes + Wind Vector + 4-Motor Differential Mixer */}
          <div className="grid grid-cols-1 gap-2 border-b border-border bg-background/90 px-3.5 py-2 sm:grid-cols-[auto_1fr_auto] sm:items-center">
            <div className="inline-flex border border-border bg-card p-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em]">
              {(["cine", "norm", "sport"] as FlightMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectFlightMode(m)}
                  className={cn(
                    "px-2 py-0.5 transition-colors",
                    flightMode === m
                      ? m === "sport"
                        ? "bg-warning text-black"
                        : "bg-foreground text-background"
                      : "text-ink-muted hover:text-foreground"
                  )}
                >
                  {FLIGHT_MODE_SPEC[m].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={cycleWindPreset}
              title="Click or press G to change Wind Environment (Calm / Breeze / Gale)"
              className={cn(
                "flex items-center justify-center gap-1.5 border px-2 py-1 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] transition-colors",
                telemetry.gusting || windPreset === "gale"
                  ? "border-warning/50 bg-warning-tint text-warning"
                  : "border-border bg-card text-ink-muted hover:border-foreground hover:text-foreground"
              )}
            >
              <Wind className="size-3 shrink-0" aria-hidden="true" />
              <span>{WIND_PRESET_SPEC[windPreset].label}</span>
              <span className="tabular-nums">{telemetry.windKnots.toFixed(1)} KT</span>
              <span
                aria-hidden="true"
                className="inline-block text-[10px] leading-none"
                style={{ transform: `rotate(${telemetry.windAngleDeg}deg)` }}
              >
                →
              </span>
            </button>

            <div
              className="hidden items-end gap-1 border border-border bg-card px-2 py-1 sm:flex"
              title="Live 4-Motor Differential RPM Mixer (M1-M4)"
            >
              {telemetry.motorPct.map((pct, idx) => (
                <div key={idx} className="flex flex-col items-center gap-0.5">
                  <div className="flex h-4 w-1.5 items-end bg-bg-subtle">
                    <div
                      className={cn(
                        "w-full transition-all duration-75",
                        pct > 82 ? "bg-warning" : "bg-success"
                      )}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
              <span className="ml-0.5 font-mono text-[7.5px] uppercase text-ink-faint">M1-4</span>
            </div>
          </div>

          {/* Sector Autopilot Quick-Fly Strip + Exploration Progress */}
          <div className="border-b border-border bg-background/70 px-3.5 py-2">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.14em] text-ink-faint">
              <span className="inline-flex items-center gap-1">
                <Compass className="size-3 text-foreground" aria-hidden="true" />
                Fly To Sector (Autopilot)
              </span>
              <span
                className={cn(
                  "font-semibold tabular-nums",
                  effectiveVisited.length >= SITE_SECTORS.length ? "text-success" : "text-foreground"
                )}
              >
                {effectiveVisited.length}/{SITE_SECTORS.length} EXPLORED
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1 sm:grid-cols-7">
              {SITE_SECTORS.map((sector) => {
                const isCurrent = currentSectorKey === sector.path;
                const isVisited = effectiveVisited.includes(sector.path);
                const isDroneEnRouteHere =
                  phase === "summoning" && telemetry.summonSectorPath === sector.path;
                return (
                  <button
                    key={sector.path}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => flyToSector(sector)}
                    className={cn(
                      "flex min-w-0 items-center justify-center border px-1 py-1 font-mono text-[8px] font-semibold uppercase tracking-[0.04em] transition-colors",
                      isDroneEnRouteHere
                        ? "animate-pulse border-success bg-success/20 text-success"
                        : isCurrent
                          ? "border-foreground bg-foreground text-background"
                          : isVisited
                            ? "border-success/40 bg-success-tint/50 text-foreground hover:border-foreground"
                            : "border-border bg-card text-ink-muted hover:border-foreground hover:text-foreground"
                    )}
                  >
                    <span className="truncate">{sector.short}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Milestone 01 Tracker: Blind Restricted-Zone Identification by Photo Capture */}
          <div className="border-b border-border bg-bg-subtle/60 px-3.5 py-2">
            {telemetry.nfzReconUnlocked ? (
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[8.5px] uppercase tracking-[0.12em]">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-success">
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-success" />
                  <span className="truncate">
                    M1 COMPLETE · {telemetry.reconCapturedCount}/{telemetry.reconRequiredCount} ZONES
                  </span>
                </span>
                <span className="shrink-0 tabular-nums text-ink-muted">NFZ RADAR 220PX</span>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[8.5px] uppercase tracking-[0.12em]">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-foreground">
                    <Camera className="size-3 shrink-0 text-warning" aria-hidden="true" />
                    <span className="truncate">M1 // RESTRICTED ZONES</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {Array.from({ length: telemetry.reconRequiredCount }).map((_, idx) => (
                        <span
                          key={idx}
                          className={cn(
                            "h-2 w-3 border transition-colors",
                            idx < telemetry.reconCapturedCount
                              ? "border-success bg-success"
                              : "border-border-strong bg-card"
                          )}
                        />
                      ))}
                    </div>
                    <span className="tabular-nums font-semibold text-foreground">
                      {telemetry.reconCapturedCount}/{telemetry.reconRequiredCount}
                    </span>
                  </div>
                </div>
                <p className="mt-1 truncate font-mono text-[9px] text-ink-muted">
                  Explore cards, spot restricted zones &amp; press Enter to snap {telemetry.reconRequiredCount} photos
                </p>
              </>
            )}
          </div>

          {/* Interactive Controls Deck: 360° Analog Thumbstick + Holdable Boost Paddle */}
          <div className="grid grid-cols-[auto_1fr] items-center gap-2.5 p-2.5 sm:gap-3.5 sm:p-3.5">
            <div className="flex items-center gap-2">
              <AnalogThumbstick
                variant="dock"
                activeDirs={activeDirs}
                boosting={activeDirs.boost || telemetry.boosting}
                disabled={phase !== "flying"}
                onStickChange={onStickChange}
              />

              <button
                type="button"
                aria-label="Turbo Boost (Shift)"
                title="Hold for Turbo Boost (Shift)"
                onMouseDown={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  onBoostHold(true, e);
                }}
                onPointerUp={(e) => onBoostHold(false, e)}
                onPointerCancel={(e) => onBoostHold(false, e)}
                className={cn(
                  "flex h-[84px] w-9 touch-none select-none flex-col items-center justify-center gap-1 rounded-full border-2 font-mono text-[7.5px] font-bold uppercase tracking-[0.08em] transition-all active:scale-95 sm:h-[92px] sm:w-10",
                  activeDirs.boost || telemetry.boosting
                    ? "border-warning bg-warning text-black shadow-[0_0_20px_rgba(245,158,11,0.55)]"
                    : "border-warning/65 bg-warning-tint text-warning hover:border-warning"
                )}
              >
                <Flame className="size-4" aria-hidden="true" />
                <span>BST</span>
              </button>
            </div>

            <div className="flex min-w-0 flex-col gap-2">
              <div className="border border-border bg-background px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[8.5px] uppercase tracking-[0.12em]">
                  <span className="inline-flex items-center gap-1 text-ink-faint">
                    <Crosshair className="size-2.5 shrink-0 text-success" aria-hidden="true" />
                    <span className="hidden sm:inline">{lockedTarget ? "Target Locked" : "Airspeed / Thr"}</span>
                    <span className="sm:hidden">{lockedTarget ? "Locked" : "THR"}</span>
                  </span>
                  <span className="tabular-nums text-foreground">
                    {telemetry.speedMs.toFixed(1)} m/s<span className="hidden sm:inline"> · THR {telemetry.throttlePct}%</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1 w-full bg-bg-subtle">
                  <div
                    className={cn(
                      "h-full transition-all duration-75",
                      telemetry.boosting ? "bg-warning" : "bg-success"
                    )}
                    style={{ width: `${Math.max(4, telemetry.throttlePct)}%` }}
                  />
                </div>
                <p
                  className={cn(
                    "mt-1.5 truncate font-mono text-[10px] font-semibold",
                    telemetry.nfzAlert &&
                      (telemetry.nfzZoneCaptured || telemetry.nfzStage === "intrusion")
                      ? telemetry.nfzStage === "buffer" && phase === "flying"
                        ? "text-warning"
                        : "text-error"
                      : "text-foreground"
                  )}
                >
                  {telemetry.nfzAlert &&
                  (telemetry.nfzZoneCaptured || telemetry.nfzStage === "intrusion")
                    ? telemetry.nfzStage === "intrusion"
                      ? telemetry.nfzZoneCaptured
                        ? telemetry.nfzRetreatSec > 0
                          ? `COUNTER-UAS: Back off · Retreat in ${telemetry.nfzRetreatSec.toFixed(1)}s`
                          : "COUNTER-UAS: RF interlock active — auto-retreat"
                        : "TURBULENCE: Airspace obstructed"
                      : telemetry.nfzStage === "buffer" && phase === "flying"
                        ? "NAVAL BUFFER: Mazagon Dock · Speed capped"
                        : phase === "flying"
                          ? "NFZ INTERLOCK: Mazagon Dock · Passage denied"
                          : "NO-FLY ZONE: MAZAGON DOCK · Following safe path"
                    : phase === "summoning"
                      ? telemetry.summonEtaSec > 0
                        ? `${telemetry.summonReason === "follow_me" ? "Following" : "Inbound"} via ${telemetry.summonSectorLabel ?? "Home"} · ${telemetry.summonDistanceM}m · ETA ${telemetry.summonEtaSec.toFixed(1)}s`
                        : "Arriving on station · braking flare..."
                      : phase === "rth_transit"
                        ? telemetry.rthTargetLabel === "Charging Pad"
                          ? "Approaching Home Charging Pad..."
                          : `RTH crossing toward ${telemetry.rthTargetLabel}...`
                        : phase === "touchdown"
                          ? telemetry.touchdownStage === "descend"
                            ? "Landing directly on charging coils..."
                            : "Touchdown · disarming rotors..."
                          : lockedTarget
                            ? lockedTarget.label
                            : telemetry.padInRange
                              ? "Over Charging Pad · descend onto coils to land"
                              : !telemetry.nfzReconUnlocked
                                ? "Hover over suspect area & press Enter to snap photo"
                                : "Drag Stick or hold WASD to fly smoothly"}
                </p>
              </div>

              {lockedTarget && phase === "flying" ? (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => engageTarget(lockedTarget)}
                    className="inline-flex h-auto min-h-8 items-center justify-center gap-1 border border-success bg-success px-2 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-black transition-opacity hover:opacity-90 sm:tracking-[0.1em]"
                  >
                    <Navigation className="size-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">Open<span className="hidden sm:inline"> (E)</span></span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={capturePhoto}
                    className="inline-flex h-auto min-h-8 items-center justify-center gap-1 border border-border-strong bg-card px-2 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-foreground transition-colors hover:border-foreground hover:bg-foreground hover:text-background sm:tracking-[0.1em]"
                  >
                    <Camera className="size-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">Snap<span className="hidden sm:inline"> (Enter)</span></span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={phase !== "flying"}
                  onClick={capturePhoto}
                  className={cn(
                    "inline-flex h-auto min-h-8 w-full items-center justify-center gap-1.5 border px-2 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors sm:tracking-[0.12em]",
                    phase !== "flying"
                      ? "cursor-not-allowed border-border bg-bg-subtle text-ink-faint"
                      : "border-border-strong bg-card text-foreground hover:border-foreground hover:bg-foreground hover:text-background"
                  )}
                >
                  <Camera className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {phase === "flying" ? (
                      <>Snap Photo<span className="hidden sm:inline"> (Enter)</span></>
                    ) : (
                      "Standby"
                    )}
                  </span>
                </button>
              )}

              <p className="hidden font-mono text-[8px] uppercase tracking-[0.09em] text-ink-faint sm:block">
                <span className="text-foreground">Enter</span> Photo ·{" "}
                <span className="text-foreground">E</span> Open ·{" "}
                <span className="text-foreground">1/2/3</span> Mode ·{" "}
                <span className="text-foreground">Esc</span> Land
              </p>
            </div>
          </div>
        </>
      )}
      </motion.aside>
    </>
  );
}
