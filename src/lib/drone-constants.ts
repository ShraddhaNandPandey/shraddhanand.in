import type { NfzStage, NoFlyZoneRect } from "./drone-nfz";

export type SectorTarget = {
  path: string;
  label: string;
  short: string;
};

export const SITE_SECTORS: SectorTarget[] = [
  { path: "/", label: "Home", short: "HOME" },
  { path: "/about", label: "About", short: "ABOUT" },
  { path: "/projects", label: "Projects", short: "PROJECTS" },
  { path: "/research", label: "Research", short: "RESEARCH" },
  { path: "/experience", label: "Experience", short: "EXP" },
  { path: "/learning", label: "Learning", short: "LEARN" },
  { path: "/contact", label: "Contact", short: "CONTACT" },
];

export type DronePhase =
  | "docked"
  | "arming"
  | "summoning"
  | "flying"
  | "rth_transit"
  | "touchdown";

export type FlightMode = "cine" | "norm" | "sport";
export type WindPreset = "calm" | "breeze" | "gale";
export type ScannerBeamMode =
  | "none"
  | "target"
  | "nfz_buffer"
  | "nfz_critical"
  | "landing";

export const FLIGHT_MODE_SPEC: Record<
  FlightMode,
  {
    label: string;
    maxAccel: number;
    maxSpeed: number;
    boostMult: number;
    maxBankDeg: number;
    spoolRate: number;
    dragLinear: number;
    dragQuad: number;
    audioScale: number;
    baseRpm: number;
    drainPerSec: number;
  }
> = {
  cine: {
    label: "CINE",
    maxAccel: 920,
    maxSpeed: 310,
    boostMult: 1.35,
    maxBankDeg: 13,
    spoolRate: 2.2,
    dragLinear: 2.4,
    dragQuad: 0.0022,
    audioScale: 0.84,
    baseRpm: 5200,
    // Calibrated for ~15–20 min flight endurance on a full 100% 6S LiPo charge
    drainPerSec: 0.085,
  },
  norm: {
    label: "NORM",
    maxAccel: 1850,
    maxSpeed: 640,
    boostMult: 1.5,
    maxBankDeg: 22,
    spoolRate: 3.8,
    dragLinear: 1.65,
    dragQuad: 0.0014,
    audioScale: 1.0,
    baseRpm: 6350,
    // Calibrated for 10+ min continuous cruise (~13 min mixed) on 100% charge
    drainPerSec: 0.105,
  },
  sport: {
    label: "SPORT",
    maxAccel: 3200,
    maxSpeed: 1060,
    boostMult: 1.4,
    maxBankDeg: 33,
    spoolRate: 6.4,
    dragLinear: 1.15,
    dragQuad: 0.0009,
    audioScale: 1.24,
    baseRpm: 7600,
    // Calibrated for ~10 min aggressive Sport flight
    drainPerSec: 0.13,
  },
};

export const WIND_PRESET_SPEC: Record<
  WindPreset,
  {
    label: string;
    baseKnots: number;
    gustKnots: number;
    forcePx: number;
    streakCount: number;
  }
> = {
  calm: { label: "CALM", baseKnots: 3.2, gustKnots: 2.0, forcePx: 26, streakCount: 24 },
  breeze: { label: "BREEZE", baseKnots: 9.5, gustKnots: 6.0, forcePx: 92, streakCount: 46 },
  gale: { label: "GALE", baseKnots: 18.0, gustKnots: 11.5, forcePx: 195, streakCount: 74 },
};

export const ROTOR_GEOMETRY = [
  { cx: 22, cy: 23, rx: 20 }, // M1 Front-Left
  { cx: 122, cy: 23, rx: 20 }, // M2 Front-Right
  { cx: 38, cy: 15, rx: 15 }, // M3 Rear-Left
  { cx: 106, cy: 15, rx: 15 }, // M4 Rear-Right
] as const;

export type LockedTarget = {
  label: string;
  href: string | null;
  isExternal: boolean;
  rect: { left: number; top: number; width: number; height: number };
  element: HTMLElement;
};

export type ActiveDirState = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
};

export type StickVector = {
  x: number;
  y: number;
  active: boolean;
};

export type AvionicsTelemetry = {
  speedMs: number;
  throttlePct: number;
  rpm: number;
  motorPct: [number, number, number, number];
  rollDeg: number;
  altitudeM: number;
  batteryPct: number;
  batteryVolts: number;
  chargeWatts: number;
  heading: number;
  windKnots: number;
  windAngleDeg: number;
  gusting: boolean;
  geofence: boolean;
  nfzAlert: string | null;
  nfzStage: NfzStage;
  nfzRetreatSec: number;
  nfzZoneCaptured: boolean;
  edgePortal: { side: "left" | "right"; label: string } | null;
  rthTargetLabel: string;
  armingStage: "spool" | "liftoff";
  touchdownStage: "descend" | "disarm";
  summonSectorPath: string | null;
  summonSectorLabel: string | null;
  summonEtaSec: number;
  summonDistanceM: number;
  summonReason: "pad_summon" | "follow_me";
  summonOriginLabel: string;
  boosting: boolean;
  padInRange: boolean;
  nfzReconUnlocked: boolean;
  reconCapturedCount: number;
  reconRequiredCount: number;
};

export type WindStreak = {
  x: number;
  y: number;
  len: number;
  speedMult: number;
  alpha: number;
  width: number;
  depth: 0 | 1 | 2;
  angleOffset: number;
  curveAmp: number;
  phase: number;
};

export type DownwashParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  isGroundArc?: boolean;
  side?: 1 | -1;
};

/** Maps a route pathname to one of the 7 portfolio flight sectors. */
export function normalizeSectorKey(pathname: string): string | null {
  const clean = pathname.split(/[?#]/)[0] || "/";
  if (clean === "/") return "/";
  for (const s of SITE_SECTORS) {
    if (s.path !== "/" && (clean === s.path || clean.startsWith(`${s.path}/`))) {
      return s.path;
    }
  }
  return null;
}

/** 6S LiPo voltage sag factor below 22%: softens manual climb & thrust authority until recharged. */
export function computeBatteryPowerFactor(
  batteryPct: number,
  isManualFlight: boolean
): number {
  if (!isManualFlight || batteryPct >= 22) return 1.0;
  return Math.max(0.76, 1 - ((22 - batteryPct) / 16) * 0.24);
}

/** Smooth rotor RPM taper factor when 6S LiPo pack drops below 22%. */
export function computeBatteryRpmFactor(
  batteryPct: number,
  isManualFlight: boolean
): number {
  if (!isManualFlight || batteryPct >= 22) return 1.0;
  return Math.max(0.86, 1 - ((22 - batteryPct) / 16) * 0.14);
}

/** Effective boost multiplier after applying low-battery sag protection. */
export function computeEffectiveBoostMult(
  baseBoostMult: number,
  isBoosting: boolean,
  batteryPct: number,
  powerFactor: number
): number {
  if (!isBoosting) return 1.0;
  const sagScale = batteryPct <= 14 ? 0.55 : powerFactor;
  return 1 + (baseBoostMult - 1) * sagScale;
}

/** Computes realistic 6S LiPo pack terminal voltage (21.0V–25.2V) minus live throttle load sag. */
export function computeBatteryVolts(
  batteryPct: number,
  throttle: number,
  isBoosting: boolean,
  windIntensity: number,
  isTouchdown: boolean
): number {
  const restingVolts = 21.0 + (Math.max(0, Math.min(100, batteryPct)) / 100) * 4.2;
  const sag = isTouchdown
    ? 0
    : throttle * 0.65 + (isBoosting ? 0.8 : 0) + windIntensity * 0.14;
  return Math.max(19.8, Math.round((restingVolts - sag) * 10) / 10);
}

/** CC/CV wireless inductive charge wattage curve (65W CC up to 85%, CV taper to 0W cutoff at 100%). */
export function computeChargeWatts(batteryPct: number): number {
  if (batteryPct >= 99.95) return 0;
  return Math.round(batteryPct > 85 ? 24 + (100 - batteryPct) * 2.4 : 65);
}

/** Aims the 120x64 gimbal scanner beam polygon smoothly toward local offset (dx, dy) from the drone. */
export function computeScannerBeamPolygon(
  dx: number,
  dy: number,
  minHalfSpread = 22,
  maxHalfSpread = 44
): string {
  const tipCenter = 60 + Math.max(-40, Math.min(40, dx * 0.48));
  const halfSpread = Math.max(
    minHalfSpread,
    Math.min(maxHalfSpread, 28 + Math.abs(dy) * 0.14)
  );
  const bottomY = Math.max(38, Math.min(62, 46 + dy * 0.24));
  return `54,0 66,0 ${(tipCenter + halfSpread).toFixed(1)},${bottomY.toFixed(1)} ${(tipCenter - halfSpread).toFixed(1)},${bottomY.toFixed(1)}`;
}

/** Computes responsive airframe & pad visual scale factor from viewport width/height. */
export function computeViewportDroneScale(vw: number, vh: number): number {
  const eff = Math.min(vw, vh * 1.25);
  if (eff <= 1200) {
    const t = Math.max(0, Math.min(1, (eff - 320) / (1200 - 320)));
    return Math.round((0.64 + t * 0.36) * 1000) / 1000;
  }
  const extra = Math.min(1, (eff - 1200) / 500);
  return Math.round((1.0 + extra * 0.12) * 1000) / 1000;
}

/**
 * Evaluates manual pilot landing over the 2-coil Wireless Charging Station:
 * - Enforces a brief post-takeoff grace window so liftoff hover doesn't re-capture immediately.
 * - Triggers smooth touchdown if the pilot deliberately descends onto the coils at controlled speed,
 *   OR hovers steadily centered right over the coils (~260ms dwell).
 */
export function evaluateManualPadLanding(params: {
  droneX: number;
  droneY: number;
  padX: number;
  padY: number;
  padFound: boolean;
  speedPx: number;
  inputY: number;
  isBoosting: boolean;
  phaseElapsedMs: number;
  dwellMs: number;
  dt: number;
  screenScale: number;
}): {
  inRange: boolean;
  nextDwellMs: number;
  shouldTouchdown: boolean;
  dist: number;
} {
  if (!params.padFound || params.phaseElapsedMs < 950) {
    return { inRange: false, nextDwellMs: 0, shouldTouchdown: false, dist: 9999 };
  }

  const s = Math.max(0.65, params.screenScale);
  const dx = params.droneX - params.padX;
  const dy = params.droneY - params.padY;
  const dist = Math.hypot(dx, dy);
  const inRange = dist <= 115 * s && !params.isBoosting;

  // Direct pilot descent into the 2 coils
  const directDescentCapture =
    Math.abs(dx) <= 38 * s &&
    dy >= -18 * s &&
    dy <= 24 * s &&
    params.inputY > 0.15 &&
    !params.isBoosting &&
    params.speedPx < 280;

  if (directDescentCapture) {
    return { inRange: true, nextDwellMs: 0, shouldTouchdown: true, dist };
  }

  // Soft centered hover dwell over the coils
  if (dist <= 28 * s && !params.isBoosting && params.speedPx < 95) {
    const nextDwellMs = params.dwellMs + params.dt * 1000;
    return {
      inRange: true,
      nextDwellMs,
      shouldTouchdown: nextDwellMs >= 260,
      dist,
    };
  }

  return {
    inRange,
    nextDwellMs: Math.max(0, params.dwellMs - params.dt * 1600),
    shouldTouchdown: false,
    dist,
  };
}

/** Daylight ground-plane shadow offset, core scale, opacity, and Gaussian blur for altitude. */
export function computeShadowMetrics(
  altNorm: number,
  mode: "arming" | "touchdown" | "flight"
): { dx: number; dy: number; scale: number; opacity: number; blurPx: number } {
  if (mode === "arming") {
    return {
      dx: 0,
      dy: 8,
      scale: 0.88 - altNorm * 0.18,
      opacity: Math.max(0.18, 0.56 - altNorm * 0.3),
      blurPx: 2.6 + altNorm * 5.8,
    };
  }
  if (mode === "touchdown") {
    return {
      dx: altNorm * 20,
      dy: 8 + altNorm * 32,
      scale: 0.64 + Math.max(0, 1 - altNorm) * 0.24,
      opacity: Math.max(0.16, 0.56 - altNorm * 0.3),
      blurPx: 2.6 + altNorm * 6.0,
    };
  }
  return {
    dx: 3 + altNorm * 26,
    dy: 10 + altNorm * 44,
    scale: 0.88 - altNorm * 0.24,
    opacity: Math.max(0.11, 0.45 - altNorm * 0.24),
    blurPx: 3.0 + altNorm * 6.5,
  };
}

export const MILESTONE_STORAGE_KEY = "recon-drone-milestones-v2";
export const MILESTONE_NFZ_REQUIRED_COUNT = 2;

export type ReconPhotoCaptureResult = {
  status: "captured" | "duplicate" | "miss";
  zoneId: string | null;
  zoneLabel: string | null;
  nextCapturedIds: string[];
  justUnlocked: boolean;
  unlocked: boolean;
};

/**
 * Evaluates a manual pilot Recon Photo Capture (`Enter` or HUD Shutter) against visible restricted zones:
 * - Zero highlights or auto-triggers: the player must spot/deduce suspected zones and frame them within camera range.
 * - Counts distinct restricted zone IDs across the site until `requiredCount` (default 2) are logged.
 */
export function evaluateReconPhotoCapture(params: {
  droneX: number;
  droneY: number;
  zones: NoFlyZoneRect[];
  capturedIds: string[];
  screenScale: number;
  requiredCount?: number;
}): ReconPhotoCaptureResult {
  const required = params.requiredCount ?? MILESTONE_NFZ_REQUIRED_COUNT;
  const s = Math.max(0.65, params.screenScale);
  const captureRange = Math.max(125, 150 * s);
  const samplePoints: [number, number][] = [
    [params.droneX, params.droneY],
    [params.droneX, params.droneY + 18 * s],
  ];

  let bestZone: NoFlyZoneRect | null = null;
  let bestDist = Infinity;

  for (const z of params.zones) {
    for (const [sx, sy] of samplePoints) {
      const nearX = Math.max(z.left, Math.min(sx, z.right));
      const nearY = Math.max(z.top, Math.min(sy, z.bottom));
      const dist = Math.hypot(sx - nearX, sy - nearY);
      if (dist <= captureRange && dist < bestDist) {
        bestDist = dist;
        bestZone = z;
      }
    }
  }

  if (!bestZone) {
    return {
      status: "miss",
      zoneId: null,
      zoneLabel: null,
      nextCapturedIds: params.capturedIds,
      justUnlocked: false,
      unlocked: params.capturedIds.length >= required,
    };
  }

  const zoneId = bestZone.id ?? bestZone.label;
  if (params.capturedIds.includes(zoneId)) {
    return {
      status: "duplicate",
      zoneId,
      zoneLabel: bestZone.label,
      nextCapturedIds: params.capturedIds,
      justUnlocked: false,
      unlocked: params.capturedIds.length >= required,
    };
  }

  const nextCapturedIds = [...params.capturedIds, zoneId];
  const wasUnlocked = params.capturedIds.length >= required;
  const unlocked = nextCapturedIds.length >= required;
  return {
    status: "captured",
    zoneId,
    zoneLabel: bestZone.label,
    nextCapturedIds,
    justUnlocked: !wasUnlocked && unlocked,
    unlocked,
  };
}
