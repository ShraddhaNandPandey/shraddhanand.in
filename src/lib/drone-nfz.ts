/**
 * DGCA / Naval Defense No-Fly Zone (NFZ) Airspace Engine
 *
 * Enforces real-world restricted airspace around Mazagon Dock Shipbuilders Ltd.:
 * - Discovers explicit `[data-drone-nfz]` DOM cards plus self-healing fallbacks across Home, About & Experience.
 * - Computes unobstructed multi-waypoint Safe-Path Detour corridors for autonomous flight
 *   (Landing/RTH, Summon, Follow-Me, Autopilot) using a 2D corner visibility graph + Dijkstra
 *   validated against ALL visible zones simultaneously (zero L-shape seam traps, zero zone-piercing detours).
 * - Enforces swept segment-vs-AABB anti-tunneling + 3-pass hard perimeter exclusion with playable bounds awareness.
 * - Renders a crisp HiDPI-snapped whisper-thin 1px Red-Zone hairline + corner ticks only within 140px.
 */

export type NoFlyZoneRect = {
  id?: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  label: string;
};

export type NfzStage = "clear" | "buffer" | "perimeter" | "intrusion";

export type PlayableAirspaceBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

export const MAZAGON_DOCK_RE = /mazag?o?a?n\s+dock|mazgaon/i;

/** Computes adaptive hard-exclusion padding so the 132x72 airframe clears the perimeter cleanly without blocking narrow screens. */
export function getNfzHardPadding(vw: number, vh: number): { padX: number; padY: number } {
  return {
    padX: Math.min(44, Math.max(24, Math.floor(vw * 0.036))),
    padY: Math.min(30, Math.max(20, Math.floor(vh * 0.036))),
  };
}

function resolveNfzZoneId(el: HTMLElement): string {
  const explicit = el.getAttribute("data-drone-nfz-id");
  if (explicit) return explicit;
  if (el.closest("[data-drone-stop='snapshot']")) return "home-snapshot";
  if (el.closest("[data-drone-stop='experience']")) return "home-experience";
  if (el.closest("section#timeline")) return "experience-command-log";
  const path = typeof window !== "undefined" ? window.location.pathname : "/";
  if (path === "/experience" || path.startsWith("/experience/")) {
    return "experience-command-log";
  }
  return `sector:${path}`;
}

/**
 * Discovers all visible DGCA / Naval Restricted No-Fly Zones (Mazagon Dock Shipbuilders Ltd.):
 * 1. Explicit `[data-drone-nfz]` elements (Home, About, Experience Inspector & Full Log).
 * 2. Self-healing DOM card fallback on Experience / Home so even cached RSC navigations
 *    strictly enforce the Naval No-Fly Zone on both the `01 HEAD` sequence button & Inspector pane.
 */
export function getVisibleNoFlyZones(vw: number, vh: number): NoFlyZoneRect[] {
  if (typeof document === "undefined") return [];
  const zones: NoFlyZoneRect[] = [];
  const seen = new Set<HTMLElement>();

  const pushRect = (el: HTMLElement, label: string) => {
    if (seen.has(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    if (r.bottom < -40 || r.top > vh + 40 || r.right < -40 || r.left > vw + 40) return;
    seen.add(el);
    zones.push({
      id: resolveNfzZoneId(el),
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      label,
    });
  };

  // Pass 1: Explicit semantic NFZ markers
  const explicitNodes = document.querySelectorAll<HTMLElement>("[data-drone-nfz]");
  for (const el of explicitNodes) {
    pushRect(el, el.getAttribute("data-drone-nfz") || "MAZAGON DOCK · NAVAL NO-FLY ZONE");
  }

  // Pass 2: Self-healing fallback discovery for Mazagon Dock cards on Experience & Home
  const candidateNodes = document.querySelectorAll<HTMLElement>(
    "section#timeline button, section#timeline article, section#timeline ol > li, [data-drone-stop='experience'] ol > li, [data-drone-stop='snapshot'] a"
  );
  for (const el of candidateNodes) {
    if (seen.has(el) || el.closest("[data-drone-nfz]")) continue;
    const text = el.textContent;
    if (!text || !MAZAGON_DOCK_RE.test(text)) continue;
    pushRect(el, "MAZAGON DOCK · NAVAL NO-FLY ZONE");
  }

  return zones;
}

/** Exact Liang-Barsky line-segment vs AABB intersection test. Returns entry t0 & hit face normal when intersecting. */
function intersectSegmentBox(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { hit: boolean; t0: number; t1: number; face: "left" | "right" | "top" | "bottom" | null } {
  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;
  let hitFace: "left" | "right" | "top" | "bottom" | null = null;
  const checks: [number, number, "left" | "right" | "top" | "bottom"][] = [
    [-dx, ax - x1, "left"],
    [dx, x2 - ax, "right"],
    [-dy, ay - y1, "top"],
    [dy, y2 - ay, "bottom"],
  ];
  for (const [p, q, face] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return { hit: false, t0: 0, t1: 0, face: null };
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return { hit: false, t0: 0, t1: 0, face: null };
        if (t > t0) {
          t0 = t;
          hitFace = face;
        }
      } else {
        if (t < t0) return { hit: false, t0: 0, t1: 0, face: null };
        if (t < t1) t1 = t;
      }
    }
  }
  return { hit: t0 <= t1, t0, t1, face: hitFace };
}

function segmentIntersectsAnyZone(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  zones: NoFlyZoneRect[],
  padX: number,
  padY: number
): boolean {
  for (const z of zones) {
    if (
      intersectSegmentBox(
        ax,
        ay,
        bx,
        by,
        z.left - padX,
        z.top - padY,
        z.right + padX,
        z.bottom + padY
      ).hit
    ) {
      return true;
    }
  }
  return false;
}

function isPointInsideAnyZone(
  x: number,
  y: number,
  zones: NoFlyZoneRect[],
  padX: number,
  padY: number,
  skipIdx = -1
): boolean {
  for (let i = 0; i < zones.length; i++) {
    if (i === skipIdx) continue;
    const o = zones[i]!;
    if (x > o.left - padX && x < o.right + padX && y > o.top - padY && y < o.bottom + padY) {
      return true;
    }
  }
  return false;
}

/** Shifts a target waypoint cleanly outside ALL restricted No-Fly Zone perimeters along the nearest valid corridor. */
export function findSafePointOutsideNfz(
  x: number,
  y: number,
  zones: NoFlyZoneRect[],
  vw: number,
  vh: number,
  bounds?: PlayableAirspaceBounds
): { x: number; y: number } {
  const minX = bounds?.minX ?? 58;
  const maxX = bounds?.maxX ?? Math.max(58, vw - 58);
  const minY = bounds?.minY ?? 48;
  const maxY = bounds?.maxY ?? Math.max(48, vh - 96);

  const clampedX = Math.max(minX, Math.min(maxX, x));
  const clampedY = Math.max(minY, Math.min(maxY, y));

  if (zones.length === 0) return { x: clampedX, y: clampedY };

  const { padX: hardPadX, padY: hardPadY } = getNfzHardPadding(vw, vh);
  const padX = hardPadX + 10;
  const padY = hardPadY + 10;

  if (!isPointInsideAnyZone(clampedX, clampedY, zones, padX, padY)) {
    return { x: clampedX, y: clampedY };
  }

  // Collect candidate safe points on outer faces & corners of all zones, plus viewport corners
  const candidates: { x: number; y: number }[] = [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: minX, y: maxY },
    { x: maxX, y: maxY },
  ];

  for (const z of zones) {
    const x1 = z.left - padX - 8;
    const y1 = z.top - padY - 8;
    const x2 = z.right + padX + 8;
    const y2 = z.bottom + padY + 8;
    candidates.push(
      { x: clampedX, y: y1 },
      { x: clampedX, y: y2 },
      { x: x1, y: clampedY },
      { x: x2, y: clampedY },
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x1, y: y2 },
      { x: x2, y: y2 }
    );
  }

  let best: { x: number; y: number } | null = null;
  let bestDist = Infinity;

  for (const c of candidates) {
    if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;
    if (isPointInsideAnyZone(c.x, c.y, zones, hardPadX + 2, hardPadY + 2)) continue;
    const d = Math.hypot(c.x - clampedX, c.y - clampedY);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }

  if (best) return best;

  // Fallback if screen is very tight: pick candidate closest to clamped point with least overlap
  return {
    x: clampedX,
    y: minY,
  };
}

/**
 * Autonomous Safe-Path Detour Planner (2D Corner Visibility Graph + Dijkstra):
 * - Validates EVERY segment against ALL visible No-Fly Zones simultaneously (never cuts through a second zone).
 * - Clamps all detour waypoints inside playable viewport bounds (never pins autopilot off-screen).
 * - Places detour waypoints strictly outside the braking apron so autonomous flight stays smooth and alarm-free.
 */
export function planSafeAutonomousStep(
  px: number,
  py: number,
  goalX: number,
  goalY: number,
  zones: NoFlyZoneRect[],
  vw: number,
  vh: number,
  bounds?: PlayableAirspaceBounds
): {
  targetX: number;
  targetY: number;
  detouring: boolean;
  zoneLabel: string | null;
  detourPts: { x: number; y: number }[];
} {
  if (zones.length === 0) {
    return { targetX: goalX, targetY: goalY, detouring: false, zoneLabel: null, detourPts: [] };
  }

  const { padX: hardPadX, padY: hardPadY } = getNfzHardPadding(vw, vh);
  const blockPadX = hardPadX + 6;
  const blockPadY = hardPadY + 6;
  const cornerMargin = 16; // places route outside the hard box & clear of parallel braking

  // Fast path: direct line-of-sight clears every NFZ
  if (!segmentIntersectsAnyZone(px, py, goalX, goalY, zones, blockPadX, blockPadY)) {
    return { targetX: goalX, targetY: goalY, detouring: false, zoneLabel: null, detourPts: [] };
  }

  // Identify label of the first intersected zone for HUD telemetry
  let hitLabel: string | null = zones[0]?.label ?? "MAZAGON DOCK · NAVAL NO-FLY ZONE";
  for (const z of zones) {
    if (
      intersectSegmentBox(
        px,
        py,
        goalX,
        goalY,
        z.left - blockPadX,
        z.top - blockPadY,
        z.right + blockPadX,
        z.bottom + blockPadY
      ).hit
    ) {
      hitLabel = z.label;
      break;
    }
  }

  const minX = bounds?.minX ?? 44;
  const maxX = bounds?.maxX ?? Math.max(44, vw - 44);
  const minY = bounds?.minY ?? 40;
  const maxY = bounds?.maxY ?? Math.max(40, vh - 86);

  // Allow off-screen RTH/portal goals (e.g. goalX = -65 or vw + 65) as the terminal node
  const goalIsOffscreen = goalX < minX || goalX > maxX || goalY < minY || goalY > maxY;
  const safeGoal = goalIsOffscreen
    ? { x: goalX, y: goalY }
    : isPointInsideAnyZone(goalX, goalY, zones, blockPadX, blockPadY)
      ? findSafePointOutsideNfz(goalX, goalY, zones, vw, vh, { minX, maxX, minY, maxY })
      : { x: goalX, y: goalY };

  // Build visibility graph nodes: [0] = start, [1] = safeGoal, [2..] = valid padded corners & corridor entry points
  const nodes: { x: number; y: number }[] = [
    { x: px, y: py },
    { x: safeGoal.x, y: safeGoal.y },
  ];

  const pushNode = (nx: number, ny: number) => {
    const cx = Math.max(minX, Math.min(maxX, nx));
    const cy = Math.max(minY, Math.min(maxY, ny));
    if (isPointInsideAnyZone(cx, cy, zones, hardPadX + 1, hardPadY + 1)) return;
    for (const existing of nodes) {
      if (Math.hypot(existing.x - cx, existing.y - cy) < 8) return;
    }
    nodes.push({ x: cx, y: cy });
  };

  const cPadX = blockPadX + cornerMargin;
  const cPadY = blockPadY + cornerMargin;

  for (const z of zones) {
    const x1 = z.left - cPadX;
    const y1 = z.top - cPadY;
    const x2 = z.right + cPadX;
    const y2 = z.bottom + cPadY;
    // 4 outer corners
    pushNode(x1, y1);
    pushNode(x2, y1);
    pushNode(x1, y2);
    pushNode(x2, y2);
    // Axis-aligned entry/exit projections from start & goal for clean rectilinear clearance
    pushNode(px, y1);
    pushNode(px, y2);
    pushNode(x1, py);
    pushNode(x2, py);
    pushNode(safeGoal.x, y1);
    pushNode(safeGoal.x, y2);
    pushNode(x1, safeGoal.y);
    pushNode(x2, safeGoal.y);
  }
  // Viewport safe corners as escape anchors
  pushNode(minX, minY);
  pushNode(maxX, minY);
  pushNode(minX, maxY);
  pushNode(maxX, maxY);

  const n = nodes.length;
  const dist = new Array<number>(n).fill(Infinity);
  const prev = new Array<number>(n).fill(-1);
  const visited = new Array<boolean>(n).fill(false);
  dist[0] = 0;

  // Use slightly tighter edge check (hardPadX, hardPadY) so perimeter-tangent edges between outer corners pass cleanly
  const edgeClear = (i: number, j: number): boolean => {
    const a = nodes[i]!;
    const b = nodes[j]!;
    return !segmentIntersectsAnyZone(a.x, a.y, b.x, b.y, zones, hardPadX, hardPadY);
  };

  for (let step = 0; step < n; step++) {
    let u = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i]! < bestD) {
        bestD = dist[i]!;
        u = i;
      }
    }
    if (u === -1 || u === 1) break;
    visited[u] = true;

    for (let v = 0; v < n; v++) {
      if (visited[v] || v === u) continue;
      if (!edgeClear(u, v)) continue;
      const w = Math.hypot(nodes[v]!.x - nodes[u]!.x, nodes[v]!.y - nodes[u]!.y);
      if (dist[u]! + w < dist[v]!) {
        dist[v] = dist[u]! + w;
        prev[v] = u;
      }
    }
  }

  if (Number.isFinite(dist[1]!) && prev[1] !== -1) {
    const path: { x: number; y: number }[] = [];
    let cur = 1;
    while (cur !== -1) {
      path.push(nodes[cur]!);
      cur = prev[cur]!;
    }
    path.reverse();

    let nextWp = path[1] ?? safeGoal;
    if (Math.hypot(nextWp.x - px, nextWp.y - py) < 24 && path.length > 2) {
      nextWp = path[2]!;
    }
    return {
      targetX: nextWp.x,
      targetY: nextWp.y,
      detouring: true,
      zoneLabel: hitLabel,
      detourPts: path,
    };
  }

  // Fallback when all corridors to goal are completely blocked (e.g., card spans full width on narrow mobile):
  // Route to the nearest reachable safe node closest to goal instead of driving straight into the NFZ!
  let fallbackIdx = -1;
  let fallbackScore = Infinity;
  for (let i = 2; i < n; i++) {
    if (!Number.isFinite(dist[i]!)) continue;
    const score = Math.hypot(nodes[i]!.x - safeGoal.x, nodes[i]!.y - safeGoal.y);
    if (score < fallbackScore) {
      fallbackScore = score;
      fallbackIdx = i;
    }
  }
  if (fallbackIdx !== -1) {
    const wp = nodes[fallbackIdx]!;
    return {
      targetX: wp.x,
      targetY: wp.y,
      detouring: true,
      zoneLabel: hitLabel,
      detourPts: [{ x: px, y: py }, wp],
    };
  }

  // Last-resort escape toward top safe airspace band
  return {
    targetX: Math.max(minX, Math.min(maxX, px)),
    targetY: minY,
    detouring: true,
    zoneLabel: hitLabel,
    detourPts: [{ x: px, y: py }, { x: Math.max(minX, Math.min(maxX, px)), y: minY }],
  };
}

/**
 * Swept Anti-Tunneling + 3-Pass Hard No-Fly Zone Perimeter Exclusion + Tangent Sliding:
 * - Sweeps segment `(prevX, prevY) -> (state.x, state.y)` so Sport+Boost can NEVER tunnel through thin cards.
 * - Respects active playable viewport bounds so NFZ ejection never fights the Home geofence or triggers accidental page warps.
 * - Uses nearest-point velocity projection for the braking apron so parallel flight along safe corridors NEVER false-brakes.
 * - Returns `scrollNudgeY` if a zoomed/mobile card spans the entire viewport so the caller can gently scroll clear airspace into view.
 */
export function enforceNoFlyZonePerimeter(
  state: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    hoverLocked: boolean;
    hoverLockX: number;
    hoverLockY: number;
    windIx?: number;
    windIy?: number;
  },
  zones: NoFlyZoneRect[],
  inputX: number,
  inputY: number,
  vw: number,
  vh: number,
  dt: number,
  existingDetourPts: { x: number; y: number }[],
  prevX?: number,
  prevY?: number,
  bounds?: PlayableAirspaceBounds
): {
  nfzLabel: string | null;
  nfzZoneId: string | null;
  nfzStage: "clear" | "buffer" | "perimeter";
  pushingInward: boolean;
  exitNormal: { x: number; y: number } | null;
  contactPoint: { x: number; y: number } | null;
  detourPts: { x: number; y: number }[];
  shouldAlert: boolean;
  scrollNudgeY: number;
} {
  let nfzLabel: string | null = null;
  let nfzZoneId: string | null = null;
  let nfzStage: "clear" | "buffer" | "perimeter" = "clear";
  let pushingInward = false;
  let exitNormal: { x: number; y: number } | null = null;
  let contactPoint: { x: number; y: number } | null = null;
  const detourPts = existingDetourPts;
  let shouldAlert = false;
  let scrollNudgeY = 0;

  if (zones.length === 0) {
    return {
      nfzLabel,
      nfzZoneId,
      nfzStage,
      pushingInward,
      exitNormal,
      contactPoint,
      detourPts,
      shouldAlert,
      scrollNudgeY,
    };
  }

  const { padX, padY } = getNfzHardPadding(vw, vh);
  const minX = bounds?.minX ?? 42;
  const maxX = bounds?.maxX ?? Math.max(42, vw - 42);
  const minY = bounds?.minY ?? 22;
  const maxY = bounds?.maxY ?? Math.max(22, vh - 78);

  // Step 0: Swept segment-vs-AABB anti-tunneling check (stops Sport+Boost jumping across thin rows like /about)
  if (
    prevX !== undefined &&
    prevY !== undefined &&
    Math.hypot(state.x - prevX, state.y - prevY) > 6
  ) {
    let earliestT = 2;
    let earliestFace: "left" | "right" | "top" | "bottom" | null = null;
    let earliestZone: NoFlyZoneRect | null = null;

    for (const z of zones) {
      const x1 = z.left - padX;
      const y1 = z.top - padY;
      const x2 = z.right + padX;
      const y2 = z.bottom + padY;
      const startInside = prevX > x1 && prevX < x2 && prevY > y1 && prevY < y2;
      if (startInside) continue;
      const res = intersectSegmentBox(prevX, prevY, state.x, state.y, x1, y1, x2, y2);
      if (res.hit && res.t0 >= 0 && res.t0 <= 1 && res.t0 < earliestT && res.face) {
        earliestT = res.t0;
        earliestFace = res.face;
        earliestZone = z;
      }
    }

    if (earliestZone && earliestFace) {
      const x1 = earliestZone.left - padX;
      const y1 = earliestZone.top - padY;
      const x2 = earliestZone.right + padX;
      const y2 = earliestZone.bottom + padY;
      nfzLabel = earliestZone.label;
      nfzZoneId = earliestZone.id ?? earliestZone.label;
      nfzStage = "perimeter";
      shouldAlert = true;

      if (earliestFace === "top") {
        state.y = y1;
        if (state.vy > 0) state.vy = -24;
        exitNormal = { x: 0, y: -1 };
        if (inputY > 0.1) pushingInward = true;
      } else if (earliestFace === "bottom") {
        state.y = y2;
        if (state.vy < 0) state.vy = 24;
        exitNormal = { x: 0, y: 1 };
        if (inputY < -0.1) pushingInward = true;
      } else if (earliestFace === "left") {
        state.x = x1;
        if (state.vx > 0) state.vx = -24;
        exitNormal = { x: -1, y: 0 };
        if (inputX > 0.1) pushingInward = true;
      } else if (earliestFace === "right") {
        state.x = x2;
        if (state.vx < 0) state.vx = 24;
        exitNormal = { x: 1, y: 0 };
        if (inputX < -0.1) pushingInward = true;
      }
      contactPoint = {
        x: Math.max(earliestZone.left, Math.min(state.x, earliestZone.right)),
        y: Math.max(earliestZone.top, Math.min(state.y, earliestZone.bottom)),
      };
      if (state.windIx !== undefined) state.windIx *= 0.35;
      if (state.windIy !== undefined) state.windIy *= 0.35;
    }
  }

  // Step 1: 3-pass hard exclusion + connected-seam union fallback + nearest-point outer advisory buffer
  const apron = 44;

  for (let pass = 0; pass < 3; pass++) {
    for (let zi = 0; zi < zones.length; zi++) {
      const z = zones[zi]!;
      const x1 = z.left - padX;
      const y1 = z.top - padY;
      const x2 = z.right + padX;
      const y2 = z.bottom + padY;
      const ax1 = x1 - apron;
      const ay1 = y1 - apron;
      const ax2 = x2 + apron;
      const ay2 = y2 + apron;

      if (state.x <= ax1 || state.x >= ax2 || state.y <= ay1 || state.y >= ay2) continue;

      // Consider touching within <= 2.5px of hard perimeter while pressing inward as active perimeter interlock
      const nearWallMargin = 2.5;
      const insideHard = state.x > x1 && state.x < x2 && state.y > y1 && state.y < y2;
      const touchingWall =
        !insideHard &&
        state.x >= x1 - nearWallMargin &&
        state.x <= x2 + nearWallMargin &&
        state.y >= y1 - nearWallMargin &&
        state.y <= y2 + nearWallMargin &&
        ((state.y <= y1 + 0.5 && inputY > 0.15) ||
          (state.y >= y2 - 0.5 && inputY < -0.15) ||
          (state.x <= x1 + 0.5 && inputX > 0.15) ||
          (state.x >= x2 - 0.5 && inputX < -0.15));

      if (insideHard || touchingWall) {
        nfzLabel = z.label;
        nfzZoneId = z.id ?? z.label;
        nfzStage = "perimeter";
        contactPoint = {
          x: Math.max(z.left, Math.min(state.x, z.right)),
          y: Math.max(z.top, Math.min(state.y, z.bottom)),
        };

        const rawDT = Math.abs(state.y - y1);
        const rawDB = Math.abs(y2 - state.y);
        const rawDL = Math.abs(state.x - x1);
        const rawDR = Math.abs(x2 - state.x);

        // Disqualify exit faces that violate playable bounds OR land inside an adjacent NFZ box
        const dT =
          y1 >= minY && !isPointInsideAnyZone(state.x, y1, zones, padX, padY, zi)
            ? rawDT
            : Infinity;
        const dB =
          y2 <= maxY && !isPointInsideAnyZone(state.x, y2, zones, padX, padY, zi)
            ? rawDB
            : Infinity;
        const dL =
          x1 >= minX && !isPointInsideAnyZone(x1, state.y, zones, padX, padY, zi)
            ? rawDL
            : Infinity;
        const dR =
          x2 <= maxX && !isPointInsideAnyZone(x2, state.y, zones, padX, padY, zi)
            ? rawDR
            : Infinity;

        const minD = Math.min(dT, dB, dL, dR);

        if (Number.isFinite(minD)) {
          if (minD === dT) {
            state.y = y1;
            if (state.vy > 0) state.vy = -24;
            exitNormal = { x: 0, y: -1 };
            if (inputY > 0.15) pushingInward = true;
            const goRight =
              inputX !== 0 ? inputX > 0 : Math.abs(state.x - x2) < Math.abs(state.x - x1);
            if (inputY > 0.1 || Math.abs(state.vx) > 20) {
              state.vx += (goRight ? 1 : -1) * 340 * dt;
            }
          } else if (minD === dB) {
            state.y = y2;
            if (state.vy < 0) state.vy = 24;
            exitNormal = { x: 0, y: 1 };
            if (inputY < -0.15) pushingInward = true;
            const goRight =
              inputX !== 0 ? inputX > 0 : Math.abs(state.x - x2) < Math.abs(state.x - x1);
            if (inputY < -0.1 || Math.abs(state.vx) > 20) {
              state.vx += (goRight ? 1 : -1) * 340 * dt;
            }
          } else if (minD === dL) {
            state.x = x1;
            if (state.vx > 0) state.vx = -24;
            exitNormal = { x: -1, y: 0 };
            if (inputX > 0.15) pushingInward = true;
            const goUp = inputY !== 0 ? inputY < 0 : y1 >= minY + 12;
            if (inputX > 0.1 || Math.abs(state.vy) > 20) {
              state.vy += (goUp ? -1 : 1) * 340 * dt;
            }
          } else {
            state.x = x2;
            if (state.vx < 0) state.vx = 24;
            exitNormal = { x: 1, y: 0 };
            if (inputX < -0.15) pushingInward = true;
            const goUp = inputY !== 0 ? inputY < 0 : y1 >= minY + 12;
            if (inputX < -0.1 || Math.abs(state.vy) > 20) {
              state.vy += (goUp ? -1 : 1) * 340 * dt;
            }
          }
        } else {
          // Connected-zone or full-viewport fallback: find the nearest valid point strictly outside ALL zones
          const safeExit = findSafePointOutsideNfz(state.x, state.y, zones, vw, vh, {
            minX,
            maxX,
            minY,
            maxY,
          });
          const stillInside = isPointInsideAnyZone(safeExit.x, safeExit.y, zones, padX, padY);
          if (!stillInside) {
            const edx = safeExit.x - state.x;
            const edy = safeExit.y - state.y;
            const ed = Math.max(1, Math.hypot(edx, edy));
            exitNormal = { x: edx / ed, y: edy / ed };
            state.x = safeExit.x;
            state.y = safeExit.y;
            state.vx *= 0.25;
            state.vy *= 0.25;
          } else {
            // Card genuinely covers the entire viewport vertically/horizontally (e.g. mobile / extreme zoom):
            // Request a gentle page scroll so clear airspace opens up instead of pinning inside the card!
            const distTopOut = Math.abs(y1 - minY);
            const distBotOut = Math.abs(y2 - maxY);
            scrollNudgeY =
              distTopOut <= distBotOut
                ? -Math.min(18, Math.max(6, distTopOut * 0.25))
                : Math.min(18, Math.max(6, distBotOut * 0.25));
            exitNormal = { x: 0, y: distTopOut <= distBotOut ? -1 : 1 };
            state.y = distTopOut <= distBotOut ? minY : maxY;
            state.vy = 0;
          }
          pushingInward = true;
        }

        if (state.windIx !== undefined) state.windIx *= 0.2;
        if (state.windIy !== undefined) state.windIy *= 0.2;
        if (state.hoverLocked) {
          state.hoverLockX = state.x;
          state.hoverLockY = state.y;
        }
        if (insideHard || pushingInward) shouldAlert = true;
      } else if (pass === 0) {
        // Stage 1 Outer Naval Buffer: use NEAREST point on box (zero false brakes when flying strictly parallel!)
        const nearX = Math.max(x1, Math.min(state.x, x2));
        const nearY = Math.max(y1, Math.min(state.y, y2));
        const nx = nearX - state.x;
        const ny = nearY - state.y;
        const nDist = Math.hypot(nx, ny);
        if (nDist > 0.5) {
          const ux = nx / nDist;
          const uy = ny / nDist;
          const towardSpeed = state.vx * ux + state.vy * uy;
          const towardStick = inputX * ux + inputY * uy;
          if (towardSpeed > 22 || towardStick > 0.25) {
            nfzLabel = z.label;
            if (!nfzZoneId) nfzZoneId = z.id ?? z.label;
            if (nfzStage === "clear") nfzStage = "buffer";
            contactPoint = {
              x: Math.max(z.left, Math.min(state.x, z.right)),
              y: Math.max(z.top, Math.min(state.y, z.bottom)),
            };
            // Progressive buffer speed cap (slows down smoothly as drone nears the boundary)
            const prox = Math.max(0, Math.min(1, 1 - nDist / apron));
            const maxInward = 240 - prox * 155;
            if (towardSpeed > maxInward) {
              const trim = (towardSpeed - maxInward) * Math.min(1, dt * 12);
              state.vx -= ux * trim;
              state.vy -= uy * trim;
            }
            if (towardSpeed > 135) {
              shouldAlert = true;
            }
          }
        }
      }
    }
  }

  return {
    nfzLabel,
    nfzZoneId,
    nfzStage,
    pushingInward,
    exitNormal,
    contactPoint,
    detourPts,
    shouldAlert,
    scrollNudgeY,
  };
}

/**
 * Draws an ultra-subtle HiDPI-crisp perimeter cue for DISCOVERED/CAPTURED restricted zones:
 * - Undiscovered zones remain stealthy (never highlighted before the user finds & photographs them!).
 * - Captured zones (or all zones once M1 is unlocked) show a whisper-thin 1px dashed hairline + 7px ticks.
 */
export function drawNoFlyZonesOnCanvas(
  ctx: CanvasRenderingContext2D,
  zones: NoFlyZoneRect[],
  px: number,
  py: number,
  sec: number,
  isDark: boolean,
  contactPoint?: { x: number; y: number } | null,
  intrusionRatio = 0,
  detectRangePx = 140,
  revealedZoneIds?: readonly string[] | null,
  revealAll = false
): void {
  const rgb = isDark ? "248, 113, 113" : "220, 38, 38";
  const borderBoost = (isDark ? 0.5 : 0.62) + intrusionRatio * 0.25;
  const tickBoost = (isDark ? 0.76 : 0.88) + intrusionRatio * 0.12;
  let anyRevealed = false;

  for (let i = 0; i < zones.length; i++) {
    const z = zones[i]!;
    const zKey = z.id ?? z.label;
    if (!revealAll && (!revealedZoneIds || !revealedZoneIds.includes(zKey))) {
      continue;
    }
    anyRevealed = true;
    const bx = Math.round(z.left - 2) + 0.5;
    const by = Math.round(z.top - 2) + 0.5;
    const bw = Math.round(z.right - z.left + 4);
    const bh = Math.round(z.bottom - z.top + 4);
    const nearX = Math.max(bx, Math.min(px, bx + bw));
    const nearY = Math.max(by, Math.min(py, by + bh));
    const distToZone = Math.hypot(px - nearX, py - nearY);
    if (distToZone > detectRangePx) continue;

    // Suppress doubled vertical interior seam between adjacent touching cards (e.g. Experience 01 HEAD + Inspector)
    let touchesRight = false;
    let touchesLeft = false;
    for (let j = 0; j < zones.length; j++) {
      if (j === i) continue;
      const o = zones[j]!;
      const yOverlap = Math.min(z.bottom, o.bottom) - Math.max(z.top, o.top) > 12;
      if (!yOverlap) continue;
      if (Math.abs(z.right - o.left) <= 8) touchesRight = true;
      if (Math.abs(z.left - o.right) <= 8) touchesLeft = true;
    }

    const proximity = Math.max(0, Math.min(1, 1 - distToZone / detectRangePx));
    const pulse = 0.8 + Math.sin(sec * 4.5) * 0.2;

    ctx.save();
    // Ultra-subtle 1px dashed red perimeter hairline (never obscures content)
    ctx.strokeStyle = `rgba(${rgb}, ${(proximity * borderBoost * pulse).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    // Top edge
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + bw, by);
    // Bottom edge
    ctx.moveTo(bx, by + bh);
    ctx.lineTo(bx + bw, by + bh);
    // Left edge (skip if shared seam)
    if (!touchesLeft) {
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, by + bh);
    }
    // Right edge (skip if shared seam)
    if (!touchesRight) {
      ctx.moveTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + bh);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp minimalist 7px outer corner registration ticks
    const tk = 7;
    ctx.strokeStyle = `rgba(${rgb}, ${(proximity * tickBoost).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (!touchesLeft) {
      ctx.moveTo(bx, by + tk);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + tk, by);
      ctx.moveTo(bx, by + bh - tk);
      ctx.lineTo(bx, by + bh);
      ctx.lineTo(bx + tk, by + bh);
    }
    if (!touchesRight) {
      ctx.moveTo(bx + bw - tk, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + tk);
      ctx.moveTo(bx + bw - tk, by + bh);
      ctx.lineTo(bx + bw, by + bh);
      ctx.lineTo(bx + bw, by + bh - tk);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Subtle 22px RF deflection wave arc ONLY at exact active perimeter contact point for mapped zones
  if (contactPoint && intrusionRatio > 0 && (revealAll || anyRevealed)) {
    const angle = Math.atan2(py - contactPoint.y, px - contactPoint.x);
    const radius = 14 + (sec * 24) % 14;
    const alpha = Math.max(0.22, Math.min(0.65, (0.35 + intrusionRatio * 0.35) * (1 - (radius - 14) / 14)));
    ctx.save();
    ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(contactPoint.x, contactPoint.y, radius, angle - 0.55, angle + 0.55);
    ctx.stroke();
    ctx.restore();
  }
}
