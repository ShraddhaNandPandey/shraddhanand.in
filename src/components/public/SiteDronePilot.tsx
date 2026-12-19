"use client";

import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DroneFlightDeck } from "@/components/public/DroneFlightDeck";
import {
  HeroWirelessChargingPad,
  TacticalDroneSvg,
} from "@/components/public/DroneHardware";
import { DroneAudioEngine, type SpatialCoords3D } from "@/lib/drone-audio";
import {
  computeChargeWatts,
  computeViewportDroneScale,
  evaluateReconPhotoCapture,
  MILESTONE_NFZ_REQUIRED_COUNT,
  MILESTONE_STORAGE_KEY,
  normalizeSectorKey,
  SITE_SECTORS,
  type ActiveDirState,
  type AvionicsTelemetry,
  type DownwashParticle,
  type DronePhase,
  type FlightMode,
  type LockedTarget,
  type ScannerBeamMode,
  type SectorTarget,
  type StickVector,
  type WindPreset,
  type WindStreak,
} from "@/lib/drone-constants";
import {
  stepDroneFlightFrame,
  type FlightLoopTimers,
} from "@/lib/drone-flight-loop";
import {
  findSafePointOutsideNfz,
  getVisibleNoFlyZones,
  type NfzStage,
  type NoFlyZoneRect,
} from "@/lib/drone-nfz";
import { initWindStreaks } from "@/lib/drone-wind";
import { cn } from "@/lib/utils";

/* ============================================================================
 * Main Persistent Site-Wide Advanced UAV Recon Drone + Wireless Charging Dock
 * ============================================================================ */
export function SiteDronePilot() {
  const pathname = usePathname();
  const router = useRouter();

  const isReadingArticle =
    pathname.startsWith("/learning/") && pathname !== "/learning";
  const isLearningHub = pathname === "/learning";
  const isRocketFlightRoute = pathname === "/flight" || pathname.startsWith("/flight/");
  const isDroneSuppressedRoute = isReadingArticle || isRocketFlightRoute;

  const [phase, setPhase] = useState<DronePhase>("docked");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [viewportDroneScale, setViewportDroneScale] = useState(1);
  const [rthReason, setRthReason] = useState<"manual" | "low_battery">("manual");
  const [flightMode, setFlightMode] = useState<FlightMode>("norm");
  const [windPreset, setWindPreset] = useState<WindPreset>("breeze");
  const [muted, setMuted] = useState(false);
  const [hudMinimized, setHudMinimized] = useState(false);
  const [autoEnterOnHover, setAutoEnterOnHover] = useState(false);
  const [warpFlash, setWarpFlash] = useState(false);
  const [cameraFlash, setCameraFlash] = useState(false);
  const [lockedTarget, setLockedTarget] = useState<LockedTarget | null>(null);
  const [hoverChargePct, setHoverChargePct] = useState(0);
  const [autoFlyLabel, setAutoFlyLabel] = useState<string | null>(null);
  const [reconFeedback, setReconFeedback] = useState<{
    key: string;
    tone: "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [activeDirs, setActiveDirs] = useState<ActiveDirState>({
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
  });
  const [heroPadHost, setHeroPadHost] = useState<HTMLElement | null>(null);
  const [telemetry, setTelemetry] = useState<AvionicsTelemetry>({
    speedMs: 0,
    throttlePct: 0,
    rpm: 0,
    motorPct: [0, 0, 0, 0],
    rollDeg: 0,
    altitudeM: 0,
    batteryPct: 90, // Starts at 90% on first arrival -> wirelessly charges smoothly to 100%!
    batteryVolts: 24.8,
    chargeWatts: 38,
    heading: 0,
    windKnots: 9.5,
    windAngleDeg: 18,
    gusting: false,
    geofence: false,
    nfzAlert: null,
    nfzStage: "clear",
    nfzRetreatSec: 0,
    nfzZoneCaptured: false,
    edgePortal: null,
    rthTargetLabel: "Charging Pad",
    armingStage: "spool",
    touchdownStage: "descend",
    summonSectorPath: null,
    summonSectorLabel: null,
    summonEtaSec: 0,
    summonDistanceM: 0,
    summonReason: "pad_summon",
    summonOriginLabel: "Home Pad",
    boosting: false,
    padInRange: false,
    nfzReconUnlocked: false,
    reconCapturedCount: 0,
    reconRequiredCount: MILESTONE_NFZ_REQUIRED_COUNT,
  });
  const [visitedSectors, setVisitedSectors] = useState<string[]>(() => {
    const key = normalizeSectorKey(pathname);
    return key ? [key] : [];
  });

  // High-frequency 60fps DOM + Dock + Canvas + 4-Blade + Gimbal + Shadow + Audio refs
  const dockRef = useRef<HTMLDivElement | null>(null);
  const droneWrapRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const gimbalRef = useRef<SVGGElement | null>(null);
  const lensRef = useRef<SVGCircleElement | null>(null);
  const scanPolyRef = useRef<SVGPolygonElement | null>(null);
  const downwashRingRef = useRef<SVGEllipseElement | null>(null);
  const bladeRefs = useRef<(SVGLineElement | null)[]>([null, null, null, null]);
  const discRefs = useRef<(SVGGElement | null)[]>([null, null, null, null]);
  const tipArcRefs = useRef<(SVGGElement | null)[]>([null, null, null, null]);
  const windCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<DroneAudioEngine | null>(null);

  const phaseRef = useRef<DronePhase>("docked");
  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const physicsRef = useRef({
    x: 420,
    y: 260,
    vx: 0,
    vy: 0,
    throttle: 0, // 0..1 pilot horizontal/boost stick effort
    collectiveThrottle: 0, // Real physical collective lift throttle (~0.46 hover, 0.24..1.0 in flight)
    rollEffort: 0,
    vertEffort: 0,
    tilt: 0,
    pitch: 0,
    yaw: 0,
    altitude: 0,
    spoolFactor: 0,
    batteryPct: 90, // Starts at 90% on first visit (persisted in localStorage!)
    rotorPhases: [0, 1.2, 2.5, 3.8],
    heading: 0,
    armingStartedAt: 0,
    armingStartY: 260,
    armingStage: "spool" as "spool" | "liftoff",
    phaseElapsedMs: 0,
    rthPageElapsedMs: 0,
    summonStartedAt: 0,
    summonFrom: "left" as "left" | "right" | "top",
    summonReason: "pad_summon" as "pad_summon" | "follow_me",
    summonOriginLabel: "Home Pad",
    summonStartSector: 0,
    summonDestSector: 0,
    droneWorldSector: 0,
    summonSectorsAway: 0,
    summonTransitMs: 0,
    summonEnteredViewport: false,
    summonVirtualSectorIdx: 0,
    summonEtaSec: 0,
    summonDistanceM: 0,
    summonTargetX: 520,
    summonTargetY: 260,
    prevSpatialDist: 2.4,
    rthStartedAt: 0,
    rthNavPendingTo: null as string | null,
    rthNavTriggeredAt: 0,
    rthHomeArrivedAt: 0,
    rthScrolledHome: false,
    rthNextLabel: "Charging Pad",
    touchdownStartedAt: 0,
    touchdownDisarmed: false,
    touchdownStartX: 0,
    touchdownStartY: 0,
    touchdownStartVx: 0,
    touchdownStartVy: 0,
    touchdownStartAlt: 8.5,
    touchdownGlideMs: 680,
    touchdownStage: "descend" as "descend" | "disarm",
    // True PX4 PID GPS Hover Lock + Integral Wind Compensator
    hoverLocked: false,
    hoverLockX: 420,
    hoverLockY: 260,
    windIx: 0,
    windIy: 0,
    geofence: false,
    nfzAlert: null as string | null,
    nfzStage: "clear" as NfzStage,
    nfzPushMs: 0,
    nfzRetreatSec: 0,
    nfzContactPoint: null as { x: number; y: number } | null,
    nfzBraceX: 0,
    nfzRetreatUntil: 0,
    nfzRetreatVx: 0,
    nfzRetreatVy: 0,
    edgePortal: null as { side: "left" | "right"; label: string } | null,
    borderCooldownUntil: 0,
    padDwellMs: 0,
    padInRange: false,
    nfzZoneId: null as string | null,
    nfzZoneCaptured: false,
    nfzReconUnlocked: false,
    reconCapturedIds: [] as string[],
    trail: [] as { x: number; y: number }[],
  });

  const keyControlsRef = useRef<ActiveDirState>({
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
  });
  const padControlsRef = useRef<ActiveDirState>({
    up: false,
    down: false,
    left: false,
    right: false,
    boost: false,
  });
  const stickRef = useRef<StickVector>({ x: 0, y: 0, active: false });

  const autopilotRef = useRef<{
    targetX: number;
    targetY: number;
    href: string;
    label: string;
    startedAt: number;
    elapsedMs: number;
  } | null>(null);

  const lockedTargetRef = useRef<LockedTarget | null>(null);
  const hoverChargeRef = useRef<{
    targetEl: HTMLElement | null;
    engagedEl: HTMLElement | null;
    ms: number;
  }>({
    targetEl: null,
    engagedEl: null,
    ms: 0,
  });

  const nfzCacheRef = useRef<{
    zones: NoFlyZoneRect[];
    updatedAt: number;
    path: string;
  }>({
    zones: [],
    updatedAt: 0,
    path: "",
  });
  const reconFeedbackTimerRef = useRef<number | null>(null);
  const cameraFlashTimerRef = useRef<number | null>(null);
  const dockCacheRef = useRef<{
    x: number;
    y: number;
    found: boolean;
    updatedAt: number;
    path: string;
  }>({ x: 600, y: 400, found: false, updatedAt: 0, path: "" });
  const reducedMotionRef = useRef(false);
  const activePadPointersRef = useRef<Map<number, keyof ActiveDirState>>(new Map());
  const followMeTimerRef = useRef<number | null>(null);

  const windStreaksRef = useRef<WindStreak[]>([]);
  const downwashRef = useRef<DownwashParticle[]>([]);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false });

  // Respect OS prefers-reduced-motion, sync responsive drone scaling, and auto-minimize
  // Flight Deck on compact/short screens (minimized bar keeps the 360° stick + boost reachable).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const timers: number[] = [];
    const syncViewportScale = () => {
      const next = computeViewportDroneScale(window.innerWidth, window.innerHeight);
      setViewportDroneScale((prev) => (Math.abs(prev - next) < 0.005 ? prev : next));
    };
    timers.push(
      window.setTimeout(() => {
        syncViewportScale();
        if (window.innerWidth < 640 || window.innerHeight < 540) {
          setHudMinimized(true);
        }
      }, 0)
    );
    window.addEventListener("resize", syncViewportScale, { passive: true });

    if (typeof window.matchMedia === "function") {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      reducedMotionRef.current = mq.matches;
      timers.push(window.setTimeout(() => setReducedMotion(mq.matches), 0));
      const onChange = (e: MediaQueryListEvent) => {
        reducedMotionRef.current = e.matches;
        setReducedMotion(e.matches);
      };
      mq.addEventListener("change", onChange);
      return () => {
        timers.forEach((id) => window.clearTimeout(id));
        window.removeEventListener("resize", syncViewportScale);
        mq.removeEventListener("change", onChange);
      };
    }
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("resize", syncViewportScale);
    };
  }, []);

  const flightModeRef = useRef<FlightMode>(flightMode);
  useEffect(() => {
    flightModeRef.current = flightMode;
  }, [flightMode]);

  const windPresetRef = useRef<WindPreset>(windPreset);
  useEffect(() => {
    windPresetRef.current = windPreset;
  }, [windPreset]);

  const autoEnterRef = useRef(autoEnterOnHover);
  useEffect(() => {
    autoEnterRef.current = autoEnterOnHover;
  }, [autoEnterOnHover]);

  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  const pathnameRef = useRef(pathname);
  const prevPathForFollowRef = useRef(pathname);
  const droneInitiatedNavsRef = useRef<Map<string, number>>(new Map());

  const recordDroneNav = useCallback((to: string) => {
    const clean = to.split(/[?#]/)[0] || "/";
    const now = performance.now();
    droneInitiatedNavsRef.current.set(clean, now);
    const sector = normalizeSectorKey(clean);
    if (sector && sector !== "/") {
      droneInitiatedNavsRef.current.set(sector, now);
    }
  }, []);

  const consumeDroneNav = useCallback((targetPath: string): boolean => {
    const now = performance.now();
    const map = droneInitiatedNavsRef.current;
    for (const [k, ts] of map.entries()) {
      if (now - ts > 5000) map.delete(k);
    }
    const clean = targetPath.split(/[?#]/)[0] || "/";
    if (map.has(clean)) {
      map.delete(clean);
      return true;
    }
    const sector = normalizeSectorKey(clean);
    if (sector && sector !== "/" && map.has(sector)) {
      map.delete(sector);
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    pathnameRef.current = pathname;
    nfzCacheRef.current.updatedAt = 0;
    dockCacheRef.current.updatedAt = 0;
  }, [pathname]);

  // Auto Follow-Me Catch-Up + Route-Change State-Machine Safety:
  // - Cleans up active states if user manually navigates away during arming/touchdown/RTH or enters /flight.
  // - Runs a post-mount NFZ clearance check after edge-portal crossings so the drone never spawns inside Mazagon Dock.
  // - Physically chases the user across sectors when airborne and they click another page.
  useEffect(() => {
    const prevPath = prevPathForFollowRef.current;
    prevPathForFollowRef.current = pathname;
    if (prevPath === pathname || typeof window === "undefined") return;

    if (followMeTimerRef.current !== null) {
      window.clearTimeout(followMeTimerRef.current);
      followMeTimerRef.current = null;
    }

    const curPhase = phaseRef.current;
    const p = physicsRef.current;

    // Entering /flight (RocketFlightExperience) — yield controls and dock cleanly so arrow keys & HUD never conflict
    if (pathname === "/flight" || pathname.startsWith("/flight/")) {
      if (curPhase !== "docked") {
        audioRef.current?.stop();
        autopilotRef.current = null;
        lockedTargetRef.current = null;
        phaseRef.current = "docked";
        followMeTimerRef.current = window.setTimeout(() => {
          followMeTimerRef.current = null;
          if (phaseRef.current !== "docked") return;
          setPhase("docked");
          setLockedTarget(null);
          setAutoFlyLabel(null);
          setHoverChargePct(0);
        }, 0);
      }
      return;
    }

    // If user manually navigated away from "/" while arming or touching down, don't trap/land in mid-air!
    if (curPhase === "touchdown" && pathname !== "/") {
      audioRef.current?.stop();
      phaseRef.current = "docked";
      followMeTimerRef.current = window.setTimeout(() => {
        followMeTimerRef.current = null;
        if (phaseRef.current !== "docked") return;
        setPhase("docked");
      }, 0);
      return;
    }

    if (curPhase === "rth_transit") {
      // If user clicked Back or navigated manually to a different route while RTH was waiting on a swap,
      // cancel the stale pending push so RTH doesn't hijack the user 3.2s later!
      if (
        p.rthNavPendingTo !== null &&
        pathname !== p.rthNavPendingTo &&
        normalizeSectorKey(pathname) !== p.rthNavPendingTo
      ) {
        p.rthNavPendingTo = null;
        p.rthNavTriggeredAt = 0;
        p.rthPageElapsedMs = 0;
      }
      return;
    }

    if (curPhase !== "flying" && curPhase !== "summoning" && curPhase !== "arming") return;

    // Ignore navigations triggered by the drone itself (edge border crossings, autopilot, target engage)
    if (consumeDroneNav(pathname)) {
      const nextKey = normalizeSectorKey(pathname);
      const nextIdx = nextKey ? SITE_SECTORS.findIndex((s) => s.path === nextKey) : -1;
      if (nextIdx !== -1) p.droneWorldSector = nextIdx;
      // Ensure post-portal spawn position clears any NFZ once the new page DOM commits!
      const clearAfterSwap = () => {
        const vwNow = window.innerWidth;
        const vhNow = window.innerHeight;
        const zonesNow = getVisibleNoFlyZones(vwNow, vhNow);
        nfzCacheRef.current = {
          zones: zonesNow,
          updatedAt: performance.now(),
          path: pathname,
        };
        if (zonesNow.length > 0 && phaseRef.current === "flying") {
          const safe = findSafePointOutsideNfz(p.x, p.y, zonesNow, vwNow, vhNow);
          p.x = safe.x;
          p.y = safe.y;
          p.hoverLockX = safe.x;
          p.hoverLockY = safe.y;
        }
      };
      const rafCheck = window.requestAnimationFrame(clearAfterSwap);
      const lateCheck = window.setTimeout(clearAfterSwap, 110);
      return () => {
        window.cancelAnimationFrame(rafCheck);
        window.clearTimeout(lateCheck);
      };
    }

    const nextKey = normalizeSectorKey(pathname);
    const prevKey = normalizeSectorKey(prevPath);
    const nextIdx = nextKey ? SITE_SECTORS.findIndex((s) => s.path === nextKey) : -1;
    const prevIdx = prevKey ? SITE_SECTORS.findIndex((s) => s.path === prevKey) : -1;
    if (nextIdx === -1) return;

    // Start chase from the drone's true physical sector (live mid-air sector if already chasing!)
    const startSector =
      curPhase === "summoning" && !p.summonEnteredViewport
        ? p.droneWorldSector
        : prevIdx !== -1
          ? prevIdx
          : nextIdx;

    const delta = nextIdx - startSector;
    if (Math.abs(delta) < 0.05) {
      // Sub-route within the same sector (e.g. /projects -> /projects/slug): stay hovering smoothly with user
      p.droneWorldSector = nextIdx;
      if (curPhase === "arming") {
        phaseRef.current = "flying";
        followMeTimerRef.current = window.setTimeout(() => {
          followMeTimerRef.current = null;
          if (phaseRef.current === "flying") setPhase("flying");
        }, 0);
      }
      return;
    }

    const now = performance.now();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sectorsAway = Math.abs(delta);
    const fromSide: "left" | "right" = delta > 0 ? "left" : "right";
    const originIdx = Math.max(0, Math.min(SITE_SECTORS.length - 1, Math.round(startSector)));
    const originLabel = SITE_SECTORS[originIdx]?.label ?? "Previous Sector";

    // Real catch-up flight time (already airborne -> zero arming pause! ~0.9s per sector)
    const transitMs = sectorsAway < 0.45 ? 160 : Math.round(sectorsAway * 900);
    const marginX = Math.min(120, Math.round(vw * 0.22));
    const minY = 92;
    const maxY = Math.max(minY, vh - Math.min(240, Math.round(vh * 0.42)));
    const arrivalX =
      fromSide === "left"
        ? Math.max(marginX, Math.min(vw - marginX, vw * 0.54))
        : Math.max(marginX, Math.min(vw - marginX, vw * 0.46));
    const arrivalY = Math.max(minY, Math.min(maxY, vh * 0.34));

    // Immediately tuck drone off-screen on the chase side so it never teleports for even 1 frame!
    p.x = fromSide === "left" ? -180 : vw + 180;
    p.y = Math.max(115, vh * 0.3);
    p.vx = fromSide === "left" ? 940 : -940;
    p.vy = 0;
    p.tilt = fromSide === "left" ? 24 : -24;
    p.pitch = 0;
    p.hoverLocked = false;
    p.trail = [];
    p.phaseElapsedMs = 0;
    p.summonStartedAt = now;
    p.summonFrom = fromSide;
    p.summonReason = "follow_me";
    p.summonOriginLabel = originLabel;
    p.summonStartSector = startSector;
    p.summonDestSector = nextIdx;
    p.droneWorldSector = startSector;
    p.summonSectorsAway = sectorsAway;
    p.summonTransitMs = transitMs;
    p.summonEnteredViewport = false;
    p.summonVirtualSectorIdx = originIdx;
    p.summonEtaSec = transitMs / 1000;
    p.summonDistanceM = Math.max(10, Math.round(sectorsAway * 65));
    p.summonTargetX = arrivalX;
    p.summonTargetY = arrivalY;
    p.borderCooldownUntil = now + transitMs + 1600;

    autopilotRef.current = null;
    lockedTargetRef.current = null;
    hoverChargeRef.current = { targetEl: null, engagedEl: null, ms: 0 };
    phaseRef.current = "summoning";

    followMeTimerRef.current = window.setTimeout(() => {
      followMeTimerRef.current = null;
      if (phaseRef.current !== "summoning") return;
      setPhase("summoning");
      setLockedTarget(null);
      setAutoFlyLabel(null);
      setHoverChargePct(0);
    }, 0);
    return () => {
      if (followMeTimerRef.current !== null) {
        window.clearTimeout(followMeTimerRef.current);
        followMeTimerRef.current = null;
      }
    };
  }, [pathname, consumeDroneNav]);

  // Discover the Hero #drone-charging-station portal host reliably even after slow async RSC navigations!
  useEffect(() => {
    if (typeof document === "undefined") return;
    const locateHost = () => {
      const el = document.getElementById("drone-charging-station");
      setHeroPadHost((prev) => (prev === el ? prev : el));
      return Boolean(el);
    };
    const foundNow = locateHost();
    const raf = window.requestAnimationFrame(locateHost);
    if (pathname !== "/" || foundNow) {
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = new MutationObserver(() => {
      if (locateHost()) {
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [pathname]);

  /** Measures (with 80ms cache + Home-only fast-path) the viewport center of the 2-coil Hero Charging Pad! */
  const getDockPadCenter = useCallback((forceMeasure = false) => {
    const curPath = pathnameRef.current;
    const now = typeof performance !== "undefined" ? performance.now() : 0;

    if (curPath !== "/") {
      if (typeof window !== "undefined") {
        return { x: window.innerWidth * 0.56, y: window.innerHeight * 0.44, found: false };
      }
      return { x: 600, y: 400, found: false };
    }

    const cache = dockCacheRef.current;
    if (!forceMeasure && cache.path === "/" && now - cache.updatedAt < 80) {
      return { x: cache.x, y: cache.y, found: cache.found };
    }

    if (typeof document !== "undefined") {
      const padEl = dockRef.current?.isConnected
        ? dockRef.current
        : document.getElementById("drone-charging-station");
      if (padEl && padEl.isConnected) {
        const rect = padEl.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) {
          const btnRect = padEl.querySelector("button")?.getBoundingClientRect() ?? rect;
          const result = {
            x: btnRect.left + btnRect.width / 2,
            y: btnRect.top + btnRect.height / 2,
            found: true,
          };
          dockCacheRef.current = { ...result, updatedAt: now, path: "/" };
          return result;
        }
      }
    }
    const fallback =
      typeof window !== "undefined"
        ? { x: window.innerWidth * 0.56, y: window.innerHeight * 0.44, found: false }
        : { x: 600, y: 400, found: false };
    dockCacheRef.current = { ...fallback, updatedAt: now, path: "/" };
    return fallback;
  }, []);

  const syncDirHighlight = useCallback(() => {
    const k = keyControlsRef.current;
    const p = padControlsRef.current;
    const next: ActiveDirState = {
      up: k.up || p.up,
      down: k.down || p.down,
      left: k.left || p.left,
      right: k.right || p.right,
      boost: k.boost || p.boost,
    };
    setActiveDirs((prev) =>
      prev.up === next.up &&
        prev.down === next.down &&
        prev.left === next.left &&
        prev.right === next.right &&
        prev.boost === next.boost
        ? prev
        : next
    );
  }, []);

  // Track visited sectors as the user flies across routes
  const currentSectorKey = normalizeSectorKey(pathname);
  const effectiveVisited =
    currentSectorKey && !visitedSectors.includes(currentSectorKey)
      ? [...visitedSectors, currentSectorKey]
      : visitedSectors;

  useEffect(() => {
    if (currentSectorKey && !visitedSectors.includes(currentSectorKey)) {
      const id = window.setTimeout(() => {
        setVisitedSectors((prev) =>
          prev.includes(currentSectorKey) ? prev : [...prev, currentSectorKey]
        );
      }, 0);
      return () => window.clearTimeout(id);
    }
  }, [currentSectorKey, visitedSectors]);

  // Real BMS Wireless Inductive Charging Loop while Docked:
  // Recharges smoothly with CC/CV taper up to 100%, then cuts power & stops the interval completely (0W standby)!
  useEffect(() => {
    if (phase !== "docked") return;

    const pInit = physicsRef.current;
    if (pInit.batteryPct >= 99.95) {
      pInit.batteryPct = 100;
      const syncId = window.setTimeout(() => {
        setTelemetry((prev) =>
          prev.batteryPct === 100 && prev.chargeWatts === 0
            ? prev
            : { ...prev, batteryPct: 100, batteryVolts: 25.2, chargeWatts: 0, rpm: 0, altitudeM: 0 }
        );
      }, 0);
      return () => window.clearTimeout(syncId);
    }

    const timer = window.setInterval(() => {
      const p = physicsRef.current;
      if (p.batteryPct >= 99.95) {
        p.batteryPct = 100;
        window.clearInterval(timer);
        setTelemetry((prev) =>
          prev.batteryPct === 100 && prev.chargeWatts === 0
            ? prev
            : { ...prev, batteryPct: 100, batteryVolts: 25.2, chargeWatts: 0, rpm: 0, altitudeM: 0 }
        );
        return;
      }

      // Authentic LiPo CC/CV charging curve: 65W fast charge up to 85%, gentle CV taper 85% -> 100%, then full BMS cutoff (0W)
      const taper = p.batteryPct > 85 ? 0.45 : 1.0;
      const chargeRatePerSec = 6.2 * taper;
      p.batteryPct = Math.min(100, p.batteryPct + chargeRatePerSec * 0.15);

      const isNowFull = p.batteryPct >= 99.95;
      if (isNowFull) {
        p.batteryPct = 100;
        window.clearInterval(timer);
      }

      const volts = Math.round((21.0 + (p.batteryPct / 100) * 4.2) * 10) / 10;
      const watts = isNowFull ? 0 : computeChargeWatts(p.batteryPct);

      setTelemetry((prev) => ({
        ...prev,
        batteryPct: p.batteryPct,
        batteryVolts: volts,
        chargeWatts: watts,
        rpm: 0,
        altitudeM: 0,
        speedMs: 0,
        throttlePct: 0,
        motorPct: [0, 0, 0, 0],
      }));
    }, 150);

    return () => window.clearInterval(timer);
  }, [phase]);

  const engageTarget = useCallback(
    (target: LockedTarget | null) => {
      if (!target || phaseRef.current !== "flying") return;
      audioRef.current?.playPortalWarp();
      setWarpFlash(true);
      window.setTimeout(() => setWarpFlash(false), 260);

      // Mark target.element as already engaged so AUTO hover mode does NOT re-trigger every 1.2s until flying away!
      hoverChargeRef.current = { targetEl: target.element, engagedEl: target.element, ms: 0 };
      setHoverChargePct(0);

      if (target.href) {
        if (target.isExternal) {
          window.open(target.href, "_blank", "noopener,noreferrer");
        } else if (target.href.startsWith("#")) {
          const el = document.querySelector(target.href);
          el?.scrollIntoView({ behavior: "smooth" });
        } else {
          recordDroneNav(target.href);
          routerRef.current.push(target.href);
        }
      } else {
        target.element.click();
      }
    },
    [recordDroneNav]
  );

  const engageTargetRef = useRef(engageTarget);
  useEffect(() => {
    engageTargetRef.current = engageTarget;
  }, [engageTarget]);

  const selectFlightMode = useCallback((mode: FlightMode) => {
    setFlightMode(mode);
    const pitch = mode === "cine" ? 520 : mode === "norm" ? 680 : 880;
    audioRef.current?.playModeChirp(pitch);
  }, []);

  const cycleWindPreset = useCallback(() => {
    setWindPreset((prev) => {
      const next: WindPreset =
        prev === "calm" ? "breeze" : prev === "breeze" ? "gale" : "calm";
      const pitch = next === "calm" ? 480 : next === "breeze" ? 620 : 790;
      audioRef.current?.playModeChirp(pitch);
      return next;
    });
  }, []);

  const flyToSector = useCallback((sector: SectorTarget) => {
    if (typeof window === "undefined" || phaseRef.current !== "flying") return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minX = 64;
    const maxX = Math.max(minX + 10, vw - 64);
    const minY = 26;
    const maxY = Math.max(minY + 10, vh - 86);

    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(
        `header a[href="${sector.path}"], nav a[href="${sector.path}"]`
      )
    );
    const visibleLink = candidates.find((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 4 &&
        r.height > 4 &&
        r.top >= -10 &&
        r.bottom <= vh + 10 &&
        r.left >= -10 &&
        r.right <= vw + 10
      );
    });

    let tx = vw * 0.5;
    let ty = 34;
    if (visibleLink) {
      const rect = visibleLink.getBoundingClientRect();
      tx = rect.left + rect.width / 2;
      ty = rect.top + rect.height / 2;
    }

    setAutoFlyLabel(sector.label);
    autopilotRef.current = {
      targetX: Math.max(minX, Math.min(maxX, tx)),
      targetY: Math.max(minY, Math.min(maxY, ty)),
      href: sector.path,
      label: sector.label,
      startedAt: performance.now(),
      elapsedMs: 0,
    };
  }, []);

  /**
   * Launch Recon Drone:
   * - If the Hero 2-coil charging pad is visible on screen -> arm & spool on pad (480ms), then lift off!
   * - If user is on another page (/about, /projects, /experience...) or scrolled down ->
   *   SUMMON the drone from off-screen so the user hears & feels it flying in from Home Pad!
   */
  const launchDrone = useCallback(() => {
    if (typeof window === "undefined") return;
    if (phaseRef.current !== "docked") return;

    if (followMeTimerRef.current !== null) {
      window.clearTimeout(followMeTimerRef.current);
      followMeTimerRef.current = null;
    }

    // Real pre-flight battery safety check (min 10% to launch — no fake battery jump!)
    const prevBatt = physicsRef.current.batteryPct;
    const prevReconUnlocked = physicsRef.current.nfzReconUnlocked;
    const prevCapturedIds = physicsRef.current.reconCapturedIds;
    if (prevBatt < 10) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = getDockPadCenter(true);
    const padOnScreen =
      pad.found &&
      pad.x >= 40 &&
      pad.x <= vw - 40 &&
      pad.y >= 40 &&
      pad.y <= vh - 40;

    const now = performance.now();
    let initialSpatial: SpatialCoords3D = { x: 0, y: 0.2, z: -2.2 };

    if (padOnScreen) {
      const padNormX = (pad.x / Math.max(1, vw)) * 2 - 1;
      initialSpatial = { x: padNormX * 3.0, y: -0.1, z: -2.1 };
      physicsRef.current = {
        x: pad.x,
        y: pad.y,
        vx: 0,
        vy: 0,
        throttle: 0,
        collectiveThrottle: 0.12,
        rollEffort: 0,
        vertEffort: 0,
        tilt: 0,
        pitch: 0,
        yaw: 0,
        altitude: 0,
        spoolFactor: 0.02,
        batteryPct: prevBatt,
        rotorPhases: [0, 1.2, 2.5, 3.8],
        heading: 0,
        armingStartedAt: now,
        armingStartY: pad.y,
        armingStage: "spool",
        phaseElapsedMs: 0,
        rthPageElapsedMs: 0,
        summonStartedAt: 0,
        summonFrom: "left",
        summonReason: "pad_summon",
        summonOriginLabel: "Home Pad",
        summonStartSector: 0,
        summonDestSector: 0,
        droneWorldSector: 0,
        summonSectorsAway: 0,
        summonTransitMs: 0,
        summonEnteredViewport: true,
        summonVirtualSectorIdx: 0,
        summonEtaSec: 0,
        summonDistanceM: 0,
        summonTargetX: pad.x,
        summonTargetY: pad.y,
        prevSpatialDist: Math.hypot(initialSpatial.x, initialSpatial.y, initialSpatial.z),
        rthStartedAt: 0,
        rthNavPendingTo: null,
        rthNavTriggeredAt: 0,
        rthHomeArrivedAt: 0,
        rthScrolledHome: false,
        rthNextLabel: "Charging Pad",
        touchdownStartedAt: 0,
        touchdownDisarmed: false,
        touchdownStartX: 0,
        touchdownStartY: 0,
        touchdownStartVx: 0,
        touchdownStartVy: 0,
        touchdownStartAlt: 8.5,
        touchdownGlideMs: 680,
        touchdownStage: "descend",
        hoverLocked: false,
        hoverLockX: pad.x,
        hoverLockY: pad.y,
        windIx: 0,
        windIy: 0,
        geofence: false,
        nfzAlert: null,
        nfzStage: "clear",
        nfzPushMs: 0,
        nfzRetreatSec: 0,
        nfzContactPoint: null,
        nfzBraceX: 0,
        nfzRetreatUntil: 0,
        nfzRetreatVx: 0,
        nfzRetreatVy: 0,
        edgePortal: null,
        borderCooldownUntil: 0,
        padDwellMs: 0,
        padInRange: false,
        nfzZoneId: null,
        nfzZoneCaptured: prevReconUnlocked,
        nfzReconUnlocked: prevReconUnlocked,
        reconCapturedIds: prevCapturedIds,
        trail: [],
      };
      phaseRef.current = "arming";
      setPhase("arming");
    } else {
      // Summon from Home Charging Station with real distance-proportional travel time & 3D Atmos approach!
      // Nearest page (About = 1 sector) reaches fast (~1.3s); farther pages (Experience = 4 -> ~4.15s, Contact = 6 -> ~6.05s)
      // take real flight time while 3D Binaural HRTF audio sweeps closer across airspace!
      const fromTop = pathnameRef.current === "/";
      const curKey = normalizeSectorKey(pathnameRef.current);
      const curSectorIdx = curKey ? SITE_SECTORS.findIndex((s) => s.path === curKey) : 2;
      const sectorsAway = fromTop ? 0.65 : Math.max(1, curSectorIdx);
      const remoteArmMs = fromTop ? 240 : 360;
      const summonTransitMs = fromTop
        ? remoteArmMs + 420
        : remoteArmMs + Math.round(sectorsAway * 950);

      const spawnX = fromTop ? vw * 0.56 : -170;
      const spawnY = fromTop ? -140 : Math.max(115, vh * 0.3);
      const summonMarginX = Math.min(120, Math.round(vw * 0.22));
      const summonMinY = 92;
      const summonMaxY = Math.max(summonMinY, vh - Math.min(240, Math.round(vh * 0.42)));
      const arrivalX = Math.max(summonMarginX, Math.min(vw - summonMarginX, vw * 0.54));
      const arrivalY = Math.max(summonMinY, Math.min(summonMaxY, vh * 0.34));

      initialSpatial = fromTop
        ? { x: 0.35, y: 10.5, z: -5.6 }
        : { x: -(3.4 + sectorsAway * 5.2), y: 2.3, z: -(2.1 + sectorsAway * 2.1) };

      physicsRef.current = {
        x: spawnX,
        y: spawnY,
        vx: fromTop ? 18 : 820,
        vy: fromTop ? 580 : 32,
        throttle: 0.35,
        collectiveThrottle: 0.72,
        rollEffort: fromTop ? 0 : 0.85,
        vertEffort: fromTop ? 0.45 : 0,
        tilt: fromTop ? 0 : 24,
        pitch: fromTop ? -10 : 0,
        yaw: fromTop ? 0 : 12,
        altitude: 15.5,
        spoolFactor: 0.5,
        batteryPct: prevBatt,
        rotorPhases: [0, 1.2, 2.5, 3.8],
        heading: fromTop ? 180 : 90,
        armingStartedAt: 0,
        armingStartY: arrivalY,
        armingStage: "spool",
        phaseElapsedMs: 0,
        rthPageElapsedMs: 0,
        summonStartedAt: now,
        summonFrom: fromTop ? "top" : "left",
        summonReason: "pad_summon",
        summonOriginLabel: "Home Pad",
        summonStartSector: 0,
        summonDestSector: fromTop ? 0 : Math.max(1, curSectorIdx),
        droneWorldSector: 0,
        summonSectorsAway: sectorsAway,
        summonTransitMs,
        summonEnteredViewport: false,
        summonVirtualSectorIdx: 0,
        summonEtaSec: summonTransitMs / 1000,
        summonDistanceM: Math.round(sectorsAway * 65),
        summonTargetX: arrivalX,
        summonTargetY: arrivalY,
        prevSpatialDist: Math.hypot(initialSpatial.x, initialSpatial.y, initialSpatial.z),
        rthStartedAt: 0,
        rthNavPendingTo: null,
        rthNavTriggeredAt: 0,
        rthHomeArrivedAt: 0,
        rthScrolledHome: false,
        rthNextLabel: "Charging Pad",
        touchdownStartedAt: 0,
        touchdownDisarmed: false,
        touchdownStartX: 0,
        touchdownStartY: 0,
        touchdownStartVx: 0,
        touchdownStartVy: 0,
        touchdownStartAlt: 8.5,
        touchdownGlideMs: 680,
        touchdownStage: "descend",
        hoverLocked: false,
        hoverLockX: arrivalX,
        hoverLockY: arrivalY,
        windIx: 0,
        windIy: 0,
        geofence: false,
        nfzAlert: null,
        nfzStage: "clear",
        nfzPushMs: 0,
        nfzRetreatSec: 0,
        nfzContactPoint: null,
        nfzBraceX: 0,
        nfzRetreatUntil: 0,
        nfzRetreatVx: 0,
        nfzRetreatVy: 0,
        edgePortal: null,
        borderCooldownUntil: now + summonTransitMs + 1400, // Ignore left border portal while flying in!
        padDwellMs: 0,
        padInRange: false,
        nfzZoneId: null,
        nfzZoneCaptured: prevReconUnlocked,
        nfzReconUnlocked: prevReconUnlocked,
        reconCapturedIds: prevCapturedIds,
        trail: [],
      };
      phaseRef.current = "summoning";
      setPhase("summoning");
    }

    autopilotRef.current = null;
    keyControlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
    padControlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
    stickRef.current = { x: 0, y: 0, active: false };
    setAutoFlyLabel(null);
    setActiveDirs({ up: false, down: false, left: false, right: false, boost: false });

    if (!audioRef.current) {
      audioRef.current = new DroneAudioEngine();
    }
    audioRef.current.start(mutedRef.current, initialSpatial);
  }, [getDockPadCenter]);

  /**
   * Autonomous Return-To-Home (RTH):
   * - If on another page (e.g. Contact -> Learning -> Experience -> Research -> Projects -> About -> Home),
   *   flies left across EVERY intermediate page in sequence instead of teleporting!
   * - Once arriving on Home, smoothly scrolls to the Hero, approaches the 2-coil charging pad,
   *   descends onto the coils, spools down motors, and resumes wireless charging!
   */
  const initiateRthLand = useCallback((reason: "manual" | "low_battery" = "manual") => {
    if (followMeTimerRef.current !== null) {
      window.clearTimeout(followMeTimerRef.current);
      followMeTimerRef.current = null;
    }

    // Allow manual Esc/cancel during rth_transit (if battery > 6%) so user can always retake control!
    if (
      reason === "manual" &&
      phaseRef.current === "rth_transit" &&
      physicsRef.current.batteryPct > 6 &&
      physicsRef.current.rthNavPendingTo === null
    ) {
      physicsRef.current.rthPageElapsedMs = 0;
      physicsRef.current.phaseElapsedMs = 0;
      phaseRef.current = "flying";
      setPhase("flying");
      audioRef.current?.playModeChirp(740);
      return;
    }

    if (phaseRef.current !== "flying" && phaseRef.current !== "summoning") return;

    // If cancelled while still en route off-screen from initial Home Pad summon, abort cleanly back to dock!
    if (
      phaseRef.current === "summoning" &&
      physicsRef.current.summonReason === "pad_summon" &&
      !physicsRef.current.summonEnteredViewport
    ) {
      audioRef.current?.stop();
      phaseRef.current = "docked";
      setPhase("docked");
      return;
    }

    setRthReason(reason);
    setLockedTarget(null);
    lockedTargetRef.current = null;
    setAutoFlyLabel(null);
    setHoverChargePct(0);
    autopilotRef.current = null;
    activePadPointersRef.current.clear();
    keyControlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
    padControlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
    stickRef.current = { x: 0, y: 0, active: false };
    setActiveDirs({ up: false, down: false, left: false, right: false, boost: false });

    const now = performance.now();
    const curPath = pathnameRef.current;
    const p = physicsRef.current;
    p.rthStartedAt = now;
    p.phaseElapsedMs = 0;
    p.rthPageElapsedMs = 0;
    p.rthNavPendingTo = null;
    p.rthNavTriggeredAt = 0;

    if (curPath === "/") {
      p.rthHomeArrivedAt = now;
      p.rthScrolledHome = true;
      p.rthNextLabel = "Charging Pad";
      if (typeof window !== "undefined" && window.scrollY > 40) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } else {
      p.rthHomeArrivedAt = 0;
      p.rthScrolledHome = false;
      const curKey = normalizeSectorKey(curPath);
      const curIdx = curKey ? SITE_SECTORS.findIndex((s) => s.path === curKey) : -1;
      const nextSector = curIdx > 0 ? SITE_SECTORS[curIdx - 1]! : SITE_SECTORS[0]!;
      p.rthNextLabel = nextSector.label;

      // Prefetch every sector along the return corridor so sequential crossings are seamless!
      if (curIdx > 0) {
        for (let i = curIdx - 1; i >= 0; i--) {
          routerRef.current.prefetch(SITE_SECTORS[i]!.path);
        }
      } else {
        routerRef.current.prefetch("/");
      }
    }

    phaseRef.current = "rth_transit";
    setPhase("rth_transit");
    audioRef.current?.playRthBeacon();
  }, []);

  const initiateRthRef = useRef(initiateRthLand);
  useEffect(() => {
    initiateRthRef.current = initiateRthLand;
  }, [initiateRthLand]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const captureReconPhoto = useCallback(() => {
    if (typeof window === "undefined" || phaseRef.current !== "flying") return;

    setCameraFlash(true);
    if (cameraFlashTimerRef.current !== null) {
      window.clearTimeout(cameraFlashTimerRef.current);
    }
    cameraFlashTimerRef.current = window.setTimeout(() => {
      cameraFlashTimerRef.current = null;
      setCameraFlash(false);
    }, 180);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const zones = getVisibleNoFlyZones(vw, vh);
    const p = physicsRef.current;
    const res = evaluateReconPhotoCapture({
      droneX: p.x,
      droneY: p.y,
      zones,
      capturedIds: p.reconCapturedIds,
      screenScale: computeViewportDroneScale(vw, vh),
      requiredCount: MILESTONE_NFZ_REQUIRED_COUNT,
    });

    const showFeedback = (
      tone: "success" | "warning" | "error",
      text: string,
      durationMs: number
    ) => {
      setReconFeedback({
        key: `recon-${Date.now()}`,
        tone,
        text,
      });
      if (reconFeedbackTimerRef.current !== null) {
        window.clearTimeout(reconFeedbackTimerRef.current);
      }
      reconFeedbackTimerRef.current = window.setTimeout(() => {
        reconFeedbackTimerRef.current = null;
        setReconFeedback(null);
      }, durationMs);
    };

    if (res.status === "captured") {
      p.reconCapturedIds = res.nextCapturedIds;
      p.nfzReconUnlocked = res.unlocked;
      if (p.nfzZoneId && res.nextCapturedIds.includes(p.nfzZoneId)) {
        p.nfzZoneCaptured = true;
      }

      try {
        window.localStorage.setItem(
          MILESTONE_STORAGE_KEY,
          JSON.stringify({
            capturedIds: res.nextCapturedIds,
            nfzRecon: res.unlocked,
            updatedAt: Date.now(),
          })
        );
      } catch {
        // Ignore storage quota or private-mode errors
      }

      setTelemetry((prev) => ({
        ...prev,
        nfzReconUnlocked: res.unlocked,
        reconCapturedCount: res.nextCapturedIds.length,
        nfzZoneCaptured: p.nfzZoneCaptured,
      }));

      audioRef.current?.playCameraShutter(res.justUnlocked ? "unlock" : "captured");
      if (res.justUnlocked) {
        showFeedback(
          "success",
          `M1 COMPLETE · ${res.nextCapturedIds.length}/${MILESTONE_NFZ_REQUIRED_COUNT} RESTRICTED ZONES IDENTIFIED`,
          4200
        );
      } else {
        showFeedback(
          "success",
          `RESTRICTED ZONE CAPTURED (${res.nextCapturedIds.length}/${MILESTONE_NFZ_REQUIRED_COUNT}) · FIND ${MILESTONE_NFZ_REQUIRED_COUNT - res.nextCapturedIds.length} MORE`,
          3200
        );
      }
    } else if (res.status === "duplicate") {
      audioRef.current?.playCameraShutter("duplicate");
      showFeedback(
        "warning",
        res.unlocked
          ? "RESTRICTED ZONE ALREADY MAPPED"
          : `ALREADY CAPTURED (${res.nextCapturedIds.length}/${MILESTONE_NFZ_REQUIRED_COUNT}) · FIND ANOTHER ZONE`,
        2400
      );
    } else {
      audioRef.current?.playCameraShutter("miss");
      showFeedback(
        "warning",
        "NO RESTRICTED ZONE IN FRAME · KEEP INSPECTING CARDS",
        2000
      );
    }
  }, []);

  const captureReconPhotoRef = useRef(captureReconPhoto);
  useEffect(() => {
    captureReconPhotoRef.current = captureReconPhoto;
  }, [captureReconPhoto]);

  const isAirborne = phase !== "docked";

  // Main 60fps UAV Physics + Autonomous RTH Guidance + Touchdown + Wind Canvas + Audio Loop
  useEffect(() => {
    if (!isAirborne) return;

    let rafId = 0;
    const timers: FlightLoopTimers = {
      lastTs: performance.now(),
      lastScanTs: 0,
      lastHudTs: 0,
      lastLowBattBeepTs: 0,
      lastProxBeepTs: 0,
      lastNfzBeepTs: 0,
      lastRadarPingTs: 0,
      lastRfBeepTs: 0,
    };

    windStreaksRef.current = initWindStreaks(
      window.innerWidth,
      window.innerHeight,
      windPresetRef.current
    );
    downwashRef.current = [];

    const step = (now: number) => {
      rafId = window.requestAnimationFrame(step);

      try {
        stepDroneFlightFrame({
          now,
          timers,
          p: physicsRef.current,
          phaseRef,
          pathname: pathnameRef.current,
          flightMode: flightModeRef.current,
          windPreset: windPresetRef.current,
          keyControls: keyControlsRef.current,
          padControls: padControlsRef.current,
          stick: stickRef.current,
          muted: mutedRef.current,
          reducedMotion: reducedMotionRef.current,
          autoEnter: autoEnterRef.current,
          nfzCacheRef,
          pointerRef,
          autopilotRef,
          lockedTargetRef,
          hoverChargeRef,
          windStreaksRef,
          downwashRef,
          audioEngine: audioRef.current,
          dom: {
            droneWrap: droneWrapRef.current,
            gimbal: gimbalRef.current,
            lens: lensRef.current,
            scanPoly: scanPolyRef.current,
            shadow: shadowRef.current,
            downwashRing: downwashRingRef.current,
            blades: bladeRefs.current,
            discs: discRefs.current,
            tipArcs: tipArcRefs.current,
            windCanvas: windCanvasRef.current,
          },
          getDockPadCenter,
          setPhase,
          setLockedTarget,
          setHoverChargePct,
          setAutoFlyLabel,
          setWarpFlash,
          setTelemetry,
          initiateRth: initiateRthRef.current,
          engageTarget: engageTargetRef.current,
          recordDroneNav,
          pushRoute: (to: string) => routerRef.current.push(to),
        });
      } catch {
        // Keep physics loop resilient across mid-navigation DOM swaps
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isAirborne, getDockPadCenter, recordDroneNav]);

  // Mouse-Scroll Flight Reaction + NFZ Cache Invalidation
  useEffect(() => {
    if (!isAirborne) return;
    let lastScrollY = window.scrollY;
    const onScroll = () => {
      nfzCacheRef.current.updatedAt = 0;
      dockCacheRef.current.updatedAt = 0;
      if (phaseRef.current !== "flying" || autopilotRef.current) {
        lastScrollY = window.scrollY;
        return;
      }
      const nextY = window.scrollY;
      const dy = nextY - lastScrollY;
      lastScrollY = nextY;
      if (Math.abs(dy) < 2) return;

      // Impart realistic subtle chase impulse & pitch surge — but never dive downward into a rising NFZ card!
      const p = physicsRef.current;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const zones = getVisibleNoFlyZones(vw, vh);
      nfzCacheRef.current = {
        zones,
        updatedAt: performance.now(),
        path: pathnameRef.current,
      };
      const movingIntoNfz = zones.some(
        (z) =>
          p.x > z.left - 56 &&
          p.x < z.right + 56 &&
          ((dy > 0 && p.y < z.top + 20 && z.top - p.y < 140) ||
            (dy < 0 && p.y > z.bottom - 20 && p.y - z.bottom < 140))
      );
      if (movingIntoNfz) return;

      const clampedDy = Math.max(-90, Math.min(90, dy));
      p.vy = Math.max(-280, Math.min(280, p.vy + clampedDy * 1.45));
      p.vertEffort = Math.max(-0.75, Math.min(0.75, p.vertEffort + Math.sign(clampedDy) * 0.25));
      // Release GPS hover lock briefly so it rides the scroll wave and re-locks naturally
      p.hoverLocked = false;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isAirborne]);

  // Viewport Resize Safety: clamp drone & hover-lock inside new bounds so shrinking window never triggers involuntary page warps!
  useEffect(() => {
    if (!isAirborne) return;
    const onResize = () => {
      nfzCacheRef.current.updatedAt = 0;
      dockCacheRef.current.updatedAt = 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scaleNow = computeViewportDroneScale(vw, vh);
      const minX = Math.max(40, Math.round(64 * Math.min(1.04, scaleNow)));
      const maxX = Math.max(minX, vw - minX);
      const minY = 30;
      const maxY = Math.max(minY, vh - (vw < 640 ? 68 : 86));
      const p = physicsRef.current;

      if (phaseRef.current === "flying") {
        p.x = Math.max(minX, Math.min(maxX, p.x));
        p.y = Math.max(minY, Math.min(maxY, p.y));
        p.hoverLockX = Math.max(minX, Math.min(maxX, p.hoverLockX));
        p.hoverLockY = Math.max(minY, Math.min(maxY, p.hoverLockY));
        p.windIx = 0;
        p.windIy = 0;
        p.borderCooldownUntil = Math.max(p.borderCooldownUntil, performance.now() + 650);
      }
      p.summonTargetX = Math.max(minX, Math.min(maxX, p.summonTargetX));
      p.summonTargetY = Math.max(minY, Math.min(maxY, p.summonTargetY));
      if (autopilotRef.current) {
        autopilotRef.current.targetX = Math.max(minX, Math.min(maxX, autopilotRef.current.targetX));
        autopilotRef.current.targetY = Math.max(minY, Math.min(maxY, autopilotRef.current.targetY));
      }
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [isAirborne]);

  // Passive Pointer Tracking for Ultrasonic Obstacle Avoidance & Gimbal Camera Glance
  useEffect(() => {
    if (!isAirborne) {
      pointerRef.current.active = false;
      return;
    }
    const onMove = (e: MouseEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [isAirborne]);

  // Persistent Real 6S LiPo Battery Memory (localStorage + passive wireless charging while away!)
  useEffect(() => {
    const STORAGE_KEY = "recon-drone-battery-v1";
    const saveBattery = () => {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            batteryPct: Math.round(physicsRef.current.batteryPct * 10) / 10,
            savedAt: Date.now(),
            wasDocked: phaseRef.current === "docked",
          })
        );
      } catch {
        // Ignore storage quota or private-mode errors
      }
    };

    let restoreTimer: number | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          batteryPct?: unknown;
          savedAt?: unknown;
          wasDocked?: unknown;
        };
        if (typeof parsed.batteryPct === "number" && Number.isFinite(parsed.batteryPct)) {
          let restored = Math.max(5, Math.min(100, parsed.batteryPct));
          if (parsed.wasDocked && typeof parsed.savedAt === "number") {
            const elapsedSec = Math.max(0, (Date.now() - parsed.savedAt) / 1000);
            restored = Math.min(100, restored + elapsedSec * 3.5);
          }
          if (restored >= 99.95) restored = 100;
          physicsRef.current.batteryPct = restored;
          const volts = Math.round((21.0 + (restored / 100) * 4.2) * 10) / 10;
          restoreTimer = window.setTimeout(() => {
            setTelemetry((prev) => ({
              ...prev,
              batteryPct: restored,
              batteryVolts: volts,
              chargeWatts: restored >= 99.95 ? 0 : restored > 85 ? 36 : 65,
            }));
          }, 0);
        }
      }
    } catch {
      // Ignore malformed storage payload
    }

    const saveInterval = window.setInterval(saveBattery, 1500);
    const onVisibility = () => {
      const hidden = document.hidden;
      audioRef.current?.setTabHidden(hidden);
      if (hidden) {
        keyControlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
        padControlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
        syncDirHighlight();
        saveBattery();
      }
    };
    window.addEventListener("pagehide", saveBattery);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (restoreTimer !== null) window.clearTimeout(restoreTimer);
      window.clearInterval(saveInterval);
      window.removeEventListener("pagehide", saveBattery);
      document.removeEventListener("visibilitychange", onVisibility);
      saveBattery();
    };
  }, [syncDirHighlight]);

  // Persistent Milestone 01 Captured Zones & Unlock State
  useEffect(() => {
    let restoreId: number | null = null;
    try {
      const raw = window.localStorage.getItem(MILESTONE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          capturedIds?: unknown;
          nfzRecon?: unknown;
        };
        const ids = Array.isArray(parsed.capturedIds)
          ? parsed.capturedIds.filter((v): v is string => typeof v === "string")
          : [];
        const unlocked =
          parsed.nfzRecon === true || ids.length >= MILESTONE_NFZ_REQUIRED_COUNT;
        if (ids.length > 0 || unlocked) {
          physicsRef.current.reconCapturedIds = ids;
          physicsRef.current.nfzReconUnlocked = unlocked;
          physicsRef.current.nfzZoneCaptured = unlocked;
          restoreId = window.setTimeout(() => {
            setTelemetry((prev) => ({
              ...prev,
              nfzReconUnlocked: unlocked,
              reconCapturedCount: ids.length,
              nfzZoneCaptured: unlocked,
            }));
          }, 0);
        }
      }
    } catch {
      // Ignore malformed milestone storage
    }
    return () => {
      if (restoreId !== null) window.clearTimeout(restoreId);
      if (reconFeedbackTimerRef.current !== null) {
        window.clearTimeout(reconFeedbackTimerRef.current);
      }
      if (cameraFlashTimerRef.current !== null) {
        window.clearTimeout(cameraFlashTimerRef.current);
      }
    };
  }, []);

  // Multi-touch safe pointer release: releasing one thumb (e.g. BOOST) NEVER cancels another held direction!
  const recomputePadDirsFromPointers = useCallback(() => {
    const next: ActiveDirState = { up: false, down: false, left: false, right: false, boost: false };
    for (const dir of activePadPointersRef.current.values()) {
      next[dir] = true;
    }
    padControlsRef.current = next;
    syncDirHighlight();
  }, [syncDirHighlight]);

  useEffect(() => {
    if (!isAirborne) return;
    const onGlobalPointerRelease = (e: PointerEvent) => {
      if (activePadPointersRef.current.delete(e.pointerId)) {
        recomputePadDirsFromPointers();
      }
    };
    window.addEventListener("pointerup", onGlobalPointerRelease);
    window.addEventListener("pointercancel", onGlobalPointerRelease);
    return () => {
      window.removeEventListener("pointerup", onGlobalPointerRelease);
      window.removeEventListener("pointercancel", onGlobalPointerRelease);
    };
  }, [isAirborne, recomputePadDirsFromPointers]);

  // Keyboard Flight Controls (respects browser shortcuts, form inputs/selects, open modals, and focused elements!)
  useEffect(() => {
    if (!isAirborne) return;

    const isTypingInInput = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    };

    const hasOpenModalDialog = () =>
      typeof document !== "undefined" &&
      Boolean(document.querySelector("[role='dialog'], [aria-modal='true']"));

    const onKeyDown = (e: KeyboardEvent) => {
      // Never hijack browser/OS shortcuts like Ctrl+A/S/D/W, Cmd+1/2/3, Alt+Left/Right, Ctrl+G, Ctrl+M!
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingInInput(e.target)) return;
      if (hasOpenModalDialog()) return;

      if (
        e.code === "Escape" &&
        (phaseRef.current === "flying" ||
          phaseRef.current === "summoning" ||
          phaseRef.current === "rth_transit")
      ) {
        e.preventDefault();
        initiateRthRef.current("manual");
        return;
      }
      if (phaseRef.current !== "flying") return;

      const code = e.code;
      let changed = false;

      if (code === "KeyW" || code === "ArrowUp") {
        e.preventDefault();
        if (!keyControlsRef.current.up) {
          keyControlsRef.current.up = true;
          changed = true;
        }
      } else if (code === "KeyS" || code === "ArrowDown") {
        e.preventDefault();
        if (!keyControlsRef.current.down) {
          keyControlsRef.current.down = true;
          changed = true;
        }
      } else if (code === "KeyA" || code === "ArrowLeft") {
        e.preventDefault();
        if (!keyControlsRef.current.left) {
          keyControlsRef.current.left = true;
          changed = true;
        }
      } else if (code === "KeyD" || code === "ArrowRight") {
        e.preventDefault();
        if (!keyControlsRef.current.right) {
          keyControlsRef.current.right = true;
          changed = true;
        }
      } else if (code === "ShiftLeft" || code === "ShiftRight") {
        if (!keyControlsRef.current.boost) {
          keyControlsRef.current.boost = true;
          changed = true;
        }
      } else if (code === "Digit1") {
        selectFlightMode("cine");
      } else if (code === "Digit2") {
        selectFlightMode("norm");
      } else if (code === "Digit3") {
        selectFlightMode("sport");
      } else if (code === "KeyG") {
        cycleWindPreset();
      } else if (code === "KeyE") {
        if (lockedTargetRef.current) {
          e.preventDefault();
          engageTargetRef.current(lockedTargetRef.current);
        }
      } else if (code === "Enter") {
        // Enter ALWAYS acts as the Recon Camera shutter while flying (never hijacked by adjacent links!),
        // yielding only when focus is intentionally placed on an ordinary webpage button/link for keyboard nav.
        const activeEl = document.activeElement;
        const focusIsOnPageControl =
          activeEl instanceof HTMLElement &&
          activeEl !== document.body &&
          activeEl !== document.documentElement &&
          !activeEl.closest("[data-drone-ui='true']") &&
          activeEl.matches("a, button, summary, [tabindex]");
        if (!focusIsOnPageControl) {
          e.preventDefault();
          captureReconPhotoRef.current();
        }
      } else if (code === "KeyM") {
        toggleMute();
      }

      if (changed) syncDirHighlight();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      let changed = false;
      if (code === "KeyW" || code === "ArrowUp") {
        keyControlsRef.current.up = false;
        changed = true;
      } else if (code === "KeyS" || code === "ArrowDown") {
        keyControlsRef.current.down = false;
        changed = true;
      } else if (code === "KeyA" || code === "ArrowLeft") {
        keyControlsRef.current.left = false;
        changed = true;
      } else if (code === "KeyD" || code === "ArrowRight") {
        keyControlsRef.current.right = false;
        changed = true;
      } else if (code === "ShiftLeft" || code === "ShiftRight") {
        keyControlsRef.current.boost = false;
        changed = true;
      }
      if (changed) syncDirHighlight();
    };

    const onBlur = () => {
      activePadPointersRef.current.clear();
      keyControlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
      padControlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
      stickRef.current = { x: 0, y: 0, active: false };
      syncDirHighlight();
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp, { capture: true });
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp, { capture: true });
      window.removeEventListener("blur", onBlur);
    };
  }, [isAirborne, toggleMute, syncDirHighlight, selectFlightMode, cycleWindPreset]);

  useEffect(() => {
    return () => {
      audioRef.current?.stop();
    };
  }, []);

  const handleStickChange = useCallback((vec: StickVector) => {
    if (vec.active && phaseRef.current === "flying") {
      autopilotRef.current = null;
      setAutoFlyLabel(null);
      physicsRef.current.hoverLocked = false;
    }
    stickRef.current = vec;
  }, []);

  const handleBoostHold = useCallback(
    (pressed: boolean, e?: React.PointerEvent<HTMLButtonElement>) => {
      if (e) e.preventDefault();
      if (pressed) {
        if (phaseRef.current !== "flying") return;
        if (e) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore if pointer capture is unsupported
          }
          activePadPointersRef.current.set(e.pointerId, "boost");
        }
      } else if (e) {
        activePadPointersRef.current.delete(e.pointerId);
      } else {
        for (const [pid, d] of activePadPointersRef.current.entries()) {
          if (d === "boost") activePadPointersRef.current.delete(pid);
        }
      }
      recomputePadDirsFromPointers();
    },
    [recomputePadDirsFromPointers]
  );

  const roundedBattery =
    telemetry.batteryPct >= 99.95 ? 100 : Math.floor(telemetry.batteryPct);
  const isFullyCharged = roundedBattery >= 100;
  const isBelowMinCharge = telemetry.batteryPct < 10;

  const scannerMode: ScannerBeamMode =
    phase === "docked" || phase === "arming" || (phase === "touchdown" && telemetry.touchdownStage === "disarm")
      ? "none"
      : lockedTarget && phase === "flying"
        ? "target"
        : phase === "touchdown" ||
            (phase === "rth_transit" && telemetry.rthTargetLabel === "Charging Pad")
          ? "landing"
          : phase === "flying" &&
              telemetry.nfzZoneCaptured &&
              (telemetry.nfzStage === "intrusion" || telemetry.nfzStage === "perimeter")
            ? "nfz_critical"
            : phase === "flying" &&
                telemetry.nfzZoneCaptured &&
                telemetry.nfzStage === "buffer"
              ? "nfz_buffer"
              : phase === "flying" && telemetry.padInRange
                ? "landing"
                : "none";

  const topHudPill: {
    key: string;
    tone: "success" | "warning" | "error";
    text: string;
  } | null = !isAirborne
    ? null
    : phase === "arming"
      ? {
          key: `arming-${telemetry.armingStage}`,
          tone: "success",
          text:
            telemetry.armingStage === "spool"
              ? "ARMING ESC · SPOOLING ROTORS"
              : "VERTICAL LIFTOFF · GROUND EFFECT",
        }
      : phase === "touchdown"
        ? {
            key: `touchdown-${telemetry.touchdownStage}`,
            tone: "success",
            text:
              telemetry.touchdownStage === "descend"
                ? "LANDING ON CHARGING PAD"
                : "TOUCHDOWN · DISARMING MOTORS",
          }
        : reconFeedback
          ? reconFeedback
          : telemetry.nfzAlert &&
              (telemetry.nfzZoneCaptured ||
                telemetry.nfzStage === "intrusion")
            ? telemetry.nfzStage === "intrusion"
              ? {
                  key: "nfz-intrusion",
                  tone: "error",
                  text: telemetry.nfzZoneCaptured
                    ? telemetry.nfzRetreatSec > 0
                      ? `COUNTER-UAS · RETREATING IN ${telemetry.nfzRetreatSec.toFixed(1)}S`
                      : "COUNTER-UAS · RF INTERLOCK RETREAT"
                    : "TURBULENCE · AIRSPACE OBSTRUCTED",
                }
              : telemetry.nfzStage === "buffer" && phase === "flying"
                ? {
                    key: "nfz-buffer",
                    tone: "warning",
                    text: "NAVAL BUFFER · MAZAGON DOCK · SPEED CAPPED",
                  }
                : {
                    key: "nfz-perimeter",
                    tone: "error",
                    text:
                      phase === "flying"
                        ? "NFZ INTERLOCK · MAZAGON DOCK · PASSAGE DENIED"
                        : "NO-FLY ZONE · MAZAGON DOCK · SAFE PATH DETOUR",
                  }
          : phase === "summoning"
            ? {
                key: `summoning-${telemetry.summonReason}`,
                tone: "success",
                text:
                  telemetry.summonEtaSec > 0
                    ? telemetry.summonReason === "follow_me"
                      ? `FOLLOW-ME FROM ${telemetry.summonOriginLabel.toUpperCase()} · ETA ${telemetry.summonEtaSec.toFixed(1)}S`
                      : `INBOUND FROM HOME PAD · ETA ${telemetry.summonEtaSec.toFixed(1)}S`
                    : telemetry.summonReason === "follow_me"
                      ? `FOLLOW-ME ARRIVING · ${telemetry.speedMs.toFixed(1)} M/S`
                      : `INBOUND ARRIVING · ${telemetry.speedMs.toFixed(1)} M/S`,
              }
            : phase === "rth_transit"
              ? {
                  key: `rth-${telemetry.rthTargetLabel}`,
                  tone: "warning",
                  text:
                    telemetry.rthTargetLabel === "Charging Pad"
                      ? rthReason === "low_battery"
                        ? "LOW BATT · APPROACHING CHARGING PAD"
                        : "RTH · APPROACHING CHARGING PAD"
                      : rthReason === "low_battery"
                        ? `LOW BATT · RTH → ${telemetry.rthTargetLabel}`
                        : `RTH · CROSSING → ${telemetry.rthTargetLabel}`,
                }
              : telemetry.geofence
                ? {
                    key: "geofence",
                    tone: "warning",
                    text: "GPS GEOFENCE LIMIT",
                  }
                : autoFlyLabel
                  ? {
                      key: `autopilot-${autoFlyLabel}`,
                      tone: "warning",
                      text: `AUTOPILOT → ${autoFlyLabel}`,
                    }
                  : lockedTarget
                    ? {
                        key: `lock-${lockedTarget.label}`,
                        tone: "success",
                        text: `LOCKED: ${lockedTarget.label} · [E] OPEN · [ENTER] PHOTO`,
                      }
                    : phase === "flying" && telemetry.padInRange
                      ? {
                          key: "pad-landing-guide",
                          tone: "warning",
                          text: "PAD IN RANGE · FLY ONTO COILS TO LAND",
                        }
                      : null;

  if (phase === "docked" && isDroneSuppressedRoute) {
    return null;
  }

  return (
    <>
      {/* 1. MINIMALIST 2-COIL WIRELESS CHARGING STATION (Portaled directly into the Hero!) */}
      {heroPadHost
        ? createPortal(
          <HeroWirelessChargingPad
            dockRef={dockRef}
            phase={phase}
            batteryPct={telemetry.batteryPct}
            droneScale={viewportDroneScale}
            padInRange={phase === "flying" && telemetry.padInRange}
            reducedMotion={reducedMotion}
            onTakeOff={launchDrone}
          />,
          heroPadHost
        )
        : null}

      {/* 2. COMPACT BOTTOM-RIGHT LAUNCH POD */}
      <AnimatePresence>
        {phase === "docked" ? (
          <motion.button
            key="pilot-launch-pod"
            data-drone-ui="true"
            type="button"
            disabled={isBelowMinCharge}
            onMouseDown={(e) => e.preventDefault()}
            onClick={launchDrone}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            whileHover={isBelowMinCharge ? undefined : { y: -2 }}
            transition={{ duration: 0.2 }}
            aria-label={
              isBelowMinCharge
                ? `Drone charging at ${roundedBattery}%. Minimum 10% required to fly.`
                : "Ready to fly — launch Recon Drone"
            }
            className={cn(
              "group fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-[85] inline-flex min-h-9 items-center gap-2 border bg-card/95 px-2.5 py-1.5 text-left shadow-[0_10px_28px_rgba(0,0,0,0.22)] backdrop-blur-md transition-colors dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] sm:bottom-5 sm:right-5 sm:min-h-0",
              isBelowMinCharge
                ? "cursor-not-allowed border-error/50 opacity-85"
                : isFullyCharged
                  ? "border-success/65 hover:border-foreground"
                  : "border-border-strong hover:border-foreground"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                isBelowMinCharge
                  ? "animate-pulse bg-error"
                  : isFullyCharged
                    ? "bg-success"
                    : "animate-pulse bg-warning"
              )}
            />
            <span
              className={cn(
                "font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em]",
                isBelowMinCharge
                  ? "text-error"
                  : isFullyCharged
                    ? "text-success"
                    : "text-foreground"
              )}
            >
              {isBelowMinCharge ? `CHARGING ${roundedBattery}%` : "READY TO FLY"}
            </span>
          </motion.button>
        ) : null}
      </AnimatePresence>

      {/* 3. ACTIVE FLIGHT ENVIRONMENT: WIND CANVAS + SHADOW + WAKE + RETICLE + DRONE */}
      {isAirborne ? (
        <>
          <canvas
            ref={windCanvasRef}
            data-drone-ui="true"
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[75] h-full w-full"
          />

          <AnimatePresence>
            {warpFlash ? (
              <motion.div
                key="warp-flash"
                data-drone-ui="true"
                aria-hidden="true"
                initial={{ opacity: 0.34 }}
                animate={{ opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28 }}
                className="pointer-events-none fixed inset-0 z-[100] bg-success/20"
              />
            ) : null}
          </AnimatePresence>

          <AnimatePresence>
            {cameraFlash && !reducedMotion ? (
              <motion.div
                key="recon-camera-flash"
                data-drone-ui="true"
                aria-hidden="true"
                initial={{ opacity: 0.42 }}
                animate={{ opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="pointer-events-none fixed inset-0 z-[101] bg-white/80 dark:bg-white/60"
              />
            ) : null}
          </AnimatePresence>

          {/* Dynamic 2.5D Altitude Ground-Plane Shadow (Tuned for both Light & Dark Modes) */}
          <div
            ref={shadowRef}
            data-drone-ui="true"
            aria-hidden="true"
            style={{ transform: "translate3d(-9999px, -9999px, 0)" }}
            className="pointer-events-none fixed left-0 top-0 z-[84] h-5 w-[88px] rounded-full bg-black/32 will-change-[transform,opacity,filter] dark:bg-black/75"
          />

          {/* Tactical Target Lock Brackets Around Hovered Link / Button */}
          {lockedTarget ? (
            <div
              data-drone-ui="true"
              aria-hidden="true"
              style={{
                left: lockedTarget.rect.left - 4,
                top: lockedTarget.rect.top - 4,
                width: lockedTarget.rect.width + 8,
                height: lockedTarget.rect.height + 8,
              }}
              className="pointer-events-none fixed z-[85] border border-success/80 bg-success/10 transition-all duration-75"
            >
              <span className="absolute -left-px -top-px size-2.5 border-l-2 border-t-2 border-success" />
              <span className="absolute -right-px -top-px size-2.5 border-r-2 border-t-2 border-success" />
              <span className="absolute -bottom-px -left-px size-2.5 border-b-2 border-l-2 border-success" />
              <span className="absolute -bottom-px -right-px size-2.5 border-b-2 border-r-2 border-success" />
              {autoEnterOnHover && hoverChargePct > 0 ? (
                <div
                  className="absolute bottom-0 left-0 h-0.5 bg-success transition-all duration-75"
                  style={{ width: `${hoverChargePct}%` }}
                />
              ) : null}
            </div>
          ) : null}

          {/* Open-World Left / Right Airspace Border Portal Indicator */}
          <AnimatePresence>
            {telemetry.edgePortal ? (
              <motion.div
                key={`portal-${telemetry.edgePortal.side}-${telemetry.edgePortal.label}`}
                data-drone-ui="true"
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className={cn(
                  "pointer-events-none fixed inset-y-0 z-[93] flex w-auto min-w-14 items-start pt-28 sm:items-center sm:pt-0",
                  telemetry.edgePortal.side === "left"
                    ? "left-0 justify-start border-l-2 border-success bg-gradient-to-r from-success/20 to-transparent pl-2.5"
                    : "right-0 justify-end border-r-2 border-success bg-gradient-to-l from-success/20 to-transparent pr-2.5"
                )}
              >
                <span className="whitespace-nowrap border border-success/75 bg-card/95 px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-success shadow-sm backdrop-blur-xs">
                  {telemetry.edgePortal.side === "left"
                    ? `◄ ${telemetry.edgePortal.label}`
                    : `${telemetry.edgePortal.label} ►`}
                </span>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Stationary Top-Center Tactical Status Pill (Active States Only — Hidden During Quiet Hover/Cruise) */}
          <AnimatePresence>
            {topHudPill ? (
              <motion.div
                key="drone-top-status-pill"
                data-drone-ui="true"
                aria-live="polite"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className={cn(
                  "pointer-events-none fixed left-1/2 z-[88] max-w-[calc(100vw-2rem)] -translate-x-1/2",
                  isLearningHub ? "top-[120px] md:top-[68px]" : "top-[68px]"
                )}
              >
                <div
                  className={cn(
                    "flex items-center gap-2 border bg-card/95 px-2.5 py-1 font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] shadow-[0_8px_24px_rgba(0,0,0,0.22)] backdrop-blur-md dark:shadow-[0_8px_24px_rgba(0,0,0,0.48)] sm:px-3 sm:text-[9.5px] sm:tracking-[0.14em]",
                    topHudPill.tone === "error"
                      ? "border-error/75 text-error"
                      : topHudPill.tone === "warning"
                        ? "border-warning/75 text-warning"
                        : "border-success/75 text-success"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 shrink-0 animate-pulse rounded-full",
                      topHudPill.tone === "error"
                        ? "bg-error"
                        : topHudPill.tone === "warning"
                          ? "bg-warning"
                          : "bg-success"
                    )}
                  />
                  <span className="truncate">{topHudPill.text}</span>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* 60fps Hardware-Accelerated Flying UAV Sprite (Pure Clean Hardware — Zero Attached Labels) */}
          <div
            ref={droneWrapRef}
            data-drone-ui="true"
            aria-hidden="true"
            style={{
              transformOrigin: "66px 36px",
              transform: "translate3d(-9999px, -9999px, 0)",
            }}
            className="pointer-events-none fixed left-0 top-0 z-[92] will-change-transform"
          >
            <TacticalDroneSvg
              boosting={telemetry.boosting}
              hasLock={Boolean(lockedTarget)}
              scannerMode={scannerMode}
              nfzStage={telemetry.nfzZoneCaptured ? telemetry.nfzStage : "clear"}
              lowBattery={telemetry.batteryPct <= 20}
              reducedMotion={reducedMotion}
              bladeRefs={bladeRefs}
              discRefs={discRefs}
              tipArcRefs={tipArcRefs}
              gimbalRef={gimbalRef}
              lensRef={lensRef}
              scanPolyRef={scanPolyRef}
              downwashRingRef={downwashRingRef}
            />
          </div>

          {/* 4. CHIEF UAV ENGINEER AVIONICS FLIGHT DECK (Collapsible to compact telemetry bar!) */}
          <DroneFlightDeck
            phase={phase}
            flightMode={flightMode}
            windPreset={windPreset}
            hudMinimized={hudMinimized}
            setHudMinimized={setHudMinimized}
            telemetry={telemetry}
            roundedBattery={roundedBattery}
            lockedTarget={lockedTarget}
            muted={muted}
            autoEnterOnHover={autoEnterOnHover}
            setAutoEnterOnHover={setAutoEnterOnHover}
            activeDirs={activeDirs}
            currentSectorKey={currentSectorKey}
            effectiveVisited={effectiveVisited}
            selectFlightMode={selectFlightMode}
            cycleWindPreset={cycleWindPreset}
            engageTarget={engageTarget}
            capturePhoto={captureReconPhoto}
            toggleMute={toggleMute}
            initiateRthLand={initiateRthLand}
            flyToSector={flyToSector}
            onStickChange={handleStickChange}
            onBoostHold={handleBoostHold}
          />
        </>
      ) : null}
    </>
  );
}
