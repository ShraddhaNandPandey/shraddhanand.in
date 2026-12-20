import {
  WIND_PRESET_SPEC,
  type DownwashParticle,
  type DronePhase,
  type WindPreset,
  type WindStreak,
} from "./drone-constants";
import {
  drawNoFlyZonesOnCanvas,
  type NfzStage,
  type NoFlyZoneRect,
} from "./drone-nfz";

/** Spawns a depth-layered atmospheric wind streamline particle. */
export function makeWindStreak(vw: number, vh: number): WindStreak {
  const r = Math.random();
  const depth: 0 | 1 | 2 = r < 0.34 ? 0 : r < 0.84 ? 1 : 2;
  return {
    x: Math.random() * vw,
    y: Math.random() * vh,
    len:
      depth === 0
        ? 24 + Math.random() * 44
        : depth === 2
          ? 64 + Math.random() * 96
          : 40 + Math.random() * 76,
    speedMult: 0.78 + Math.random() * 0.48,
    alpha:
      depth === 0
        ? 0.025 + Math.random() * 0.035
        : depth === 2
          ? 0.065 + Math.random() * 0.08
          : 0.045 + Math.random() * 0.075,
    width: depth === 0 ? 0.65 : depth === 2 ? 1.1 : 0.85,
    depth,
    angleOffset: (Math.random() - 0.5) * 0.14,
    curveAmp: (Math.random() - 0.5) * (depth === 2 ? 18 : 11),
    phase: Math.random() * Math.PI * 2,
  };
}

/** Creates initial depth-layered atmospheric wind streaks across the viewport. */
export function initWindStreaks(vw: number, vh: number, preset: WindPreset): WindStreak[] {
  const count = WIND_PRESET_SPEC[preset].streakCount;
  const arr: WindStreak[] = [];
  for (let i = 0; i < count; i++) {
    arr.push(makeWindStreak(vw, vh));
  }
  return arr;
}

export type WindCanvasRenderParams = {
  canvas: HTMLCanvasElement;
  vw: number;
  vh: number;
  dt: number;
  sec: number;
  streaks: WindStreak[];
  downwash: DownwashParticle[];
  windPreset: WindPreset;
  windAngleRad: number;
  windKnots: number;
  windIntensity: number;
  gustWave: number;
  skipMotionParticles: boolean;
  curPhase: DronePhase;
  isArming: boolean;
  armElapsed: number;
  isTouchdown: boolean;
  touchdownDisarmed: boolean;
  isRth: boolean;
  isRthHoldingOffscreen: boolean;
  isSummonEnRoute: boolean;
  isBoosting: boolean;
  throttle: number;
  altitude: number;
  droneX: number;
  droneY: number;
  dockCenter: { x: number; y: number; found: boolean };
  nfzZones: NoFlyZoneRect[];
  nfzStage: NfzStage;
  nfzContactPoint: { x: number; y: number } | null;
  nfzDetectRangePx?: number;
  revealedZoneIds?: readonly string[] | null;
  revealAllNfz?: boolean;
};

/**
 * Renders depth-layered wind streamlines, rolling gust bands, drone wake deflection,
 * rotor downwash + coil outwash arcs, and Mazagon Dock NFZ outlines on the HiDPI overlay canvas.
 */
export function renderWindAndDownwashCanvas(params: WindCanvasRenderParams): void {
  const {
    canvas,
    vw,
    vh,
    dt,
    sec,
    streaks,
    downwash,
    windPreset,
    windAngleRad,
    windKnots,
    windIntensity,
    gustWave,
    skipMotionParticles,
    curPhase,
    isArming,
    armElapsed,
    isTouchdown,
    touchdownDisarmed,
    isRth,
    isRthHoldingOffscreen,
    isSummonEnRoute,
    isBoosting,
    throttle,
    altitude,
    droneX,
    droneY,
    dockCenter,
    nfzZones,
    nfzStage,
    nfzContactPoint,
    nfzDetectRangePx = 140,
    revealedZoneIds = null,
    revealAllNfz = false,
  } = params;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(vw * dpr);
  const targetH = Math.round(vh * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);
  const isDark = document.documentElement.classList.contains("dark");
  const targetCount = WIND_PRESET_SPEC[windPreset].streakCount;

  while (streaks.length < targetCount) {
    streaks.push(makeWindStreak(vw, vh));
  }
  if (streaks.length > targetCount) {
    streaks.length = targetCount;
  }

  const baseStreamSpeed = 125 + windKnots * 28;
  const dirX = Math.cos(windAngleRad);
  const dirY = Math.sin(windAngleRad);
  const droneActiveInAir =
    !isArming && !isTouchdown && !isRthHoldingOffscreen && !isSummonEnRoute;
  const gustSweepPos = ((sec * 0.26) % 1.6) - 0.3;

  if (!skipMotionParticles) {
    ctx.lineCap = "round";
    for (const s of streaks) {
      const depthSpeedScale = s.depth === 0 ? 0.48 : s.depth === 2 ? 1.68 : 1.0;
      const localAngle =
        windAngleRad + s.angleOffset + Math.sin(sec * 1.05 + s.phase) * 0.055;
      const sDirX = Math.cos(localAngle);
      const sDirY = Math.sin(localAngle);

      const projAlong =
        (s.x / Math.max(1, vw) - 0.5) * dirX +
        (s.y / Math.max(1, vh) - 0.5) * dirY +
        0.5;
      const distToFront = Math.abs(projAlong - gustSweepPos);
      const localGust = gustWave * Math.max(0, 1 - distToFront / 0.38);

      const vStream = baseStreamSpeed * s.speedMult * depthSpeedScale * (1 + localGust * 0.55);
      s.x += sDirX * vStream * dt;
      s.y += sDirY * vStream * dt;

      if (s.x > vw + 140) s.x = -130;
      if (s.x < -140) s.x = vw + 130;
      if (s.y > vh + 120) s.y = -110;
      if (s.y < -120) s.y = vh + 110;

      const drawLen = s.len * (0.62 + windIntensity * 0.78 + localGust * 0.52);
      const tailX = s.x - sDirX * drawLen;
      const tailY = s.y - sDirY * drawLen;

      let ctrlX =
        (s.x + tailX) * 0.5 - sDirY * Math.sin(sec * 2.1 + s.phase) * s.curveAmp;
      let ctrlY =
        (s.y + tailY) * 0.5 + sDirX * Math.sin(sec * 2.1 + s.phase) * s.curveAmp;
      let wakeBoost = 0;

      if (droneActiveInAir && s.depth >= 1) {
        const midX = (s.x + tailX) * 0.5;
        const midY = (s.y + tailY) * 0.5;
        const rx = midX - droneX;
        const ry = midY - droneY;
        const rDist = Math.hypot(rx, ry);
        if (rDist < 98) {
          const infl = 1 - rDist / 98;
          const sideSign = rx * sDirY - ry * sDirX >= 0 ? -1 : 1;
          const deflect = infl * 30 * sideSign;
          ctrlX += -sDirY * deflect;
          ctrlY += sDirX * deflect;
          if (rx * sDirX + ry * sDirY > 0) {
            wakeBoost = infl * 0.07;
          }
        }
      }

      const grad = ctx.createLinearGradient(tailX, tailY, s.x, s.y);
      const baseRgb = isDark ? "255, 255, 255" : "24, 24, 24";
      const peakAlpha = Math.min(
        0.24,
        s.alpha * (0.45 + windIntensity * 0.65 + localGust * 0.45) + wakeBoost
      );
      grad.addColorStop(0, `rgba(${baseRgb}, 0)`);
      grad.addColorStop(0.55, `rgba(${baseRgb}, ${peakAlpha.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${baseRgb}, 0)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, s.x, s.y);
      ctx.stroke();
    }

    const motorsSpinning =
      !(isTouchdown && touchdownDisarmed) && !(isArming && armElapsed < 250);
    const inGroundEffect =
      motorsSpinning &&
      (((isTouchdown || isArming) && altitude < 5.5) ||
        (altitude < 3.5 && (curPhase === "flying" || isRth)));
    const spawnCount = !motorsSpinning
      ? 0
      : inGroundEffect
        ? 3
        : isBoosting
          ? 3
          : throttle > 0.2
            ? 2
            : 1;

    for (let m = 0; m < spawnCount; m++) {
      if (downwash.length < 48) {
        const side: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
        const spread = (Math.random() * 0.85 + 0.25) * side;
        const onPadPlane = inGroundEffect && (isTouchdown || isArming) && dockCenter.found;
        const puffOriginY = onPadPlane
          ? dockCenter.y + 16 + Math.random() * 4
          : droneY + (inGroundEffect ? 16 : 8) + Math.random() * 8;
        downwash.push({
          x: (onPadPlane ? dockCenter.x : droneX) + side * (16 + Math.random() * 24),
          y: puffOriginY,
          vx: inGroundEffect
            ? side * (145 + Math.random() * 115)
            : spread * (58 + throttle * 95) + dirX * windKnots * 10,
          vy: inGroundEffect
            ? 6 + Math.random() * 14
            : 92 + throttle * 140 + (isBoosting ? 120 : 0),
          life: 0,
          maxLife: inGroundEffect ? 0.38 : 0.34 + Math.random() * 0.22,
          size: 1.5 + Math.random() * 1.6,
          isGroundArc: onPadPlane || inGroundEffect,
          side,
        });
      }
    }

    const dwRgb = isBoosting ? "245, 158, 11" : isDark ? "52, 211, 153" : "16, 130, 92";
    for (let i = downwash.length - 1; i >= 0; i--) {
      const pt = downwash[i]!;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        downwash.splice(i, 1);
        continue;
      }
      pt.vx += dirX * windKnots * 14 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;

      const fade = 1 - pt.life / pt.maxLife;
      ctx.strokeStyle = `rgba(${dwRgb}, ${(fade * (pt.isGroundArc ? 0.28 : 0.24)).toFixed(3)})`;
      ctx.lineWidth = pt.isGroundArc ? 1.15 : 1.0;
      ctx.beginPath();
      if (pt.isGroundArc) {
        const tailLen = (14 + (1 - fade) * 14) * (pt.side ?? 1);
        ctx.moveTo(pt.x - tailLen, pt.y + 1.5);
        ctx.quadraticCurveTo(pt.x - tailLen * 0.45, pt.y - 3.5, pt.x, pt.y);
      } else {
        ctx.moveTo(pt.x - pt.vx * 0.045, pt.y - pt.vy * 0.045);
        ctx.quadraticCurveTo(
          pt.x - pt.vx * 0.02 + (pt.side ?? 1) * 3,
          pt.y - pt.vy * 0.02,
          pt.x,
          pt.y
        );
      }
      ctx.stroke();
    }
  }

  const rfArcIntensity =
    skipMotionParticles || curPhase !== "flying"
      ? 0
      : nfzStage === "intrusion"
        ? 1
        : nfzStage === "perimeter"
          ? 0.55
          : 0;
  drawNoFlyZonesOnCanvas(
    ctx,
    nfzZones,
    droneX,
    droneY,
    sec,
    isDark,
    nfzContactPoint,
    rfArcIntensity,
    nfzDetectRangePx,
    revealedZoneIds,
    revealAllNfz
  );
}
