import type React from "react";
import type { DroneAudioEngine, SpatialCoords3D } from "./drone-audio";
import {
  computeBatteryPowerFactor,
  computeBatteryRpmFactor,
  computeBatteryVolts,
  computeEffectiveBoostMult,
  computeScannerBeamPolygon,
  computeShadowMetrics,
  computeViewportDroneScale,
  evaluateManualPadLanding,
  FLIGHT_MODE_SPEC,
  MILESTONE_NFZ_REQUIRED_COUNT,
  normalizeSectorKey,
  ROTOR_GEOMETRY,
  SITE_SECTORS,
  WIND_PRESET_SPEC,
  type ActiveDirState,
  type AvionicsTelemetry,
  type DownwashParticle,
  type DronePhase,
  type FlightMode,
  type LockedTarget,
  type StickVector,
  type WindPreset,
  type WindStreak,
} from "./drone-constants";
import {
  enforceNoFlyZonePerimeter,
  findSafePointOutsideNfz,
  getVisibleNoFlyZones,
  planSafeAutonomousStep,
  type NfzStage,
  type NoFlyZoneRect,
  type PlayableAirspaceBounds,
} from "./drone-nfz";
import { findInteractiveUnderGimbal } from "./drone-scanner";
import { renderWindAndDownwashCanvas } from "./drone-wind";

export type DronePhysicsState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  throttle: number;
  collectiveThrottle: number;
  rollEffort: number;
  vertEffort: number;
  tilt: number;
  pitch: number;
  yaw: number;
  altitude: number;
  spoolFactor: number;
  batteryPct: number;
  rotorPhases: number[];
  heading: number;
  armingStartedAt: number;
  armingStartY: number;
  armingStage: "spool" | "liftoff";
  phaseElapsedMs: number;
  rthPageElapsedMs: number;
  summonStartedAt: number;
  summonFrom: "left" | "right" | "top";
  summonReason: "pad_summon" | "follow_me";
  summonOriginLabel: string;
  summonStartSector: number;
  summonDestSector: number;
  droneWorldSector: number;
  summonSectorsAway: number;
  summonTransitMs: number;
  summonEnteredViewport: boolean;
  summonVirtualSectorIdx: number;
  summonEtaSec: number;
  summonDistanceM: number;
  summonTargetX: number;
  summonTargetY: number;
  prevSpatialDist: number;
  rthStartedAt: number;
  rthNavPendingTo: string | null;
  rthNavTriggeredAt: number;
  rthHomeArrivedAt: number;
  rthScrolledHome: boolean;
  rthNextLabel: string;
  touchdownStartedAt: number;
  touchdownDisarmed: boolean;
  touchdownStartX: number;
  touchdownStartY: number;
  touchdownStartVx: number;
  touchdownStartVy: number;
  touchdownStartAlt: number;
  touchdownGlideMs: number;
  touchdownStage: "descend" | "disarm";
  hoverLocked: boolean;
  hoverLockX: number;
  hoverLockY: number;
  windIx: number;
  windIy: number;
  geofence: boolean;
  nfzAlert: string | null;
  nfzStage: NfzStage;
  nfzPushMs: number;
  nfzRetreatSec: number;
  nfzContactPoint: { x: number; y: number } | null;
  nfzBraceX: number;
  nfzRetreatUntil: number;
  nfzRetreatVx: number;
  nfzRetreatVy: number;
  edgePortal: { side: "left" | "right"; label: string } | null;
  borderCooldownUntil: number;
  padDwellMs: number;
  padInRange: boolean;
  nfzZoneId: string | null;
  nfzZoneCaptured: boolean;
  nfzReconUnlocked: boolean;
  reconCapturedIds: string[];
  trail: { x: number; y: number }[];
};

export type FlightLoopTimers = {
  lastTs: number;
  lastScanTs: number;
  lastHudTs: number;
  lastLowBattBeepTs: number;
  lastProxBeepTs: number;
  lastNfzBeepTs: number;
  lastRadarPingTs: number;
  lastRfBeepTs: number;
};

export type DroneFlightFrameContext = {
  now: number;
  timers: FlightLoopTimers;
  p: DronePhysicsState;
  phaseRef: React.MutableRefObject<DronePhase>;
  pathname: string;
  flightMode: FlightMode;
  windPreset: WindPreset;
  keyControls: ActiveDirState;
  padControls: ActiveDirState;
  stick: StickVector;
  muted: boolean;
  reducedMotion: boolean;
  autoEnter: boolean;
  nfzCacheRef: React.MutableRefObject<{
    zones: NoFlyZoneRect[];
    updatedAt: number;
    path: string;
  }>;
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  autopilotRef: React.MutableRefObject<{
    targetX: number;
    targetY: number;
    href: string;
    label: string;
    startedAt: number;
    elapsedMs: number;
  } | null>;
  lockedTargetRef: React.MutableRefObject<LockedTarget | null>;
  hoverChargeRef: React.MutableRefObject<{
    targetEl: HTMLElement | null;
    engagedEl: HTMLElement | null;
    ms: number;
  }>;
  windStreaksRef: React.MutableRefObject<WindStreak[]>;
  downwashRef: React.MutableRefObject<DownwashParticle[]>;
  audioEngine: DroneAudioEngine | null;
  dom: {
    droneWrap: HTMLDivElement | null;
    gimbal: SVGGElement | null;
    lens: SVGCircleElement | null;
    scanPoly: SVGPolygonElement | null;
    shadow: HTMLDivElement | null;
    downwashRing: SVGEllipseElement | null;
    blades: (SVGLineElement | null)[];
    discs: (SVGGElement | null)[];
    tipArcs: (SVGGElement | null)[];
    windCanvas: HTMLCanvasElement | null;
  };
  getDockPadCenter: (forceMeasure?: boolean) => { x: number; y: number; found: boolean };
  setPhase: (phase: DronePhase) => void;
  setLockedTarget: (t: LockedTarget | null) => void;
  setHoverChargePct: (pct: number) => void;
  setAutoFlyLabel: (label: string | null) => void;
  setWarpFlash: (v: boolean) => void;
  setTelemetry: React.Dispatch<React.SetStateAction<AvionicsTelemetry>>;
  initiateRth: (reason?: "manual" | "low_battery") => void;
  engageTarget: (t: LockedTarget | null) => void;
  recordDroneNav: (to: string) => void;
  pushRoute: (to: string) => void;
};

function beginTouchdownTransition(
  p: DronePhysicsState,
  ctx: DroneFlightFrameContext,
  now: number,
  distToPad: number
): void {
  const entrySpd = Math.hypot(p.vx, p.vy);
  const maxEntrySpd = 460;
  const spdScale = entrySpd > maxEntrySpd ? maxEntrySpd / entrySpd : 1;
  p.touchdownStartedAt = now;
  p.phaseElapsedMs = 0;
  p.touchdownDisarmed = false;
  p.touchdownStartX = p.x;
  p.touchdownStartY = p.y;
  p.touchdownStartVx = p.vx * spdScale;
  p.touchdownStartVy = p.vy * spdScale;
  p.touchdownStartAlt = Math.max(2.5, p.altitude);
  p.touchdownGlideMs = Math.max(460, Math.min(860, Math.round(340 + distToPad * 2.5)));
  p.touchdownStage = "descend";
  p.padDwellMs = 0;
  p.padInRange = false;
  ctx.hoverChargeRef.current = { targetEl: null, engagedEl: null, ms: 0 };
  ctx.lockedTargetRef.current = null;
  ctx.setLockedTarget(null);
  ctx.setHoverChargePct(0);
  ctx.phaseRef.current = "touchdown";
  ctx.setPhase("touchdown");
}

/**
 * Executes a single 60fps simulation tick: wind forces, guidance/RTH/touchdown,
 * NFZ perimeter defense, attitude, 3D DOM transforms, rotor blades, wind canvas, audio, & HUD telemetry.
 */
export function stepDroneFlightFrame(ctx: DroneFlightFrameContext): void {
  const { now, timers, p } = ctx;
  const dt = Math.min(0.05, Math.max(0.001, (now - timers.lastTs) / 1000));
  timers.lastTs = now;
  const sec = now * 0.001;

  const curPhase = ctx.phaseRef.current;
  const isArming = curPhase === "arming";
  const isSummoning = curPhase === "summoning";
  const isRth = curPhase === "rth_transit";
  const isTouchdown = curPhase === "touchdown";

  const k = ctx.keyControls;
  const pad = ctx.padControls;
  const c: ActiveDirState =
    isArming || isSummoning || isRth || isTouchdown
      ? { up: false, down: false, left: false, right: false, boost: false }
      : {
          up: k.up || pad.up,
          down: k.down || pad.down,
          left: k.left || pad.left,
          right: k.right || pad.right,
          boost: k.boost || pad.boost,
        };

  const modeSpec = FLIGHT_MODE_SPEC[ctx.flightMode];
  const windSpec = WIND_PRESET_SPEC[ctx.windPreset];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const screenScale = computeViewportDroneScale(vw, vh);
  const dockCenter = ctx.getDockPadCenter(isArming || isTouchdown);

  if (
    now - ctx.nfzCacheRef.current.updatedAt > 85 ||
    ctx.nfzCacheRef.current.path !== ctx.pathname
  ) {
    ctx.nfzCacheRef.current = {
      zones: getVisibleNoFlyZones(vw, vh),
      updatedAt: now,
      path: ctx.pathname,
    };
  }
  const nfzZones = ctx.nfzCacheRef.current.zones;

  p.phaseElapsedMs += dt * 1000;

  const armElapsed = isArming ? p.phaseElapsedMs : 0;
  const targetSpool = isTouchdown
    ? p.touchdownDisarmed
      ? 0
      : p.touchdownStage === "descend"
        ? 0.9
        : 0.96
    : isArming
      ? armElapsed < 250
        ? 0.02
        : armElapsed < 460
          ? 0.9
          : 1.0
      : 1.0;
  p.spoolFactor +=
    (targetSpool - p.spoolFactor) *
    Math.min(1, dt * (isTouchdown && p.touchdownDisarmed ? 5.2 : isArming ? 6.4 : 3.4));

  /* -------------------------------------------------------------------
   * 1. ATMOSPHERIC WIND & FLOWING COMPASS GUST FRONTS
   * ------------------------------------------------------------------- */
  const windAngleRad =
    0.22 + Math.sin(sec * 0.085) * 1.15 + Math.cos(sec * 0.037) * 0.65;
  const gustWave = Math.max(
    0,
    Math.sin(sec * 0.55) * 0.55 + Math.sin(sec * 1.43 + 1.2) * 0.45
  );
  const isGusting = gustWave > 0.62;
  const windKnots = windSpec.baseKnots + gustWave * windSpec.gustKnots;
  const windIntensity = Math.min(1.15, windKnots / 24);

  const windAccelMag =
    (isArming || isTouchdown ? 0 : windSpec.forcePx) * (0.65 + gustWave * 0.85);
  const windAx = Math.cos(windAngleRad) * windAccelMag;
  const windAy = Math.sin(windAngleRad) * windAccelMag * 0.65;

  /* -------------------------------------------------------------------
   * 2. FLIGHT GUIDANCE: ARMING vs MANUAL vs AUTOPILOT vs RTH vs TOUCHDOWN
   * ------------------------------------------------------------------- */
  let inputX = 0;
  let inputY = 0;
  let isBoosting = c.boost;
  let geofenceHit = false;
  let activeNfzLabel: string | null = null;
  let activeEdgePortal: { side: "left" | "right"; label: string } | null = null;
  let isRthCrossPage = false;
  let isRthHoldingOffscreen = false;
  let isSummonEnRoute = false;
  let summonProgress = 0;
  let summonRemainingSectors = 0;
  let rthHomeDist = 9999;

  if (isArming) {
    p.hoverLocked = false;
    p.vx = 0;
    if (armElapsed < 460) {
      p.armingStage = "spool";
      if (dockCenter.found) {
        p.x = dockCenter.x;
        p.y = dockCenter.y;
        p.armingStartY = dockCenter.y;
      }
      p.vy = 0;
      p.altitude = 0;
      p.throttle = armElapsed < 250 ? 0 : ((armElapsed - 250) / 210) * 0.45;
    } else if (armElapsed < 1020) {
      p.armingStage = "liftoff";
      const u = Math.min(1, (armElapsed - 460) / 560);
      const ease = 1 - Math.pow(1 - u, 2.25);
      const baseY = dockCenter.found ? dockCenter.y : p.armingStartY;
      const liftoffTargetY = Math.max(76, baseY - 62);
      const prevY = p.y;
      p.x = dockCenter.found ? dockCenter.x : p.x;
      p.y = baseY + (liftoffTargetY - baseY) * ease;
      p.vy = (p.y - prevY) / Math.max(0.004, dt);
      p.altitude = ease * 8.5;
      p.throttle = 0.62 * (1 - u * 0.55);
    } else {
      p.armingStage = "liftoff";
      p.vy = 0;
      p.vx = 0;
      p.altitude = 8.5;
      p.hoverLocked = true;
      p.hoverLockX = p.x;
      p.hoverLockY = p.y;
      p.phaseElapsedMs = 0;
      ctx.phaseRef.current = "flying";
      ctx.setPhase("flying");
    }
  } else if (isSummoning) {
    const elapsed = p.phaseElapsedMs;
    const armWindow =
      p.summonReason === "follow_me" ? 0 : p.summonFrom === "top" ? 240 : 360;

    if (!p.summonEnteredViewport && elapsed < p.summonTransitMs) {
      isSummonEnRoute = true;
      summonProgress =
        elapsed <= armWindow
          ? 0
          : Math.min(1, (elapsed - armWindow) / Math.max(1, p.summonTransitMs - armWindow));
      summonRemainingSectors = p.summonSectorsAway * (1 - summonProgress);
      p.summonEtaSec = Math.max(0, (p.summonTransitMs - elapsed) / 1000);
      p.summonDistanceM = Math.max(8, Math.round(summonRemainingSectors * 65));
      p.droneWorldSector =
        p.summonFrom === "top"
          ? 0
          : p.summonStartSector + (p.summonDestSector - p.summonStartSector) * summonProgress;
      p.summonVirtualSectorIdx =
        p.summonFrom === "top"
          ? 0
          : Math.max(0, Math.min(SITE_SECTORS.length - 1, Math.round(p.droneWorldSector)));

      p.x =
        p.summonFrom === "top"
          ? vw * 0.56
          : p.summonFrom === "right"
            ? vw + 180
            : -180;
      p.y = p.summonFrom === "top" ? -150 : Math.max(115, vh * 0.3);
      p.vx =
        p.summonFrom === "top"
          ? 0
          : elapsed <= armWindow
            ? 0
            : p.summonFrom === "right"
              ? -960
              : 960;
      p.vy = p.summonFrom === "top" ? (elapsed <= armWindow ? 0 : 620) : 0;
      p.throttle = elapsed <= armWindow ? 0.28 : 0.96;
      p.spoolFactor =
        armWindow === 0 || elapsed > armWindow
          ? 1.0
          : 0.35 + (elapsed / armWindow) * 0.65;
      isBoosting = elapsed > armWindow;
      p.trail = [];
    } else {
      if (!p.summonEnteredViewport) {
        p.summonEnteredViewport = true;
        p.summonEtaSec = 0;
        p.summonDistanceM = 0;
        p.droneWorldSector = p.summonDestSector;
        const safeArrival = findSafePointOutsideNfz(
          p.summonTargetX,
          p.summonTargetY,
          nfzZones,
          vw,
          vh
        );
        p.summonTargetX = safeArrival.x;
        p.summonTargetY = safeArrival.y;
        if (p.summonFrom === "top") {
          p.x = vw * 0.56;
          p.y = -72;
          p.vx = 18;
          p.vy = 620;
          p.tilt = 0;
          p.pitch = -12;
        } else if (p.summonFrom === "right") {
          p.x = vw + 76;
          p.y = safeArrival.y;
          p.vx = -860;
          p.vy = 20;
          p.tilt = -24;
          p.pitch = 0;
        } else {
          p.x = -76;
          p.y = safeArrival.y;
          p.vx = 860;
          p.vy = 20;
          p.tilt = 24;
          p.pitch = 0;
        }
        p.trail = [];
      }

      const dx = p.summonTargetX - p.x;
      const dy = p.summonTargetY - p.y;
      const dist = Math.hypot(dx, dy);
      const timedOut = elapsed > p.summonTransitMs + 2200;

      if (dist < 105 || timedOut) {
        p.phaseElapsedMs = 0;
        ctx.phaseRef.current = "flying";
        ctx.setPhase("flying");
        p.hoverLocked = false;
        ctx.audioEngine?.playLockOnPing();
      } else {
        const plan = planSafeAutonomousStep(
          p.x,
          p.y,
          p.summonTargetX,
          p.summonTargetY,
          nfzZones,
          vw,
          vh
        );
        const sdx = plan.targetX - p.x;
        const sdy = plan.targetY - p.y;
        const sdist = Math.max(1, Math.hypot(sdx, sdy));
        inputX = sdx / sdist;
        inputY = sdy / sdist;
        isBoosting = dist > 260 && !plan.detouring;
        if (plan.detouring) {
          activeNfzLabel = plan.zoneLabel;
        }
      }
    }
  } else if (isTouchdown) {
    const elapsed = p.phaseElapsedMs;
    const glideMs = Math.max(400, p.touchdownGlideMs || 680);
    const safeDockY = Math.max(84, Math.min(vh - 36, dockCenter.y));
    p.hoverLocked = false;

    if (elapsed < glideMs) {
      p.touchdownStage = "descend";
      const u = Math.min(1, elapsed / glideMs);
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const tangentScale = (glideMs / 1000) * 0.62;
      const flareArcY =
        p.touchdownStartY > safeDockY - 10
          ? -Math.sin(Math.PI * u) *
            Math.min(26, 12 + Math.max(0, p.touchdownStartY - safeDockY) * 0.22)
          : 0;

      const prevX = p.x;
      const prevY = p.y;
      p.x =
        h00 * p.touchdownStartX +
        h10 * (p.touchdownStartVx * tangentScale) +
        h01 * dockCenter.x;
      p.y =
        h00 * p.touchdownStartY +
        h10 * (p.touchdownStartVy * tangentScale) +
        h01 * safeDockY +
        flareArcY;
      p.vx = (p.x - prevX) / Math.max(0.004, dt);
      p.vy = (p.y - prevY) / Math.max(0.004, dt);
      const altEase = 1 - Math.pow(1 - u, 2.25);
      p.altitude = Math.max(0, p.touchdownStartAlt * (1 - altEase));
    } else {
      p.touchdownStage = "disarm";
      if (!p.touchdownDisarmed) {
        p.touchdownDisarmed = true;
        ctx.audioEngine?.playTouchdownThud();
        ctx.audioEngine?.stop();
      }

      const postContactSec = (elapsed - glideMs) / 1000;
      const skidSettleY =
        postContactSec < 0.22
          ? Math.sin(postContactSec * 34) * 1.8 * Math.exp(-postContactSec * 16)
          : 0;

      p.x += (dockCenter.x - p.x) * Math.min(1, dt * 22);
      p.y = safeDockY + skidSettleY;
      p.vx = 0;
      p.vy = 0;
      p.altitude = 0;

      if (elapsed >= glideMs + 580) {
        ctx.phaseRef.current = "docked";
        ctx.setPhase("docked");
        if (p.batteryPct < 99.9) {
          ctx.audioEngine?.playWirelessChargeLock(ctx.muted);
        }
        return;
      }
    }
  } else if (isRth) {
    p.hoverLocked = false;
    const curPath = ctx.pathname;

    if (p.rthNavPendingTo !== null) {
      const arrivedAtPending =
        curPath === p.rthNavPendingTo ||
        (p.rthNavPendingTo !== "/" && normalizeSectorKey(curPath) === p.rthNavPendingTo);

      if (arrivedAtPending) {
        p.rthNavPendingTo = null;
        p.rthNavTriggeredAt = 0;
        p.rthPageElapsedMs = 0;
        p.phaseElapsedMs = 0;
        const safeEntry = findSafePointOutsideNfz(
          vw - 80,
          Math.max(76, Math.min(vh - 220, p.y)),
          nfzZones,
          vw,
          vh
        );
        p.x = vw + 52;
        p.y = safeEntry.y;
        p.vx = nfzZones.length > 0 ? -740 : -1020;
        p.vy = 0;
        p.tilt = -24;
        p.trail = [];

        if (curPath === "/") {
          p.rthHomeArrivedAt = now;
          p.rthScrolledHome = true;
          p.rthNextLabel = "Charging Pad";
          if (window.scrollY > 30) {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        } else {
          const curKey = normalizeSectorKey(curPath);
          const curIdx = curKey ? SITE_SECTORS.findIndex((s) => s.path === curKey) : -1;
          const nextSector = curIdx > 0 ? SITE_SECTORS[curIdx - 1]! : SITE_SECTORS[0]!;
          p.rthNextLabel = nextSector.label;
        }
      } else {
        isRthHoldingOffscreen = true;
        p.x = vw + 150;
        p.vx = -640;
        p.vy = 0;
        p.trail = [];
        if (now - p.rthNavTriggeredAt > 3200) {
          p.rthNavTriggeredAt = now;
          ctx.pushRoute(p.rthNavPendingTo);
        }
      }
    }

    if (!isRthHoldingOffscreen && curPath !== "/") {
      isRthCrossPage = true;
      p.rthPageElapsedMs += dt * 1000;
      const curKey = normalizeSectorKey(curPath);
      const curIdx = curKey ? SITE_SECTORS.findIndex((s) => s.path === curKey) : -1;
      const nextSector = curIdx > 0 ? SITE_SECTORS[curIdx - 1]! : SITE_SECTORS[0]!;
      p.rthNextLabel = nextSector.label;

      const safeCruise = findSafePointOutsideNfz(
        Math.max(60, Math.min(vw - 60, p.x)),
        Math.max(72, Math.min(vh - 220, vh * 0.34)),
        nfzZones,
        vw,
        vh
      );
      const rthPlan = planSafeAutonomousStep(
        p.x,
        p.y,
        -80,
        safeCruise.y,
        nfzZones,
        vw,
        vh,
        { minX: 38, maxX: Math.max(48, vw - 44), minY: 36, maxY: Math.max(44, vh - 86) }
      );
      const rdx = rthPlan.targetX - p.x;
      const rdy = rthPlan.targetY - p.y;
      const rdist = Math.max(1, Math.hypot(rdx, rdy));
      inputX = rdx / rdist;
      inputY = rdy / rdist;
      isBoosting = !rthPlan.detouring;
      if (rthPlan.detouring) {
        activeNfzLabel = rthPlan.zoneLabel;
        if (now - timers.lastNfzBeepTs > 1400) {
          timers.lastNfzBeepTs = now;
          ctx.audioEngine?.playNfzAlert();
        }
      }

      if (p.x <= -46 || p.rthPageElapsedMs > 4800) {
        p.rthNavPendingTo = nextSector.path;
        p.rthNavTriggeredAt = now;
        p.rthPageElapsedMs = 0;
        p.x = vw + 150;
        p.trail = [];
        isRthHoldingOffscreen = true;
        ctx.audioEngine?.playPortalWarp();
        ctx.pushRoute(nextSector.path);
      }
    } else if (!isRthHoldingOffscreen) {
      p.rthNextLabel = "Charging Pad";
      if (!p.rthHomeArrivedAt) {
        p.rthHomeArrivedAt = now;
        p.phaseElapsedMs = 0;
      }
      if (!p.rthScrolledHome && window.scrollY > 30) {
        p.rthScrolledHome = true;
        window.scrollTo({ top: 0, behavior: "smooth" });
      }

      const padInView = dockCenter.found && dockCenter.y >= 32 && dockCenter.y <= vh - 32;
      const padTargetX = dockCenter.x;
      const padTargetY = Math.max(84, Math.min(vh - 36, dockCenter.y));
      const dx = padTargetX - p.x;
      const dy = padTargetY - p.y;
      const dist = Math.hypot(dx, dy);
      rthHomeDist = dist;

      const homePlan = planSafeAutonomousStep(
        p.x,
        p.y,
        padTargetX,
        padTargetY,
        nfzZones,
        vw,
        vh
      );
      const homeTimedOut = p.phaseElapsedMs > (homePlan.detouring ? 7800 : 5200);
      const approachingPad = dist > 1 ? (p.vx * dx + p.vy * dy) / dist > -20 : true;
      const readyToTouchdown =
        padInView &&
        !homePlan.detouring &&
        dist < 145 &&
        (approachingPad || Math.hypot(p.vx, p.vy) < 220) &&
        window.scrollY <= 45;

      if (readyToTouchdown || (homeTimedOut && padInView && window.scrollY <= 45)) {
        beginTouchdownTransition(p, ctx, now, dist);
      } else if (homeTimedOut) {
        if (window.scrollY > 45) {
          window.scrollTo({ top: 0, behavior: "smooth" });
          p.phaseElapsedMs = 3500;
        } else {
          ctx.audioEngine?.stop();
          ctx.phaseRef.current = "docked";
          ctx.setPhase("docked");
          return;
        }
      } else if (homePlan.detouring) {
        const hdx = homePlan.targetX - p.x;
        const hdy = homePlan.targetY - p.y;
        const hdist = Math.max(1, Math.hypot(hdx, hdy));
        inputX = hdx / hdist;
        inputY = hdy / hdist;
        isBoosting = false;
        activeNfzLabel = homePlan.zoneLabel;
        if (now - timers.lastNfzBeepTs > 1400) {
          timers.lastNfzBeepTs = now;
          ctx.audioEngine?.playNfzAlert();
        }
      } else {
        const approachScale = Math.min(1, dist / 185);
        const invDist = 1 / Math.max(1, dist);
        inputX = dx * invDist * (0.26 + approachScale * 0.74);
        inputY = dy * invDist * (0.26 + approachScale * 0.74);
        isBoosting = dist > 320;
      }
    }
  } else {
    const manualActive = c.up || c.down || c.left || c.right || ctx.stick.active;
    if (manualActive && ctx.autopilotRef.current) {
      ctx.autopilotRef.current = null;
      ctx.setAutoFlyLabel(null);
    }

    if (ctx.autopilotRef.current) {
      p.hoverLocked = false;
      const ap = ctx.autopilotRef.current;
      ap.elapsedMs += dt * 1000;
      const dx = ap.targetX - p.x;
      const dy = ap.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const timedOut = ap.elapsedMs > 2400;

      if (dist < 40 || timedOut) {
        const destHref = ap.href;
        ctx.autopilotRef.current = null;
        ctx.setAutoFlyLabel(null);
        ctx.audioEngine?.playPortalWarp();
        ctx.setWarpFlash(true);
        window.setTimeout(() => ctx.setWarpFlash(false), 260);
        ctx.recordDroneNav(destHref);
        ctx.pushRoute(destHref);
      } else {
        const apPlan = planSafeAutonomousStep(
          p.x,
          p.y,
          ap.targetX,
          ap.targetY,
          nfzZones,
          vw,
          vh
        );
        const adx = apPlan.targetX - p.x;
        const ady = apPlan.targetY - p.y;
        const adist = Math.max(1, Math.hypot(adx, ady));
        inputX = adx / adist;
        inputY = ady / adist;
        isBoosting = dist > 200 && !apPlan.detouring;
        if (apPlan.detouring) {
          activeNfzLabel = apPlan.zoneLabel;
        }
      }
    } else if (now < p.nfzRetreatUntil) {
      inputX = p.nfzRetreatVx;
      inputY = p.nfzRetreatVy;
      isBoosting = false;
      activeNfzLabel = "MAZAGON DOCK · NAVAL NO-FLY ZONE";
    } else {
      const kbX = (c.right ? 1 : 0) - (c.left ? 1 : 0);
      const kbY = (c.down ? 1 : 0) - (c.up ? 1 : 0);
      const sVec = ctx.stick;
      let rawX = kbX + (sVec.active ? sVec.x : 0);
      let rawY = kbY + (sVec.active ? sVec.y : 0);
      const mag = Math.hypot(rawX, rawY);
      if (mag > 1) {
        rawX /= mag;
        rawY /= mag;
      }
      inputX = rawX;
      inputY = rawY;
    }
  }

  const hasCommand = Math.abs(inputX) > 0.02 || Math.abs(inputY) > 0.02;

  if (!isArming && !isTouchdown && !isRthHoldingOffscreen && !isSummonEnRoute) {
    const battPowerFactor = computeBatteryPowerFactor(p.batteryPct, curPhase === "flying");
    const effectiveBoostMult = computeEffectiveBoostMult(
      modeSpec.boostMult,
      isBoosting,
      p.batteryPct,
      battPowerFactor
    );

    const targetThrottle = hasCommand ? (isBoosting ? 1.15 : 1.0) : 0;
    const spoolSpeed = hasCommand ? modeSpec.spoolRate : modeSpec.spoolRate * 1.4;
    p.throttle += (targetThrottle - p.throttle) * Math.min(1, dt * spoolSpeed);

    const throttleCurve = Math.pow(Math.max(0, p.throttle), 1.35);
    const effectiveAccel = isRthCrossPage
      ? Math.max(modeSpec.maxAccel, 2600)
      : modeSpec.maxAccel * battPowerFactor;
    const thrustMag =
      effectiveAccel * effectiveBoostMult * (0.28 + throttleCurve * 0.92);

    const pilotAx = inputX * thrustMag;
    const pilotAy = inputY * thrustMag;

    let pidAx = 0;
    let pidAy = 0;
    if (hasCommand) {
      p.hoverLocked = false;
      p.windIx *= Math.pow(0.92, dt * 60);
      p.windIy *= Math.pow(0.92, dt * 60);
    } else if (curPhase === "flying") {
      const curSpeedForLock = Math.hypot(p.vx, p.vy);
      if (!p.hoverLocked && curSpeedForLock < 42) {
        p.hoverLocked = true;
        p.hoverLockX = p.x;
        p.hoverLockY = p.y;
      }
      if (p.hoverLocked) {
        const ptr = ctx.pointerRef.current;
        if (ptr.active && !ctx.autopilotRef.current) {
          const cdx = p.x - ptr.x;
          const cdy = p.y - ptr.y;
          const cdist = Math.hypot(cdx, cdy);
          if (cdist > 1 && cdist < 68) {
            const strength = (68 - cdist) / 68;
            const pushX = (cdx / cdist) * strength * 115 * dt;
            const pushY = (cdy / cdist) * strength * 95 * dt;
            const nextLockX = Math.max(66, Math.min(vw - 66, p.hoverLockX + pushX));
            const nextLockY = Math.max(36, Math.min(vh - 96, p.hoverLockY + pushY));
            if (nfzZones.length > 0) {
              const safeLock = findSafePointOutsideNfz(nextLockX, nextLockY, nfzZones, vw, vh);
              p.hoverLockX = safeLock.x;
              p.hoverLockY = safeLock.y;
            } else {
              p.hoverLockX = nextLockX;
              p.hoverLockY = nextLockY;
            }
            if (now - timers.lastProxBeepTs > 950) {
              timers.lastProxBeepTs = now;
              ctx.audioEngine?.playProximityBeep();
            }
          }
        }

        const errX = p.hoverLockX - p.x;
        const errY = p.hoverLockY - p.y;
        p.windIx = Math.max(-260, Math.min(260, p.windIx + errX * dt * 5.2));
        p.windIy = Math.max(-260, Math.min(260, p.windIy + errY * dt * 5.2));
        pidAx = errX * 6.4 + p.windIx * 1.35 - p.vx * 3.1;
        pidAy = errY * 6.4 + p.windIy * 1.35 - p.vy * 3.1;
      } else {
        pidAx = -p.vx * 2.4;
        pidAy = -p.vy * 2.4;
      }
    }

    if (isRthCrossPage) {
      pidAx = activeNfzLabel ? -windAx * 0.85 - p.vx * 1.8 : -windAx * 0.85;
      pidAy = -windAy * 0.85 - p.vy * 2.4;
    } else if (isRth) {
      pidAx = -windAx * 0.7 - p.vx * 2.4;
      pidAy = -windAy * 0.7 - p.vy * 2.4;
    }

    const curSpd = Math.hypot(p.vx, p.vy);
    const dragFactor =
      isRthCrossPage && !activeNfzLabel
        ? Math.min(modeSpec.dragLinear, 1.3) + 0.0008 * curSpd
        : modeSpec.dragLinear + modeSpec.dragQuad * curSpd;
    p.vx += (pilotAx + windAx + pidAx - p.vx * dragFactor) * dt;
    p.vy += (pilotAy + windAy + pidAy - p.vy * dragFactor) * dt;

    const manualMaxMult =
      curPhase === "flying"
        ? (p.batteryPct < 22 ? Math.max(0.78, 1 - ((22 - p.batteryPct) / 16) * 0.22) : 1.0) *
          (isBoosting ? 1 + (modeSpec.boostMult - 1) * (p.batteryPct <= 14 ? 0.55 : 1.0) : 1.0)
        : isBoosting
          ? modeSpec.boostMult
          : 1.0;
    const maxSpd = isRthCrossPage
      ? activeNfzLabel
        ? 680
        : Math.max(modeSpec.maxSpeed * modeSpec.boostMult, 1240)
      : modeSpec.maxSpeed * manualMaxMult;
    const spdNow = Math.hypot(p.vx, p.vy);
    if (spdNow > maxSpd) {
      p.vx = (p.vx / spdNow) * maxSpd;
      p.vy = (p.vy / spdNow) * maxSpd;
    }

    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    let nfzBounds: PlayableAirspaceBounds = {
      minX: 56,
      maxX: Math.max(56, vw - 56),
      minY: 22,
      maxY: Math.max(22, vh - 78),
    };

    if (curPhase === "flying") {
      let autoScrollDelta = 0;
      if (p.y <= 78 && inputY < -0.25) {
        autoScrollDelta = -(isBoosting ? 20 : Math.max(6, Math.round(6 + p.throttle * 12)));
      } else if (p.y >= vh - 115 && inputY > 0.25) {
        autoScrollDelta = isBoosting ? 20 : Math.max(6, Math.round(6 + p.throttle * 12));
      }
      if (autoScrollDelta !== 0) {
        const beforeScroll = window.scrollY;
        window.scrollBy(0, autoScrollDelta);
        const actualDelta = window.scrollY - beforeScroll;
        if (actualDelta !== 0) {
          for (const z of nfzZones) {
            z.top -= actualDelta;
            z.bottom -= actualDelta;
          }
          ctx.nfzCacheRef.current.updatedAt = 0;
        }
      }

      const curKey = normalizeSectorKey(ctx.pathname);
      const curSectorIdx = curKey
        ? SITE_SECTORS.findIndex((s) => s.path === curKey)
        : -1;
      const leftNeighbor = curSectorIdx > 0 ? SITE_SECTORS[curSectorIdx - 1]! : null;
      const rightNeighbor =
        curSectorIdx >= 0 && curSectorIdx < SITE_SECTORS.length - 1
          ? SITE_SECTORS[curSectorIdx + 1]!
          : null;

      const marginX = Math.max(36, Math.round(56 * Math.min(1.04, screenScale)));
      const marginTop = 20;
      const marginBottom = vw < 640 ? 64 : 76;
      const fenceApron = 26;
      const portalZone = Math.min(vw < 640 ? 64 : 115, Math.round(vw * 0.2));
      const spawnOffset = Math.max(portalZone + 14, 70);
      const crossEdgePx = 22;

      nfzBounds = {
        minX: leftNeighbor ? crossEdgePx + 18 : marginX,
        maxX: rightNeighbor
          ? Math.max(40, vw - (crossEdgePx + 18))
          : Math.max(marginX, vw - marginX),
        minY: marginTop + 2,
        maxY: Math.max(marginTop + 2, vh - marginBottom - 2),
      };

      if (leftNeighbor && !ctx.autopilotRef.current) {
        if (p.x < portalZone) {
          activeEdgePortal = { side: "left", label: leftNeighbor.label };
        }
        if (
          p.x <= crossEdgePx &&
          now > p.borderCooldownUntil &&
          (inputX < -0.25 || p.vx < -15)
        ) {
          p.borderCooldownUntil = now + 800;
          p.x = Math.max(crossEdgePx + 18, vw - spawnOffset);
          p.vx = Math.min(p.vx, -260);
          p.trail = [];
          p.hoverLocked = false;
          ctx.lockedTargetRef.current = null;
          ctx.setLockedTarget(null);
          ctx.audioEngine?.playPortalWarp();
          ctx.setWarpFlash(true);
          window.setTimeout(() => ctx.setWarpFlash(false), 240);
          ctx.recordDroneNav(leftNeighbor.path);
          ctx.pushRoute(leftNeighbor.path);
        } else if (p.x < crossEdgePx) {
          p.x = crossEdgePx;
          if (p.vx < 0) p.vx = 0;
        }
      } else {
        if (p.x < marginX + fenceApron && p.vx < 0) {
          p.vx *= Math.max(0, (p.x - marginX) / fenceApron);
          geofenceHit = true;
        }
        if (p.x <= marginX) {
          p.x = marginX;
          if (p.vx < 0) p.vx = 0;
          geofenceHit = true;
        }
      }

      if (rightNeighbor && !ctx.autopilotRef.current) {
        if (p.x > vw - portalZone) {
          activeEdgePortal = { side: "right", label: rightNeighbor.label };
        }
        if (
          p.x >= vw - crossEdgePx &&
          now > p.borderCooldownUntil &&
          (inputX > 0.25 || p.vx > 15)
        ) {
          p.borderCooldownUntil = now + 800;
          p.x = Math.min(vw - crossEdgePx - 18, spawnOffset);
          p.vx = Math.max(p.vx, 260);
          p.trail = [];
          p.hoverLocked = false;
          ctx.lockedTargetRef.current = null;
          ctx.setLockedTarget(null);
          ctx.audioEngine?.playPortalWarp();
          ctx.setWarpFlash(true);
          window.setTimeout(() => ctx.setWarpFlash(false), 240);
          ctx.recordDroneNav(rightNeighbor.path);
          ctx.pushRoute(rightNeighbor.path);
        } else if (p.x > vw - crossEdgePx) {
          p.x = vw - crossEdgePx;
          if (p.vx > 0) p.vx = 0;
        }
      } else {
        if (p.x > vw - marginX - fenceApron && p.vx > 0) {
          p.vx *= Math.max(0, (vw - marginX - p.x) / fenceApron);
          geofenceHit = true;
        }
        if (p.x >= vw - marginX) {
          p.x = vw - marginX;
          if (p.vx > 0) p.vx = 0;
          geofenceHit = true;
        }
      }

      if (p.y < marginTop + fenceApron && p.vy < 0) {
        p.vy *= Math.max(0, (p.y - marginTop) / fenceApron);
        geofenceHit = true;
      } else if (p.y > vh - marginBottom - fenceApron && p.vy > 0) {
        p.vy *= Math.max(0, (vh - marginBottom - p.y) / fenceApron);
        geofenceHit = true;
      }
      if (p.y <= marginTop) {
        p.y = marginTop;
        if (p.vy < 0) p.vy = 0;
        geofenceHit = true;
      } else if (p.y >= vh - marginBottom) {
        p.y = vh - marginBottom;
        if (p.vy > 0) p.vy = 0;
        geofenceHit = true;
      }
    }

    let frameNfzStage: NfzStage = "clear";
    let frameNfzContact: { x: number; y: number } | null = null;
    let frameRetreatSec = 0;
    let frameNfzZoneId: string | null = null;
    if (
      nfzZones.length > 0 &&
      !isArming &&
      !isTouchdown &&
      !isRthHoldingOffscreen &&
      !isSummonEnRoute
    ) {
      const nfzRes = enforceNoFlyZonePerimeter(
        p,
        nfzZones,
        inputX,
        inputY,
        vw,
        vh,
        dt,
        [],
        prevX,
        prevY,
        nfzBounds
      );
      if (nfzRes.nfzLabel) activeNfzLabel = nfzRes.nfzLabel;
      if (nfzRes.nfzZoneId) frameNfzZoneId = nfzRes.nfzZoneId;
      frameNfzStage = nfzRes.nfzStage;
      frameNfzContact = nfzRes.contactPoint;

      const curZoneCaptured =
        p.nfzReconUnlocked ||
        Boolean(
          frameNfzZoneId
            ? p.reconCapturedIds.includes(frameNfzZoneId)
            : now < p.nfzRetreatUntil && p.nfzZoneCaptured
        );

      if (now < p.nfzRetreatUntil) {
        frameNfzStage = "intrusion";
        activeNfzLabel = activeNfzLabel ?? "MAZAGON DOCK · NAVAL NO-FLY ZONE";
        p.nfzPushMs = 0;
        frameRetreatSec = 0;
      } else if (nfzRes.nfzStage === "buffer") {
        p.nfzPushMs = Math.max(0, p.nfzPushMs - dt * 2800);
        p.nfzBraceX *= Math.pow(0.85, dt * 60);
        if (curZoneCaptured && curPhase === "flying" && now - timers.lastRadarPingTs > 980) {
          timers.lastRadarPingTs = now;
          ctx.audioEngine?.playNavalRadarPing();
        }
      } else if (
        nfzRes.nfzStage === "perimeter" &&
        nfzRes.pushingInward &&
        curPhase === "flying"
      ) {
        p.nfzBraceX = nfzRes.exitNormal?.x ?? 0;
        p.nfzPushMs += dt * 1000;
        if (p.nfzPushMs > 550) {
          frameNfzStage = "intrusion";
          frameRetreatSec = Math.max(0, (2050 - p.nfzPushMs) / 1000);
          const urgency01 = Math.max(0, Math.min(1, (p.nfzPushMs - 550) / 1500));
          const beepInterval = 340 - urgency01 * 165;
          if (curZoneCaptured && now - timers.lastRfBeepTs > beepInterval) {
            timers.lastRfBeepTs = now;
            ctx.audioEngine?.playRfEscalationBeep(urgency01);
          }
          if (p.nfzPushMs >= 2050) {
            const nx = nfzRes.exitNormal?.x ?? 0;
            const ny = nfzRes.exitNormal?.y ?? -1;
            p.nfzRetreatVx = nx * 0.9;
            p.nfzRetreatVy = ny * 0.9;
            p.vx += nx * 360;
            p.vy += ny * 320;
            p.nfzRetreatUntil = now + 520;
            p.nfzPushMs = 0;
            p.nfzBraceX = nx;
            frameRetreatSec = 0;
            if (curZoneCaptured) {
              ctx.audioEngine?.playNfzAlert();
              timers.lastNfzBeepTs = now;
            }
          }
        } else if (curZoneCaptured && nfzRes.shouldAlert && now - timers.lastNfzBeepTs > 1250) {
          timers.lastNfzBeepTs = now;
          ctx.audioEngine?.playNfzAlert();
        }
      } else {
        p.nfzPushMs = Math.max(0, p.nfzPushMs - dt * 3200);
        p.nfzBraceX *= Math.pow(0.82, dt * 60);
        if (curZoneCaptured && nfzRes.shouldAlert && now - timers.lastNfzBeepTs > 1250) {
          timers.lastNfzBeepTs = now;
          ctx.audioEngine?.playNfzAlert();
        }
      }

      if (Math.abs(nfzRes.scrollNudgeY) > 0.5 && curPhase === "flying") {
        const beforeNudge = window.scrollY;
        window.scrollBy(0, nfzRes.scrollNudgeY);
        const nudged = window.scrollY - beforeNudge;
        if (nudged !== 0) {
          for (const z of nfzZones) {
            z.top -= nudged;
            z.bottom -= nudged;
          }
          ctx.nfzCacheRef.current.updatedAt = 0;
        }
      }
      p.nfzZoneId = frameNfzZoneId;
      p.nfzZoneCaptured = curZoneCaptured;
    } else {
      p.nfzPushMs = 0;
      p.nfzBraceX = 0;
      p.nfzZoneId = null;
      p.nfzZoneCaptured = p.nfzReconUnlocked;
    }
    p.nfzStage = frameNfzStage;
    p.nfzContactPoint = frameNfzContact;
    p.nfzRetreatSec = frameRetreatSec;
  } else if (!isRthHoldingOffscreen && !isSummonEnRoute) {
    p.throttle *= 0.85;
    p.nfzStage = "clear";
    p.nfzContactPoint = null;
    p.nfzPushMs = 0;
    p.nfzRetreatSec = 0;
    p.nfzBraceX = 0;
    p.nfzZoneId = null;
    p.nfzZoneCaptured = p.nfzReconUnlocked;
  }
  p.geofence = geofenceHit;
  p.nfzAlert = activeNfzLabel;
  p.edgePortal = activeEdgePortal;

  const spd = Math.hypot(p.vx, p.vy);
  let manualPadDist = 9999;

  /* -------------------------------------------------------------------
   * 2B. MANUAL PILOT LANDING CAPTURE OVER 2-COIL WIRELESS CHARGING STATION
   * ------------------------------------------------------------------- */
  const padVisibleForManual =
    curPhase === "flying" &&
    ctx.pathname === "/" &&
    !ctx.autopilotRef.current &&
    dockCenter.found &&
    dockCenter.y >= 32 &&
    dockCenter.y <= vh - 32 &&
    window.scrollY <= 120;

  if (padVisibleForManual) {
    const landCheck = evaluateManualPadLanding({
      droneX: p.x,
      droneY: p.y,
      padX: dockCenter.x,
      padY: Math.max(84, Math.min(vh - 36, dockCenter.y)),
      padFound: dockCenter.found,
      speedPx: spd,
      inputY,
      isBoosting,
      phaseElapsedMs: p.phaseElapsedMs,
      dwellMs: p.padDwellMs,
      dt,
      screenScale,
    });
    p.padDwellMs = landCheck.nextDwellMs;
    p.padInRange = landCheck.inRange;
    manualPadDist = landCheck.dist;
    if (landCheck.shouldTouchdown) {
      beginTouchdownTransition(p, ctx, now, landCheck.dist);
    }
  } else {
    p.padDwellMs = 0;
    p.padInRange = false;
  }

  /* -------------------------------------------------------------------
   * 3. REAL 6S LIPO BATTERY DRAIN + LOW-BATT WARNING BEEP + AUTO-RTH
   * ------------------------------------------------------------------- */
  if (curPhase === "flying" || isRth) {
    const loadDrain =
      modeSpec.drainPerSec *
      (0.65 + p.throttle * 0.75 + (isBoosting ? 1.1 : 0) + windIntensity * 0.3);
    p.batteryPct = Math.max(1, p.batteryPct - loadDrain * dt);

    if (curPhase === "flying" && p.batteryPct <= 15 && p.batteryPct > 6) {
      if (now - timers.lastLowBattBeepTs > 6000) {
        timers.lastLowBattBeepTs = now;
        ctx.audioEngine?.playLowBatteryAlert();
      }
    }

    if (curPhase === "flying" && p.batteryPct <= 6) {
      ctx.initiateRth("low_battery");
    }
  }

  if (!isTouchdown && !isArming) {
    const manualPadAlt =
      p.padInRange && manualPadDist < 120
        ? 3.2 + (manualPadDist / 120) * 6.8
        : null;
    const targetAlt = isRthCrossPage
      ? 13.5
      : isRth
        ? rthHomeDist < 220
          ? 8.5 + (rthHomeDist / 220) * 3.0
          : 11.5
        : manualPadAlt !== null
          ? manualPadAlt
          : 12.0 + (1 - p.y / Math.max(1, vh)) * 8.0 + (isBoosting ? 3.5 : 0);
    p.altitude += (targetAlt - p.altitude) * Math.min(1, dt * 2.8);
  }

  /* -------------------------------------------------------------------
   * 4. AERODYNAMIC ATTITUDE + 2-AXIS GIMBAL + SHADOW + 60FPS ROTORS
   * ------------------------------------------------------------------- */
  const isBrakingFlare = !hasCommand && curPhase === "flying" && spd > 45;
  const brakeFlareRoll = isBrakingFlare
    ? Math.max(-0.82, Math.min(0.82, -p.vx / 410))
    : 0;
  const brakeFlareVert = isBrakingFlare
    ? Math.max(-0.68, Math.min(0.68, -p.vy / 440))
    : 0;
  const brakeFlareEffort = isBrakingFlare ? Math.min(0.48, spd / 680) : 0;

  const gustBuffetScale =
    isArming || isTouchdown ? 0 : windIntensity * (0.35 + gustWave * 1.15);
  const eddyRollDeg =
    (Math.sin(sec * 17.3) * 0.9 + Math.cos(sec * 29.1) * 0.55) * gustBuffetScale * 1.45;
  const eddyPitchDeg =
    (Math.cos(sec * 14.7) * 0.75 + Math.sin(sec * 24.4) * 0.45) * gustBuffetScale * 1.15;

  const windLeanBias =
    isArming || isTouchdown
      ? 0
      : Math.max(
          -0.55,
          Math.min(0.55, -Math.cos(windAngleRad) * windIntensity * 0.42 + p.windIx * 0.0012)
        );

  const touchdownGlideRoll =
    isTouchdown && !p.touchdownDisarmed
      ? Math.max(-0.42, Math.min(0.42, p.vx / 520)) *
        Math.max(0, 1 - p.phaseElapsedMs / Math.max(400, p.touchdownGlideMs || 680))
      : 0;
  const nfzBraceBias =
    curPhase === "flying" && Math.abs(p.nfzBraceX) > 0.02 ? p.nfzBraceX * 0.42 : 0;

  const desiredRoll = isArming
    ? 0
    : isTouchdown
      ? touchdownGlideRoll
      : hasCommand
        ? Math.max(-1, Math.min(1, inputX * (0.45 + p.throttle * 0.55) + nfzBraceBias))
        : isBrakingFlare
          ? Math.max(-1, Math.min(1, brakeFlareRoll + nfzBraceBias))
          : Math.max(-1, Math.min(1, windLeanBias + nfzBraceBias));
  const desiredVert = isArming
    ? p.armingStage === "liftoff"
      ? -0.34
      : 0
    : isTouchdown
      ? p.touchdownStage === "descend"
        ? 0.28
        : 0
      : hasCommand
        ? inputY * (0.45 + p.throttle * 0.55)
        : isBrakingFlare
          ? brakeFlareVert
          : 0;

  p.rollEffort += (desiredRoll - p.rollEffort) * Math.min(1, dt * 9.5);
  p.vertEffort += (desiredVert - p.vertEffort) * Math.min(1, dt * 9.0);

  const targetTilt = isArming
    ? 0
    : isTouchdown
      ? p.rollEffort * 18
      : Math.max(
          -modeSpec.maxBankDeg - 3,
          Math.min(modeSpec.maxBankDeg + 3, p.rollEffort * modeSpec.maxBankDeg + eddyRollDeg)
        );
  const targetPitch =
    isArming || isTouchdown
      ? 0
      : Math.max(-22, Math.min(22, -p.vertEffort * 17 + eddyPitchDeg));
  const targetYaw =
    isArming || isTouchdown
      ? 0
      : Math.max(-19, Math.min(19, (p.vx / 560) * 14.5 + p.rollEffort * 5.0));

  p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 11.5);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 10);
  p.yaw += (targetYaw - p.yaw) * Math.min(1, dt * 7.5);

  const bankCos = Math.max(0.74, Math.cos((p.tilt * Math.PI) / 180));
  const bankLiftExtra = 0.46 * (1 / bankCos - 1);
  const climbDelta =
    p.vertEffort < 0 ? Math.abs(p.vertEffort) * 0.34 : -p.vertEffort * 0.2;
  const rawCollective =
    0.46 +
    bankLiftExtra +
    climbDelta +
    p.throttle * 0.16 +
    brakeFlareEffort * 0.22 +
    windIntensity * 0.08 +
    (isBoosting ? 0.22 : 0);
  p.collectiveThrottle = Math.max(0.22, Math.min(1.0, rawCollective)) * p.spoolFactor;

  const rthBobFade = isRth ? Math.max(0, Math.min(1, (rthHomeDist - 150) / 180)) : 1;
  const turbAmp = isTouchdown
    ? 0
    : isArming
      ? p.armingStage === "spool"
        ? 0.65
        : 0.35
      : (1.5 + windIntensity * 4.4) * rthBobFade;
  const bobY = isTouchdown
    ? 0
    : isArming
      ? armElapsed < 250
        ? 0
        : Math.sin(sec * 42) * turbAmp
      : (Math.sin(sec * 4.2) * 3.4 + Math.sin(sec * 11.3) * turbAmp * 0.35) * rthBobFade;
  const bobX = isTouchdown
    ? 0
    : isArming
      ? armElapsed < 250
        ? 0
        : Math.cos(sec * 48) * turbAmp
      : (Math.cos(sec * 2.7) * 1.5 + Math.cos(sec * 9.1) * turbAmp * 0.35) * rthBobFade;

  if (spd > 22) {
    p.heading = Math.round(((Math.atan2(p.vx, -p.vy) * 180) / Math.PI + 360) % 360);
  }

  const altNorm = Math.max(0, Math.min(1.3, p.altitude / 16));
  const airframeScale = (0.788 + altNorm * 0.242) * screenScale;

  if (ctx.dom.droneWrap) {
    ctx.dom.droneWrap.style.transform = `translate3d(${(p.x + bobX - 66).toFixed(1)}px, ${(p.y + bobY - 36).toFixed(1)}px, 0) perspective(480px) rotateX(${p.pitch.toFixed(1)}deg) rotateY(${p.yaw.toFixed(1)}deg) rotateZ(${p.tilt.toFixed(1)}deg) scale(${airframeScale.toFixed(3)})`;
  }

  if (ctx.dom.gimbal) {
    const pitchLiftY = -p.pitch * 0.14;
    const pitchPerspScale = Math.max(0.88, 1 - Math.abs(p.pitch) * 0.004);
    ctx.dom.gimbal.style.transform = `rotate(${(-p.tilt).toFixed(1)}deg) translateY(${pitchLiftY.toFixed(1)}px) scaleY(${pitchPerspScale.toFixed(3)})`;
  }

  if (ctx.dom.lens) {
    const targetLock = ctx.lockedTargetRef.current;
    const ptr = ctx.pointerRef.current;
    let lookX = Math.max(-1.8, Math.min(1.8, p.vx * 0.004));
    let lookY = Math.max(-1.4, Math.min(1.8, p.vy * 0.004));
    if (targetLock) {
      const tx = targetLock.rect.left + targetLock.rect.width / 2 - p.x;
      const ty = targetLock.rect.top + targetLock.rect.height / 2 - p.y;
      lookX = Math.max(-2.1, Math.min(2.1, tx * 0.04));
      lookY = Math.max(-1.6, Math.min(2.1, ty * 0.04));
      if (ctx.dom.scanPoly) {
        ctx.dom.scanPoly.setAttribute("points", computeScannerBeamPolygon(tx, ty, 22, 44));
      }
    } else if (
      isTouchdown ||
      (isRth && rthHomeDist < 220 && dockCenter.found) ||
      (curPhase === "flying" && p.padInRange && dockCenter.found)
    ) {
      const padDx = dockCenter.found ? dockCenter.x - p.x : 0;
      const padDy = dockCenter.found ? dockCenter.y + 18 - p.y : 34;
      lookX = Math.max(-1.6, Math.min(1.6, padDx * 0.02));
      lookY = isTouchdown && p.touchdownDisarmed ? 0 : 1.9;
      if (ctx.dom.scanPoly) {
        ctx.dom.scanPoly.setAttribute(
          "points",
          computeScannerBeamPolygon(padDx, padDy, 16, 30)
        );
      }
    } else if (
      curPhase === "flying" &&
      p.nfzZoneCaptured &&
      p.nfzContactPoint &&
      (p.nfzStage === "perimeter" ||
        p.nfzStage === "intrusion" ||
        p.nfzStage === "buffer")
    ) {
      const nfx = p.nfzContactPoint.x - p.x;
      const nfy = p.nfzContactPoint.y - p.y;
      lookX = Math.max(-2.1, Math.min(2.1, nfx * 0.03));
      lookY = Math.max(-1.6, Math.min(2.1, nfy * 0.03));
      if (ctx.dom.scanPoly) {
        ctx.dom.scanPoly.setAttribute("points", computeScannerBeamPolygon(nfx, nfy, 18, 36));
      }
    } else if (
      curPhase === "flying" &&
      ptr.active &&
      Math.hypot(ptr.x - p.x, ptr.y - p.y) < 145
    ) {
      lookX = Math.max(-2.0, Math.min(2.0, (ptr.x - p.x) * 0.025));
      lookY = Math.max(-1.5, Math.min(2.0, (ptr.y - p.y) * 0.025));
    }
    ctx.dom.lens.setAttribute("cx", (72 + lookX).toFixed(1));
    ctx.dom.lens.setAttribute("cy", (44 + lookY).toFixed(1));
  }

  if (ctx.dom.shadow) {
    if (isArming && dockCenter.found) {
      const m = computeShadowMetrics(altNorm, "arming");
      ctx.dom.shadow.style.transform = `translate3d(${(dockCenter.x - 44).toFixed(1)}px, ${(dockCenter.y + m.dy * screenScale).toFixed(1)}px, 0) scale(${(m.scale * screenScale).toFixed(2)})`;
      ctx.dom.shadow.style.opacity = m.opacity.toFixed(2);
      ctx.dom.shadow.style.filter = `blur(${(m.blurPx * screenScale).toFixed(1)}px)`;
    } else if (isTouchdown && dockCenter.found) {
      const m = computeShadowMetrics(altNorm, "touchdown");
      ctx.dom.shadow.style.transform = `translate3d(${(p.x + m.dx * screenScale - 44).toFixed(1)}px, ${(p.y + m.dy * screenScale).toFixed(1)}px, 0) rotate(${(p.tilt * 0.35).toFixed(1)}deg) scale(${(m.scale * screenScale).toFixed(2)})`;
      ctx.dom.shadow.style.opacity = m.opacity.toFixed(2);
      ctx.dom.shadow.style.filter = `blur(${(m.blurPx * screenScale).toFixed(1)}px)`;
    } else {
      const m = computeShadowMetrics(altNorm, "flight");
      ctx.dom.shadow.style.transform = `translate3d(${(p.x + m.dx * screenScale - 44).toFixed(1)}px, ${(p.y + m.dy * screenScale - 10).toFixed(1)}px, 0) rotate(${(p.tilt * 0.4).toFixed(1)}deg) scale(${(m.scale * screenScale).toFixed(2)})`;
      ctx.dom.shadow.style.opacity = m.opacity.toFixed(2);
      ctx.dom.shadow.style.filter = `blur(${(m.blurPx * screenScale).toFixed(1)}px)`;
    }
  }

  if (ctx.dom.downwashRing) {
    const groundProximity =
      (isArming || isTouchdown || p.altitude < 7.5) && p.spoolFactor > 0.3
        ? Math.max(0, Math.min(1, 1 - p.altitude / 7.5)) * p.spoolFactor
        : 0;
    ctx.dom.downwashRing.style.opacity = (
      groundProximity * (isBoosting ? 0.52 : 0.36)
    ).toFixed(2);
    if (groundProximity > 0.02) {
      const washScale = 0.88 + Math.sin(sec * 16) * 0.07 + p.throttle * 0.14;
      ctx.dom.downwashRing.setAttribute(
        "transform",
        `translate(72 64) scale(${washScale.toFixed(3)}) translate(-72 -64)`
      );
    }
  }

  const rpmBattFactor = computeBatteryRpmFactor(p.batteryPct, curPhase === "flying");
  const baseBladeSpeed =
    (24 + p.throttle * 34 + (isBoosting ? 24 : 0)) * p.spoolFactor * rpmBattFactor;
  const rBladeDiff = p.rollEffort * 12 * p.spoolFactor;
  const pBladeDiff = p.vertEffort * 8 * p.spoolFactor;
  const motorAngularSpeeds = [
    baseBladeSpeed + rBladeDiff - pBladeDiff,
    baseBladeSpeed - rBladeDiff - pBladeDiff,
    baseBladeSpeed + rBladeDiff + pBladeDiff,
    baseBladeSpeed - rBladeDiff + pBladeDiff,
  ];

  const discOpacity = Math.max(0, Math.min(1, (p.spoolFactor - 0.22) / 0.62));
  const isEscTwitchWindow = isArming && armElapsed < 250;
  const escBeepPulse = isEscTwitchWindow
    ? armElapsed < 40 ||
      (armElapsed >= 80 && armElapsed < 120) ||
      (armElapsed >= 160 && armElapsed < 220)
      ? 0.16
      : 0
    : 0;

  for (let i = 0; i < 4; i++) {
    const geom = ROTOR_GEOMETRY[i]!;
    const spinDir = i === 0 || i === 3 ? 1 : -1;
    if (isEscTwitchWindow) {
      const twitchPhase = i * 0.4 + 0.35 + escBeepPulse * spinDir;
      const halfSpan = Math.max(2.5, Math.abs(Math.cos(twitchPhase)) * geom.rx);
      const lineEl = ctx.dom.blades[i];
      if (lineEl) {
        lineEl.setAttribute("x1", (geom.cx - halfSpan).toFixed(1));
        lineEl.setAttribute("x2", (geom.cx + halfSpan).toFixed(1));
      }
    } else {
      const rawMotorSpeed = motorAngularSpeeds[i] ?? 0;
      const omega =
        isTouchdown && p.touchdownDisarmed
          ? Math.max(0, rawMotorSpeed)
          : Math.max(0.5, rawMotorSpeed);
      p.rotorPhases[i] = (p.rotorPhases[i] ?? 0) + omega * dt * spinDir;
      const cosPhase = Math.cos(p.rotorPhases[i]!);
      const sinPhase = Math.sin(p.rotorPhases[i]!);
      const halfSpan = Math.max(2.5, Math.abs(cosPhase) * geom.rx);
      const lineEl = ctx.dom.blades[i];
      if (lineEl) {
        lineEl.setAttribute("x1", (geom.cx - halfSpan).toFixed(1));
        lineEl.setAttribute("x2", (geom.cx + halfSpan).toFixed(1));
      }
      const tipArcEl = ctx.dom.tipArcs[i];
      if (tipArcEl) {
        tipArcEl.style.transform = `translateX(${(sinPhase * 2.1).toFixed(1)}px) scaleX(${cosPhase >= 0 ? 1 : -1})`;
      }
    }
    const discEl = ctx.dom.discs[i];
    if (discEl) {
      discEl.style.opacity = discOpacity.toFixed(2);
    }
  }

  /* -------------------------------------------------------------------
   * 5. WIND STREAMLINES + SWIRLING ROTOR DOWNWASH CANVAS
   * ------------------------------------------------------------------- */
  if (ctx.dom.windCanvas) {
    renderWindAndDownwashCanvas({
      canvas: ctx.dom.windCanvas,
      vw,
      vh,
      dt,
      sec,
      streaks: ctx.windStreaksRef.current,
      downwash: ctx.downwashRef.current,
      windPreset: ctx.windPreset,
      windAngleRad,
      windKnots,
      windIntensity,
      gustWave,
      skipMotionParticles: ctx.reducedMotion,
      curPhase,
      isArming,
      armElapsed,
      isTouchdown,
      touchdownDisarmed: p.touchdownDisarmed,
      isRth,
      isRthHoldingOffscreen,
      isSummonEnRoute,
      isBoosting,
      throttle: p.throttle,
      altitude: p.altitude,
      droneX: p.x,
      droneY: p.y,
      dockCenter,
      nfzZones,
      nfzStage: p.nfzStage,
      nfzContactPoint: p.nfzContactPoint,
      nfzDetectRangePx: p.nfzReconUnlocked ? 220 : 140,
      revealedZoneIds: p.reconCapturedIds,
      revealAllNfz: p.nfzReconUnlocked,
    });
  }

  /* -------------------------------------------------------------------
   * 6. 3D DOLBY ATMOS-STYLE HRTF SPATIAL AUDIO + ACOUSTIC DOPPLER MIXER
   * ------------------------------------------------------------------- */
  const speedRatio = Math.min(1.25, spd / 720);
  if (!isTouchdown || !p.touchdownDisarmed) {
    const panX = Math.max(-1, Math.min(1, (p.x / Math.max(1, vw)) * 2 - 1));

    let spatial: SpatialCoords3D;
    let dopplerShift = 1.0;

    if (isSummonEnRoute) {
      const elapsed = now - p.summonStartedAt;
      const armWindow =
        p.summonReason === "follow_me" ? 0 : p.summonFrom === "top" ? 240 : 360;
      if (p.summonFrom === "top") {
        spatial = {
          x: 0.35 * (1 - summonProgress),
          y: 2.0 + (1 - summonProgress) * 8.5,
          z: -(1.9 + (1 - summonProgress) * 3.8),
        };
      } else {
        const sideSign = p.summonFrom === "right" ? 1 : -1;
        spatial = {
          x: sideSign * (3.4 + summonRemainingSectors * 5.2),
          y: 2.3 + Math.sin(summonProgress * Math.PI) * 1.15,
          z: -(2.1 + summonRemainingSectors * 2.1),
        };
      }
      const curDist3D = Math.hypot(spatial.x, spatial.y, spatial.z);
      p.prevSpatialDist = curDist3D;
      dopplerShift =
        elapsed <= armWindow
          ? 1.0
          : 1.08 + Math.min(0.03, (1 - summonProgress) * 0.025);
    } else {
      const normX = Math.max(-1.4, Math.min(1.4, (p.x / Math.max(1, vw)) * 2 - 1));
      const normY = Math.max(-1.2, Math.min(1.2, 1 - (p.y / Math.max(1, vh)) * 2));
      spatial = {
        x: normX * 4.8,
        y: isTouchdown
          ? -0.4 + (p.altitude / 8.5) * 3.0
          : normY * 2.85 + Math.max(0, (p.altitude - 9) * 0.22),
        z: isRthHoldingOffscreen
          ? -7.5
          : -(1.35 + Math.abs(normX) * 0.85 + Math.max(0, (p.altitude - 10) * 0.14)),
      };
      const curDist3D = Math.hypot(spatial.x, spatial.y, spatial.z);
      const radialApproachMps = (p.prevSpatialDist - curDist3D) / Math.max(0.008, dt);
      p.prevSpatialDist = curDist3D;
      dopplerShift = Math.max(0.9, Math.min(1.11, 1 + radialApproachMps * 0.0095));
    }

    const groundEffectFactor =
      (isArming || isTouchdown) && p.altitude < 5.5
        ? Math.max(0, Math.min(1, 1 - p.altitude / 5.5))
        : 0;

    ctx.audioEngine?.updateFlightTelemetry({
      speedRatio,
      throttle: Math.max(p.throttle, Math.max(0, (p.collectiveThrottle - 0.44) * 1.8)),
      rollEffort: p.rollEffort + eddyRollDeg * 0.04,
      verticalEffort: p.vertEffort,
      panX,
      windIntensity,
      windDirX: Math.cos(windAngleRad),
      boosting: isBoosting,
      modeScale: modeSpec.audioScale,
      spatial,
      dopplerShift,
      groundEffect: groundEffectFactor,
    });
  }

  /* -------------------------------------------------------------------
   * 7. GIMBAL TARGET SCANNER (active in manual flying phase)
   * ------------------------------------------------------------------- */
  if (curPhase === "flying" && now - timers.lastScanTs > 95) {
    const scanDeltaMs = timers.lastScanTs > 0 ? Math.min(250, now - timers.lastScanTs) : 95;
    timers.lastScanTs = now;
    const found = findInteractiveUnderGimbal(p.x, p.y);
    const prevTarget = ctx.lockedTargetRef.current;
    const prevEl = prevTarget?.element ?? null;
    const nextEl = found?.element ?? null;

    if (nextEl !== prevEl) {
      ctx.lockedTargetRef.current = found;
      ctx.setLockedTarget(found);
      ctx.hoverChargeRef.current = { targetEl: nextEl, engagedEl: null, ms: 0 };
      ctx.setHoverChargePct(0);
      if (found) {
        ctx.audioEngine?.playLockOnPing();
      }
    } else if (found && prevTarget) {
      const freshRect = found.element.getBoundingClientRect();
      const moved =
        Math.abs(freshRect.left - prevTarget.rect.left) >= 1 ||
        Math.abs(freshRect.top - prevTarget.rect.top) >= 1 ||
        Math.abs(freshRect.width - prevTarget.rect.width) >= 1 ||
        Math.abs(freshRect.height - prevTarget.rect.height) >= 1;
      if (moved) {
        const updatedTarget: LockedTarget = {
          ...found,
          rect: {
            left: freshRect.left,
            top: freshRect.top,
            width: freshRect.width,
            height: freshRect.height,
          },
        };
        ctx.lockedTargetRef.current = updatedTarget;
        ctx.setLockedTarget(updatedTarget);
      }

      if (
        ctx.autoEnter &&
        found.href &&
        !ctx.autopilotRef.current &&
        ctx.hoverChargeRef.current.engagedEl !== found.element
      ) {
        ctx.hoverChargeRef.current.ms += scanDeltaMs;
        const pct = Math.min(100, Math.round((ctx.hoverChargeRef.current.ms / 1200) * 100));
        ctx.setHoverChargePct(pct);
        if (pct >= 100) {
          ctx.engageTarget(found);
        }
      }
    }
  }

  /* -------------------------------------------------------------------
   * 8. AVIONICS HUD TELEMETRY REFRESH (~10×/sec)
   * ------------------------------------------------------------------- */
  if (now - timers.lastHudTs > 100) {
    timers.lastHudTs = now;
    const basePct =
      Math.min(95, 34 + p.throttle * 42 + windIntensity * 12 + (isBoosting ? 18 : 0)) *
      p.spoolFactor;
    const rDiff = (p.rollEffort * 18 + eddyRollDeg * 2.4) * p.spoolFactor;
    const pDiff = (p.vertEffort * 12 + eddyPitchDeg * 2.1) * p.spoolFactor;
    const clampPct = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

    const motorPct: [number, number, number, number] = [
      clampPct(basePct + rDiff - pDiff),
      clampPct(basePct - rDiff - pDiff),
      clampPct(basePct + rDiff + pDiff),
      clampPct(basePct - rDiff + pDiff),
    ];

    const batteryVolts = computeBatteryVolts(
      p.batteryPct,
      p.throttle,
      isBoosting,
      windIntensity,
      isTouchdown
    );

    ctx.setTelemetry({
      speedMs: Math.round((spd / 32) * 10) / 10,
      throttlePct: Math.min(100, Math.round(p.collectiveThrottle * 100)),
      rpm: Math.round(
        (modeSpec.baseRpm +
          Math.max(0, p.collectiveThrottle - 0.44) * 6200 +
          speedRatio * 1200 +
          windIntensity * 680 +
          (isBoosting ? 2200 : 0)) *
          p.spoolFactor *
          rpmBattFactor
      ),
      motorPct,
      rollDeg: Math.round(p.tilt),
      altitudeM: Math.round(p.altitude * 10) / 10,
      batteryPct: p.batteryPct,
      batteryVolts,
      chargeWatts: 0,
      heading: p.heading,
      windKnots: Math.round(windKnots * 10) / 10,
      windAngleDeg: Math.round(((windAngleRad * 180) / Math.PI + 360) % 360),
      gusting: isGusting,
      geofence: p.geofence,
      nfzAlert: p.nfzAlert,
      nfzStage:
        p.nfzStage !== "clear"
          ? p.nfzStage
          : p.nfzAlert
            ? "buffer"
            : "clear",
      nfzRetreatSec: Math.round(p.nfzRetreatSec * 10) / 10,
      nfzZoneCaptured: p.nfzZoneCaptured,
      edgePortal: p.edgePortal,
      rthTargetLabel: p.rthNextLabel,
      armingStage: p.armingStage,
      touchdownStage: p.touchdownStage,
      summonSectorPath: isSummonEnRoute
        ? (SITE_SECTORS[p.summonVirtualSectorIdx]?.path ?? "/")
        : null,
      summonSectorLabel: isSummonEnRoute
        ? (SITE_SECTORS[p.summonVirtualSectorIdx]?.label ?? "Home")
        : null,
      summonEtaSec: isSummonEnRoute ? p.summonEtaSec : 0,
      summonDistanceM: isSummonEnRoute ? p.summonDistanceM : 0,
      summonReason: p.summonReason,
      summonOriginLabel: p.summonOriginLabel,
      boosting: isBoosting,
      padInRange: ctx.phaseRef.current === "flying" && p.padInRange,
      nfzReconUnlocked: p.nfzReconUnlocked,
      reconCapturedCount: p.reconCapturedIds.length,
      reconRequiredCount: MILESTONE_NFZ_REQUIRED_COUNT,
    });
  }
}
