"use client";

import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  List,
  RotateCcw,
  Square,
  Target,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type SkyBeacon = {
  id: string;
  altitude: number;
  layer: string;
  code: string;
  title: string;
  subtitle: string;
  detail: string;
  href: string;
  cta: string;
};

type FlightState = "ready" | "ignition" | "flight" | "landed" | "crashed";
type MissionGrade = "S" | "A" | "B";

type TelemetryGate = {
  id: string;
  x: number;
  y: number;
  radius: number;
  fuelBonus: number;
};

type MissionConfig = {
  id: string;
  code: string;
  name: string;
  mode: "ascent" | "landing";
  objective: string;
  targetAlt: number;
  targetPadName: string;
  targetPadX: number;
  padHalfWidth: number;
  windMax: number;
  safeV: number;
  safeH: number;
  safeAngle: number;
  gates: TelemetryGate[];
  isOcean?: boolean;
  start?: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    fuel: number;
  };
};

const MISSIONS: MissionConfig[] = [
  {
    id: "m1-hop",
    code: "M-01",
    name: "HOP TEST",
    mode: "ascent",
    objective: "Climb past 600 m and return softly to Launchpad LZ-1.",
    targetAlt: 600,
    targetPadName: "LZ-1",
    targetPadX: 0,
    padHalfWidth: 46,
    windMax: 0,
    safeV: 14,
    safeH: 7,
    safeAngle: 22,
    gates: [{ id: "m1-g1", x: 0, y: 420, radius: 58, fuelBonus: 10 }],
  },
  {
    id: "m2-strato",
    code: "M-02",
    name: "STRATOSPHERE RELAY",
    mode: "ascent",
    objective: "Reach 1,750 m, pass telemetry rings, and land downrange on LZ-2 (+380 m).",
    targetAlt: 1750,
    targetPadName: "LZ-2",
    targetPadX: 380,
    padHalfWidth: 38,
    windMax: 2.4,
    safeV: 12,
    safeH: 6,
    safeAngle: 20,
    gates: [
      { id: "m2-g1", x: 140, y: 950, radius: 64, fuelBonus: 12 },
      { id: "m2-g2", x: 290, y: 1620, radius: 64, fuelBonus: 14 },
    ],
  },
  {
    id: "m3-karman",
    code: "M-03",
    name: "KARMAN ASCENT",
    mode: "ascent",
    objective: "Climb to 3,500 m through crosswind shear and recover on Ridge Pad LZ-3 (-460 m).",
    targetAlt: 3500,
    targetPadName: "LZ-3",
    targetPadX: -460,
    padHalfWidth: 32,
    windMax: 4.0,
    safeV: 11,
    safeH: 5.5,
    safeAngle: 18,
    gates: [
      { id: "m3-g1", x: -120, y: 1250, radius: 66, fuelBonus: 14 },
      { id: "m3-g2", x: -290, y: 2350, radius: 66, fuelBonus: 15 },
      { id: "m3-g3", x: -420, y: 3320, radius: 68, fuelBonus: 16 },
    ],
  },
  {
    id: "m4-orbit",
    code: "M-04",
    name: "ORBITAL RECOVERY",
    mode: "ascent",
    objective: "Reach 5,400 m Low Earth Orbit and execute a pinpoint landing on Drone Pad ASDS (+620 m).",
    targetAlt: 5400,
    targetPadName: "ASDS",
    targetPadX: 620,
    padHalfWidth: 26,
    windMax: 5.2,
    safeV: 9.5,
    safeH: 4.5,
    safeAngle: 15,
    gates: [
      { id: "m4-g1", x: 160, y: 1450, radius: 68, fuelBonus: 15 },
      { id: "m4-g2", x: 340, y: 2750, radius: 68, fuelBonus: 16 },
      { id: "m4-g3", x: 500, y: 4050, radius: 70, fuelBonus: 18 },
      { id: "m4-g4", x: 600, y: 5250, radius: 72, fuelBonus: 18 },
    ],
  },
  {
    id: "m5-drone-landing",
    code: "M-05",
    name: "DRONE SHIP LANDING",
    mode: "landing",
    isOcean: true,
    objective:
      "Mid-air booster entry at 1,200 m. Cancel drift, time your suicide burn, and land on ocean Drone Ship OCISLY.",
    targetAlt: 1200,
    targetPadName: "OCISLY",
    targetPadX: 0,
    padHalfWidth: 34,
    windMax: 1.8,
    safeV: 10,
    safeH: 4.5,
    safeAngle: 14,
    gates: [{ id: "m5-g1", x: -90, y: 620, radius: 64, fuelBonus: 10 }],
    start: { x: -220, y: 1200, vx: 16, vy: -38, angle: -0.18, fuel: 48 },
  },
  {
    id: "m6-jrti-hoverslam",
    code: "M-06",
    name: "EXTREME HOVERSLAM",
    mode: "landing",
    isOcean: true,
    objective:
      "High-energy entry at 1,900 m with heavy crosswind shear. Execute a precision hoverslam on Drone Ship JRTI.",
    targetAlt: 1900,
    targetPadName: "JRTI",
    targetPadX: 0,
    padHalfWidth: 25,
    windMax: 4.4,
    safeV: 8.5,
    safeH: 3.5,
    safeAngle: 11,
    gates: [
      { id: "m6-g1", x: 180, y: 1180, radius: 64, fuelBonus: 10 },
      { id: "m6-g2", x: 60, y: 520, radius: 58, fuelBonus: 10 },
    ],
    start: { x: 340, y: 1900, vx: -25, vy: -54, angle: 0.22, fuel: 44 },
  },
];

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  size: number;
  type: "exhaust" | "streak" | "burst";
};

type Star = { x: number; y: number; b: number; sz: number };
type Cloud = { x: number; y: number; size: number };

const STORAGE_KEY = "shr_flight_progress_v1";

// Core physics constants (rocket-equation mass model)
const PX = 0.5;
const G = 9.81;
const DRY_MASS = 1.0;
const FUEL_MASS_MAX = 0.6;
const THRUST_FORCE = 34;
const FUEL_RATE = 1.35;
const THROTTLE_UP_RATE = 0.78;
const THROTTLE_DOWN_RATE = 1.85;
const TORQUE = 3.5;
const ANG_DAMP = 3.2;
const MAX_TILT = 1.05;
const SCALE_H = 7000;
const DRAG_K = 0.0005;
const ROCKET_R = 5;
const LIFTOFF_CLEARANCE = 0.6;
const PAD_BLEND = 95;
const FIXED_DT = 1 / 120;

function smoothFactorFromPad(x: number, padX: number, padHalfWidth: number): number {
  const dist = Math.abs(x - padX);
  if (dist <= padHalfWidth) return 0;
  const t = Math.min(1, (dist - padHalfWidth) / PAD_BLEND);
  return t * t * (3 - 2 * t);
}

function getGroundY(x: number, mission: MissionConfig): number {
  if (mission.isOcean) return 0;
  // Flatten both launch pad (x=0) and target landing pad (x=mission.targetPadX)
  const fLaunch = smoothFactorFromPad(x, 0, 34);
  const fTarget = smoothFactorFromPad(x, mission.targetPadX, mission.padHalfWidth);
  const blend = Math.min(fLaunch, fTarget);
  if (blend === 0) return 0;

  let h = 0;
  h += Math.sin(x * 0.005) * 95;
  h += Math.sin(x * 0.012 + 1.5) * 140;
  h += Math.sin(x * 0.003) * 185;
  h = Math.max(0, h);
  return h * blend;
}

export function RocketFlightExperience({
  beacons,
  brandName,
  legalName,
}: {
  beacons: SkyBeacon[];
  brandName: string;
  legalName: string;
}) {
  const { resolvedTheme } = useTheme();
  const isLightRef = useRef(false);

  useEffect(() => {
    const updateThemeRef = () => {
      const isHtmlDark = document.documentElement.classList.contains("dark");
      isLightRef.current = resolvedTheme === "light" || (!isHtmlDark && resolvedTheme !== "dark");
    };
    updateThemeRef();

    const observer = new MutationObserver(() => {
      updateThemeRef();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, [resolvedTheme]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Direct DOM refs for 60fps HUD updates (zero React re-renders during flight)
  const statusElRef = useRef<HTMLSpanElement | null>(null);
  const altElRef = useRef<HTMLSpanElement | null>(null);
  const spdElRef = useRef<HTMLSpanElement | null>(null);
  const apogeeElRef = useRef<HTMLSpanElement | null>(null);
  const windElRef = useRef<HTMLSpanElement | null>(null);
  const padNavElRef = useRef<HTMLSpanElement | null>(null);
  const burnGuideElRef = useRef<HTMLSpanElement | null>(null);
  const landingVRef = useRef<HTMLSpanElement | null>(null);
  const landingHRef = useRef<HTMLSpanElement | null>(null);
  const landingTiltRef = useRef<HTMLSpanElement | null>(null);
  const fuelFillRef = useRef<HTMLDivElement | null>(null);
  const throttleFillRef = useRef<HTMLDivElement | null>(null);

  // Discrete React UI state
  const [missionIdx, setMissionIdx] = useState(0);
  const [completedGrades, setCompletedGrades] = useState<Record<string, MissionGrade>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, MissionGrade>) : {};
    } catch {
      return {};
    }
  });
  const [uiState, setUiState] = useState<FlightState>("ready");
  const [endReason, setEndReason] = useState("");
  const [missionCleared, setMissionCleared] = useState(false);
  const [lastGrade, setLastGrade] = useState<MissionGrade | null>(null);
  const [endStats, setEndStats] = useState({ maxAlt: 0, maxSpeed: 0, fuel: 100, gates: 0 });
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [activeBeacon, setActiveBeacon] = useState<SkyBeacon | null>(null);
  const [gateCount, setGateCount] = useState(0);

  // Auto-dismiss in-flight skill notification after 4.5 seconds so it never clutters gameplay
  useEffect(() => {
    if (!activeBeacon) return;
    const timer = setTimeout(() => {
      setActiveBeacon(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [activeBeacon]);
  const [targetAltReached, setTargetAltReached] = useState(false);
  const [manifestOpen, setManifestOpen] = useState(false);

  const mission = MISSIONS[missionIdx]!;
  const missionRef = useRef<MissionConfig>(mission);
  useEffect(() => {
    missionRef.current = mission;
  }, [mission]);

  const keysRef = useRef<Record<string, boolean>>({});
  const unlockedSetRef = useRef<Set<string>>(new Set());
  const collectedGatesRef = useRef<Set<string>>(new Set());
  const targetAltReachedRef = useRef(false);

  const simRef = useRef({
    rocket: {
      x: 0,
      y: ROCKET_R,
      vx: 0,
      vy: 0,
      angle: 0,
      angVel: 0,
      throttle: 0,
      fuel: 100,
      alive: true,
    },
    camera: { x: 0, y: 120 },
    particles: [] as Particle[],
    stats: { maxAlt: 0, maxSpeed: 0 },
    state: "ready" as FlightState,
    phase: "READY",
    shake: 0,
    flightTime: 0,
    windX: 0,
    hasLiftedOff: false,
    stars: [] as Star[],
    clouds: [] as Cloud[],
    width: 1280,
    height: 720,
  });

  const resetSimulation = useCallback(() => {
    const sim = simRef.current;
    const activeMission = missionRef.current;
    const isLanding = activeMission.mode === "landing" && Boolean(activeMission.start);
    const start = activeMission.start;

    sim.rocket = isLanding && start
      ? {
        x: start.x,
        y: start.y,
        vx: start.vx,
        vy: start.vy,
        angle: start.angle,
        angVel: 0,
        throttle: 0,
        fuel: start.fuel,
        alive: true,
      }
      : {
        x: 0,
        y: ROCKET_R,
        vx: 0,
        vy: 0,
        angle: 0,
        angVel: 0,
        throttle: 0,
        fuel: 100,
        alive: true,
      };
    sim.camera = isLanding && start
      ? { x: start.x, y: Math.max(120, start.y - 60) }
      : { x: 0, y: 120 };
    sim.particles = [];
    sim.stats = { maxAlt: sim.rocket.y, maxSpeed: Math.hypot(sim.rocket.vx, sim.rocket.vy) };
    sim.state = "ready";
    sim.phase = isLanding ? "ENTRY READY" : "READY";
    sim.shake = 0;
    sim.flightTime = 0;
    sim.windX = 0;
    sim.hasLiftedOff = isLanding;
    collectedGatesRef.current = new Set();
    targetAltReachedRef.current = isLanding;

    setUiState("ready");
    setEndReason("");
    setMissionCleared(false);
    setLastGrade(null);
    setGateCount(0);
    setTargetAltReached(isLanding);
    setActiveBeacon(null);
  }, []);

  const selectMission = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(MISSIONS.length - 1, index));
      missionRef.current = MISSIONS[clamped]!;
      setMissionIdx(clamped);
      resetSimulation();
    },
    [resetSimulation]
  );

  const triggerLaunch = useCallback(() => {
    const sim = simRef.current;
    if (sim.state === "ready") {
      const nextState: FlightState = missionRef.current.mode === "landing" ? "flight" : "ignition";
      sim.state = nextState;
      sim.flightTime = 0;
      setUiState(nextState);
      setManifestOpen(false);
    }
  }, []);

  useEffect(() => {
    const sim = simRef.current;
    if (sim.stars.length === 0) {
      for (let i = 0; i < 220; i++) {
        sim.stars.push({
          x: Math.random(),
          y: Math.random(),
          b: 0.25 + Math.random() * 0.75,
          sz: Math.random() < 0.12 ? 2 : 1,
        });
      }
    }
    if (sim.clouds.length === 0) {
      for (let i = 0; i < 36; i++) {
        sim.clouds.push({
          x: (Math.random() - 0.5) * 15000,
          y: 750 + Math.random() * 2800,
          size: 55 + Math.random() * 95,
        });
      }
    }

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sim.width = Math.max(320, rect.width);
      sim.height = Math.max(200, Math.floor(rect.height));
      canvas.width = Math.floor(sim.width * dpr);
      canvas.height = Math.floor(sim.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const isInputFocused = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable ||
        Boolean(target.closest('[role="dialog"]'))
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isInputFocused(e.target)) return;
      if (["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)) {
        e.preventDefault();
      }
      keysRef.current[e.code] = true;
      if (e.code === "KeyR") {
        resetSimulation();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const onBlur = () => {
      keysRef.current = {};
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    const finishMission = (
      success: boolean,
      cleared: boolean,
      reason: string,
      grade: MissionGrade | null
    ) => {
      const activeMission = missionRef.current;
      sim.state = success ? "landed" : "crashed";
      sim.phase = cleared ? "MISSION COMPLETE" : success ? "TOUCHDOWN" : "LOSS OF VEHICLE";
      setUiState(sim.state);
      setMissionCleared(cleared);
      setLastGrade(grade);
      setEndReason(reason);
      setEndStats({
        maxAlt: Math.round(sim.stats.maxAlt),
        maxSpeed: Math.round(sim.stats.maxSpeed),
        fuel: Math.round(sim.rocket.fuel),
        gates: collectedGatesRef.current.size,
      });

      if (cleared && grade) {
        setCompletedGrades((prev) => {
          const rank: Record<MissionGrade, number> = { S: 3, A: 2, B: 1 };
          const existing = prev[activeMission.id];
          if (existing && rank[existing] >= rank[grade]) return prev;
          const next = { ...prev, [activeMission.id]: grade };
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
      }
    };

    const physicsStep = (dt: number) => {
      const keys = keysRef.current;
      const rocket = sim.rocket;
      const activeMission = missionRef.current;

      if (sim.state === "ready") {
        if (keys["Space"]) {
          const nextState: FlightState =
            activeMission.mode === "landing" ? "flight" : "ignition";
          sim.state = nextState;
          sim.flightTime = 0;
          setUiState(nextState);
          setManifestOpen(false);
        }
        return;
      }
      if (sim.state !== "ignition" && sim.state !== "flight") return;
      if (!rocket.alive) return;

      sim.flightTime += dt;

      let targetThrottle = keys["Space"] ? 1 : 0;
      if (keys["ArrowDown"]) targetThrottle = 0;
      if (rocket.fuel <= 0) targetThrottle = 0;
      if (targetThrottle > rocket.throttle) {
        rocket.throttle = Math.min(targetThrottle, rocket.throttle + THROTTLE_UP_RATE * dt);
      } else {
        rocket.throttle = Math.max(targetThrottle, rocket.throttle - THROTTLE_DOWN_RATE * dt);
      }

      const fuelMass = (rocket.fuel / 100) * FUEL_MASS_MAX;
      const mass = DRY_MASS + fuelMass;

      let angAcc = 0;
      if (keys["ArrowLeft"]) angAcc -= TORQUE / mass;
      if (keys["ArrowRight"]) angAcc += TORQUE / mass;
      rocket.angVel += angAcc * dt;
      rocket.angVel *= Math.exp(-ANG_DAMP * dt);
      rocket.angle += rocket.angVel * dt;
      if (rocket.angle > MAX_TILT) {
        rocket.angle = MAX_TILT;
        if (rocket.angVel > 0) rocket.angVel = 0;
      }
      if (rocket.angle < -MAX_TILT) {
        rocket.angle = -MAX_TILT;
        if (rocket.angVel < 0) rocket.angVel = 0;
      }

      if (rocket.fuel > 0) {
        rocket.fuel = Math.max(0, rocket.fuel - rocket.throttle * FUEL_RATE * dt);
      }

      const thrustAccel = (rocket.throttle * THRUST_FORCE) / mass;
      const fx = Math.sin(rocket.angle) * thrustAccel;
      const fy = Math.cos(rocket.angle) * thrustAccel;

      const alt = Math.max(0, rocket.y);
      const rho = 1.225 * Math.exp(-alt / SCALE_H);
      const spd = Math.hypot(rocket.vx, rocket.vy);
      const dragX = -DRAG_K * rho * spd * rocket.vx;
      const dragY = -DRAG_K * rho * spd * rocket.vy;

      let windX = 0;
      if (activeMission.windMax > 0 && rocket.y > 500) {
        windX =
          Math.sin(rocket.y * 0.0012 + sim.flightTime * 0.35) *
          Math.min(activeMission.windMax, ((rocket.y - 500) / 1400) * activeMission.windMax);
      }
      sim.windX = windX;

      const ax = fx + dragX + windX;
      const ay = fy + dragY - G;
      rocket.vx += ax * dt;
      rocket.vy += ay * dt;
      rocket.x += rocket.vx * dt;
      rocket.y += rocket.vy * dt;

      // Target altitude objective check
      if (!targetAltReachedRef.current && rocket.y >= activeMission.targetAlt) {
        targetAltReachedRef.current = true;
        setTargetAltReached(true);
      }

      // Telemetry Gate (ring) collection
      for (const gate of activeMission.gates) {
        if (collectedGatesRef.current.has(gate.id)) continue;
        const d = Math.hypot(rocket.x - gate.x, rocket.y - gate.y);
        if (d <= gate.radius) {
          collectedGatesRef.current.add(gate.id);
          rocket.fuel = Math.min(100, rocket.fuel + gate.fuelBonus);
          setGateCount(collectedGatesRef.current.size);
          // Particle burst on gate pass
          for (let i = 0; i < 18; i++) {
            const a = (Math.PI * 2 * i) / 18;
            const bSpd = 35 + Math.random() * 45;
            sim.particles.push({
              x: gate.x,
              y: gate.y,
              vx: Math.cos(a) * bSpd,
              vy: Math.sin(a) * bSpd,
              life: 0.9,
              decay: 1.8,
              size: 2.5,
              type: "burst",
            });
          }
        }
      }

      // Ground contact & mission evaluation
      const groundY = getGroundY(rocket.x, activeMission);
      const clearance = rocket.y - ROCKET_R - groundY;

      if (!sim.hasLiftedOff) {
        if (clearance <= 0) {
          rocket.y = groundY + ROCKET_R;
          if (rocket.vy < 0) rocket.vy = 0;
          rocket.vx = 0;
        }
        if (clearance > LIFTOFF_CLEARANCE) {
          sim.hasLiftedOff = true;
        }
        if (sim.state === "ignition" && sim.hasLiftedOff) {
          sim.state = "flight";
          setUiState("flight");
        }
      } else if (clearance < 0) {
        rocket.y = groundY + ROCKET_R;
        const vImpact = Math.abs(rocket.vy);
        const hImpact = Math.abs(rocket.vx);
        const angleDeg = Math.abs(((rocket.angle * 180) / Math.PI) % 360);
        const normAngle = Math.min(angleDeg % 360, 360 - (angleDeg % 360));
        const distFromTargetPad = Math.abs(rocket.x - activeMission.targetPadX);
        const onTargetPad = distFromTargetPad <= activeMission.padHalfWidth + 6;

        rocket.vx = 0;
        rocket.vy = 0;
        rocket.alive = false;
        sim.shake = 14;

        const failures: string[] = [];
        if (vImpact > activeMission.safeV)
          failures.push(`vertical ${vImpact.toFixed(1)} m/s (limit ${activeMission.safeV})`);
        if (hImpact > activeMission.safeH)
          failures.push(`horizontal ${hImpact.toFixed(1)} m/s (limit ${activeMission.safeH})`);
        if (normAngle > activeMission.safeAngle)
          failures.push(`tilt ${normAngle.toFixed(0)}° (limit ${activeMission.safeAngle}°)`);

        if (failures.length > 0) {
          finishMission(false, false, `Exceeded landing envelope: ${failures.join(" · ")}.`, null);
        } else if (!targetAltReachedRef.current) {
          finishMission(
            true,
            false,
            `Safe touchdown, but apogee ${Math.round(sim.stats.maxAlt)} m fell short of target ${activeMission.targetAlt.toLocaleString()} m.`,
            null
          );
        } else if (!onTargetPad) {
          if (activeMission.isOcean) {
            finishMission(
              false,
              false,
              `Ocean splashdown — missed Drone Ship ${activeMission.targetPadName} by ${Math.round(distFromTargetPad)} m.`,
              null
            );
          } else {
            finishMission(
              true,
              false,
              `Safe touchdown, but ${Math.round(distFromTargetPad)} m off target pad ${activeMission.targetPadName}.`,
              null
            );
          }
        } else {
          const allGates = collectedGatesRef.current.size === activeMission.gates.length;
          let grade: MissionGrade = "B";
          if (allGates && vImpact <= 6.5 && rocket.fuel >= 15) grade = "S";
          else if (collectedGatesRef.current.size >= 1 || rocket.fuel >= 10) grade = "A";

          finishMission(
            true,
            true,
            `${activeMission.targetPadName} recovery nominal at ${vImpact.toFixed(1)} m/s vertical, ${hImpact.toFixed(1)} m/s horizontal.`,
            grade
          );
        }
      }

      if (sim.state === "ignition") sim.phase = "IGNITION";
      else if (sim.state === "flight") {
        if (rocket.vy > 1) sim.phase = "ASCENT";
        else if (rocket.vy < -1) sim.phase = "DESCENT";
        else sim.phase = "APOGEE";
      }

      // Sky portfolio beacon unlocks
      for (const beacon of beacons) {
        if (rocket.y >= beacon.altitude && !unlockedSetRef.current.has(beacon.id)) {
          unlockedSetRef.current.add(beacon.id);
          setUnlockedIds(Array.from(unlockedSetRef.current));
          setActiveBeacon(beacon);
        }
      }

      const targetCamX = rocket.x + rocket.vx * 0.8;
      const targetCamY = rocket.y + rocket.vy * 0.8 + 55;
      sim.camera.x += (targetCamX - sim.camera.x) * (1 - Math.exp(-dt * 3));
      sim.camera.y += (targetCamY - sim.camera.y) * (1 - Math.exp(-dt * 3));

      sim.stats.maxAlt = Math.max(sim.stats.maxAlt, rocket.y);
      sim.stats.maxSpeed = Math.max(sim.stats.maxSpeed, spd);
      sim.shake *= Math.exp(-dt * 4);
      const shakeTarget = Math.max(0, thrustAccel - G * 0.6) * 0.055;
      sim.shake = Math.max(sim.shake, shakeTarget);

      if (rocket.throttle > 0.08 && sim.particles.length < 480) {
        const plumeLenFactor = 1 + (1 - rho / 1.225) * 1.8;
        const tailX = rocket.x - Math.sin(rocket.angle) * 9;
        const tailY = rocket.y - Math.cos(rocket.angle) * 9;
        const count = Math.max(1, Math.round(rocket.throttle * 3));
        for (let i = 0; i < count; i++) {
          const spread = (Math.random() - 0.5) * 0.42;
          const dirX = Math.sin(rocket.angle + spread);
          const dirY = Math.cos(rocket.angle + spread);
          const speed =
            (30 + Math.random() * 28) * (0.4 + rocket.throttle * 0.6) * plumeLenFactor;
          sim.particles.push({
            x: tailX,
            y: tailY,
            vx: -dirX * speed + rocket.vx * 0.5,
            vy: -dirY * speed + rocket.vy * 0.5,
            life: 1.0,
            decay: 2.3 + Math.random(),
            size: (2 + Math.random() * 2.8) * (0.5 + rocket.throttle * 0.5),
            type: "exhaust",
          });
        }
      }

      if (spd > 50 && Math.random() < 0.28 && sim.particles.length < 480) {
        sim.particles.push({
          x: rocket.x + (Math.random() - 0.5) * 800,
          y: rocket.y + (Math.random() - 0.5) * 600,
          vx: -rocket.vx * 0.2,
          vy: -rocket.vy * 0.2,
          life: 0.45,
          decay: 2.0,
          size: 10 + Math.random() * 18,
          type: "streak",
        });
      }
    };

    const render = () => {
      const W = sim.width;
      const H = sim.height;
      const activeMission = missionRef.current;
      const isLight = isLightRef.current;
      const { rocket, camera, particles, stars, clouds, shake } = sim;

      ctx.clearRect(0, 0, W, H);
      const shX = (Math.random() - 0.5) * shake;
      const shY = (Math.random() - 0.5) * shake;

      ctx.save();
      ctx.translate(shX, shY);

      // Sky gradient:
      // In Light Mode: Starts at portfolio off-white (#f8f9fb) with subtle titanium hue,
      // transitioning smoothly through high troposphere/stratosphere into deep aerospace orbital navy (#0f172a / #0b1220).
      // In Dark Mode: Pure SpaceX obsidian aerospace theme (#000000).
      const alt = Math.max(0, rocket.y);
      const t = Math.min(1, alt / 5500);
      const skyIsBright = isLight && t < 0.6;

      if (isLight) {
        // High-altitude ascent: off-white ceramic (#f8f9fb) transitioning into deep space navy
        const topR = Math.round(241 * (1 - t) + 11 * t);
        const topG = Math.round(245 * (1 - t) + 18 * t);
        const topB = Math.round(249 * (1 - t) + 32 * t);
        const botR = Math.round(248 * (1 - t) + 23 * t);
        const botG = Math.round(249 * (1 - t) + 37 * t);
        const botB = Math.round(251 * (1 - t) + 84 * t);
        const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
        skyGrad.addColorStop(0, `rgb(${topR}, ${topG}, ${topB})`);
        skyGrad.addColorStop(1, `rgb(${botR}, ${botG}, ${botB})`);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, W, H);
      } else {
        const v = Math.round(13 * (1 - t));
        ctx.fillStyle = `rgb(${v}, ${v}, ${Math.round(17 * (1 - t))})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Minimalist Aerospace altitude strata lines (every 500 m)
      const gridStep = 500;
      const startAlt = Math.floor((camera.y - H / (2 * PX)) / gridStep) * gridStep;
      const endAlt = camera.y + H / (2 * PX);
      ctx.strokeStyle = skyIsBright
        ? "rgba(11, 18, 32, 0.04)"
        : "rgba(255, 255, 255, 0.03)";
      ctx.lineWidth = 1;
      ctx.font = "500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
      for (let gAlt = Math.max(gridStep, startAlt); gAlt <= endAlt; gAlt += gridStep) {
        const sy = H / 2 - (gAlt - camera.y) * PX;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(W, sy);
        ctx.stroke();

        ctx.fillStyle = skyIsBright ? "rgba(11, 18, 32, 0.22)" : "rgba(255, 255, 255, 0.2)";
        ctx.fillText(`${gAlt.toLocaleString()} M`, 12, sy - 4);
      }

      // Stars (fade in above 350m in dark mode, or above 2200m upper stratosphere in light mode)
      const starStartAlt = isLight ? 2200 : 350;
      if (alt > starStartAlt) {
        const opacity = Math.min(0.95, (alt - starStartAlt) / 2800);
        const offsetX = -camera.x * 0.06 * PX;
        const offsetY = camera.y * 0.06 * PX;
        for (const star of stars) {
          let x = (star.x * W + offsetX) % W;
          if (x < 0) x += W;
          let y = (star.y * H + offsetY) % H;
          if (y < 0) y += H;
          ctx.fillStyle = `rgba(255, 255, 255, ${opacity * star.b})`;
          ctx.fillRect(x, y, star.sz, star.sz);
        }
      }

      // Subtle atmospheric vapor wisps (clean and non-intrusive)
      if (alt < 5000) {
        const opacity = Math.min(1, (5000 - alt) / 3500) * (isLight ? 0.2 : 0.04);
        const cloudParallax = 0.55;
        ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        for (const cloud of clouds) {
          const sx = W / 2 + (cloud.x - camera.x * cloudParallax) * PX;
          const sy = H / 2 - (cloud.y - camera.y * cloudParallax) * PX;
          if (sx > -300 && sx < W + 300 && sy > -100 && sy < H + 100) {
            ctx.beginPath();
            ctx.ellipse(sx, sy, cloud.size * 1.6, cloud.size * 0.3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Target Apogee Line (ascent missions only)
      if (activeMission.mode === "ascent") {
        const targetSy = H / 2 - (activeMission.targetAlt - camera.y) * PX;
        if (targetSy > -40 && targetSy < H + 40) {
          ctx.save();
          ctx.setLineDash([8, 6]);
          ctx.strokeStyle = targetAltReachedRef.current
            ? isLight
              ? "rgba(21, 128, 61, 0.85)"
              : "rgba(52, 211, 153, 0.75)"
            : skyIsBright
              ? "rgba(15, 23, 42, 0.55)"
              : "rgba(255, 255, 255, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, targetSy);
          ctx.lineTo(W, targetSy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textAlign = "center";
          ctx.fillStyle = targetAltReachedRef.current
            ? isLight
              ? "#15803d"
              : "#34d399"
            : skyIsBright
              ? "#0f172a"
              : "#ffffff";
          ctx.fillText(
            targetAltReachedRef.current
              ? `TARGET APOGEE REACHED // ${activeMission.targetAlt.toLocaleString()} M`
              : `TARGET APOGEE // ${activeMission.targetAlt.toLocaleString()} M`,
            W / 2,
            targetSy - 8
          );
          ctx.restore();
        }
      }

      // Sleek Minimal Aerospace Skill Waypoint Reticles
      for (let bIdx = 0; bIdx < beacons.length; bIdx++) {
        const beacon = beacons[bIdx]!;
        const sy = H / 2 - (beacon.altitude - camera.y) * PX;
        if (sy < -60 || sy > H + 60) continue;

        const dist = Math.abs(rocket.y - beacon.altitude);
        const unlocked = unlockedSetRef.current.has(beacon.id);
        const proximity = Math.max(0.25, Math.min(1, 1 - dist / 700));
        const alpha = unlocked ? Math.max(0.7, proximity) : proximity;

        // Dynamic contrast: uses dark ink when sky is bright
        const isBeaconDarkInk = skyIsBright && beacon.altitude < 3200;

        // Staggered layout left/right of center corridor, clamped safely within screen
        const staggerOffset = (bIdx % 2 === 0 ? -1 : 1) * Math.min(220, W * 0.24);
        const waypointX = Math.max(120, Math.min(W - 120, W / 2 + staggerOffset));
        const cardW = Math.min(186, W - 32);
        const cardH = 26;
        const cardLeft = waypointX - cardW / 2;
        const cardTop = sy - cardH / 2;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Subtle side alignment tick marks
        ctx.strokeStyle = isBeaconDarkInk
          ? `rgba(15, 23, 42, ${unlocked ? 0.3 : 0.12})`
          : `rgba(255, 255, 255, ${unlocked ? 0.35 : 0.15})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cardLeft - 16, sy);
        ctx.lineTo(cardLeft, sy);
        ctx.moveTo(cardLeft + cardW, sy);
        ctx.lineTo(cardLeft + cardW + 16, sy);
        ctx.stroke();

        // Waypoint indicator dot
        ctx.fillStyle = unlocked
          ? (isLight ? "#15803d" : "#34d399")
          : (isBeaconDarkInk ? "#1d4ed8" : "#60a5fa");
        ctx.beginPath();
        ctx.arc(cardLeft - 18, sy, 1.8, 0, Math.PI * 2);
        ctx.arc(cardLeft + cardW + 18, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Compact translucent waypoint pill
        ctx.fillStyle = isLight
          ? "rgba(255, 255, 255, 0.85)"
          : "rgba(10, 10, 10, 0.82)";
        ctx.fillRect(cardLeft, cardTop, cardW, cardH);

        // Technical border with status tint
        ctx.strokeStyle = unlocked
          ? (isLight ? "rgba(21, 128, 61, 0.55)" : "rgba(52, 211, 153, 0.55)")
          : (isLight ? "rgba(11, 18, 32, 0.12)" : "rgba(255, 255, 255, 0.14)");
        ctx.lineWidth = 1;
        ctx.strokeRect(cardLeft, cardTop, cardW, cardH);

        // Top subtext: [SKL-01 · 120 M] + [ACQUIRED / LOCKED]
        ctx.font = "600 7.5px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = unlocked
          ? (isLight ? "#15803d" : "#34d399")
          : (isBeaconDarkInk ? "#1d4ed8" : "#93c5fd");
        ctx.textAlign = "left";
        ctx.fillText(`${beacon.code} · ${beacon.altitude.toLocaleString()} M`, cardLeft + 6, cardTop + 9);

        ctx.textAlign = "right";
        ctx.fillStyle = unlocked
          ? (isLight ? "#15803d" : "#34d399")
          : (isBeaconDarkInk ? "#64748b" : "#71717a");
        ctx.fillText(unlocked ? "● ACQUIRED" : "LOCKED", cardLeft + cardW - 6, cardTop + 9);

        // Main Skill Label: e.g. "RAG & HYBRID RETRIEVAL"
        ctx.font = "700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "left";
        ctx.fillStyle = isLight ? "#0b1220" : "#ffffff";
        ctx.fillText(beacon.title, cardLeft + 6, cardTop + 20);

        ctx.restore();
      }

      // Collectible Telemetry Rings (bonus fuel gates)
      for (const gate of activeMission.gates) {
        const collected = collectedGatesRef.current.has(gate.id);
        if (collected) continue;
        const gx = W / 2 + (gate.x - camera.x) * PX;
        const gy = H / 2 - (gate.y - camera.y) * PX;
        const rPx = gate.radius * PX;
        if (gx < -100 || gx > W + 100 || gy < -100 || gy > H + 100) continue;

        const gateDark = isLight && gate.y < 2900;
        ctx.save();
        ctx.strokeStyle = gateDark ? "rgba(29, 78, 216, 0.9)" : "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.moveTo(gx, gy - rPx);
        ctx.lineTo(gx + rPx, gy);
        ctx.lineTo(gx, gy + rPx);
        ctx.lineTo(gx - rPx, gy);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = gateDark ? "rgba(29, 78, 216, 0.3)" : "rgba(255, 255, 255, 0.25)";
        ctx.beginPath();
        ctx.arc(gx, gy, rPx * 0.55, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = gateDark ? "#1d4ed8" : "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(`+${gate.fuelBonus}% FUEL`, gx, gy - rPx - 8);
        ctx.restore();
      }

      // Terrain vs Atlantic Ocean Drone-Ship Surface
      if (activeMission.isOcean) {
        const seaY = H / 2 - (0 - camera.y) * PX;
        if (seaY < H + 20) {
          const seaGrad = ctx.createLinearGradient(0, seaY, 0, H);
          if (isLight) {
            seaGrad.addColorStop(0, "#1e3a8a");
            seaGrad.addColorStop(1, "#0f172a");
          } else {
            seaGrad.addColorStop(0, "#0b111a");
            seaGrad.addColorStop(1, "#030508");
          }
          ctx.fillStyle = seaGrad;
          ctx.fillRect(0, seaY, W, Math.max(0, H - seaY));

          ctx.strokeStyle = isLight
            ? "rgba(255, 255, 255, 0.45)"
            : "rgba(255, 255, 255, 0.22)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 12) {
            const wx = (x - W / 2) / PX + camera.x;
            const wave = Math.sin(wx * 0.04 + sim.flightTime * 2.2) * 1.4;
            if (x === 0) ctx.moveTo(x, seaY + wave);
            else ctx.lineTo(x, seaY + wave);
          }
          ctx.stroke();
        }
      } else {
        const drawMountains = (
          parallax: number,
          fillColor: string,
          strokeColor: string | null,
          freq: number,
          amp: number
        ) => {
          ctx.fillStyle = fillColor;
          ctx.beginPath();
          ctx.moveTo(0, H);
          const groundScreenY = H / 2 - (0 - camera.y) * PX;
          for (let x = 0; x <= W; x += 6) {
            const worldX = (x - W / 2) / (parallax * PX) + camera.x;
            const h =
              (Math.sin(worldX * freq) * amp + Math.sin(worldX * freq * 2.3) * amp * 0.5) *
              parallax;
            ctx.lineTo(x, groundScreenY - h);
          }
          ctx.lineTo(W, H);
          ctx.closePath();
          ctx.fill();
          if (strokeColor) {
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        };
        if (isLight) {
          // Architectural contour ridge lines matching portfolio off-white aesthetic
          drawMountains(0.3, "#eef2f6", "rgba(71, 85, 105, 0.25)", 0.001, 540);
          drawMountains(0.5, "#e2e8f0", "rgba(71, 85, 105, 0.35)", 0.002, 360);
          drawMountains(0.8, "#cbd5e1", "rgba(51, 65, 85, 0.45)", 0.004, 220);
        } else {
          drawMountains(0.3, "#0c0c0f", null, 0.001, 540);
          drawMountains(0.5, "#121216", null, 0.002, 360);
          drawMountains(0.8, "#18181d", null, 0.004, 220);
        }

        // Ground terrain
        ctx.fillStyle = isLight ? "#e2e8f0" : "#080809";
        ctx.strokeStyle = isLight ? "rgba(11, 18, 32, 0.35)" : "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 3) {
          const worldX = (x - W / 2) / PX + camera.x;
          const h = getGroundY(worldX, activeMission);
          ctx.lineTo(x, H / 2 - (h - camera.y) * PX);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Launch Pad (x = 0)
        const pad0X = W / 2 + (0 - camera.x) * PX;
        const pad0Y = H / 2 - (0 - camera.y) * PX;
        if (pad0X > -100 && pad0X < W + 100 && pad0Y > -40 && pad0Y < H + 40) {
          ctx.fillStyle = isLight ? "#ffffff" : "#27272a";
          ctx.fillRect(pad0X - 24, pad0Y, 48, 7);
          if (isLight) {
            ctx.strokeStyle = "#0b1220";
            ctx.lineWidth = 1;
            ctx.strokeRect(pad0X - 24, pad0Y, 48, 7);
          }
        }
      }

      // Target Recovery Pad / Ocean Drone Ship
      const tPadX = W / 2 + (activeMission.targetPadX - camera.x) * PX;
      const tPadY = H / 2 - (0 - camera.y) * PX;
      const tPadW = activeMission.padHalfWidth * 2 * PX;
      if (tPadX > -140 && tPadX < W + 140 && tPadY > -80 && tPadY < H + 80) {
        const beamGrad = ctx.createLinearGradient(tPadX, tPadY, tPadX, tPadY - 140);
        beamGrad.addColorStop(
          0,
          targetAltReachedRef.current
            ? "rgba(22, 163, 74, 0.32)"
            : isLight
              ? "rgba(29, 78, 216, 0.22)"
              : "rgba(255, 255, 255, 0.14)"
        );
        beamGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = beamGrad;
        ctx.fillRect(tPadX - tPadW / 2, tPadY - 140, tPadW, 140);

        if (activeMission.isOcean) {
          ctx.fillStyle = isLight ? "#f8fafc" : "#18181b";
          ctx.beginPath();
          ctx.moveTo(tPadX - tPadW / 2 - 4, tPadY);
          ctx.lineTo(tPadX + tPadW / 2 + 4, tPadY);
          ctx.lineTo(tPadX + tPadW / 2 - 3, tPadY + 10);
          ctx.lineTo(tPadX - tPadW / 2 + 3, tPadY + 10);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = isLight ? "#0b1220" : "rgba(255,255,255,0.55)";
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          ctx.fillStyle = isLight ? "#ffffff" : "#3f3f46";
          ctx.fillRect(tPadX - tPadW / 2, tPadY, tPadW, 8);
          if (isLight) {
            ctx.strokeStyle = "#0b1220";
            ctx.lineWidth = 1;
            ctx.strokeRect(tPadX - tPadW / 2, tPadY, tPadW, 8);
          }
        }
        ctx.fillStyle = targetAltReachedRef.current
          ? isLight ? "#15803d" : "#34d399"
          : isLight
            ? "#1d4ed8"
            : "#ffffff";
        ctx.fillRect(tPadX - tPadW / 2, tPadY, 8, 2.5);
        ctx.fillRect(tPadX + tPadW / 2 - 8, tPadY, 8, 2.5);

        ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = targetAltReachedRef.current
          ? isLight ? "#15803d" : "#34d399"
          : isLight
            ? "#0b1220"
            : "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(
          activeMission.isOcean
            ? `DRONE SHIP ${activeMission.targetPadName}`
            : `TARGET ${activeMission.targetPadName}`,
          tPadX,
          tPadY + 24
        );
      }

      // Particles
      for (const p of particles) {
        const sx = W / 2 + (p.x - camera.x) * PX;
        const sy = H / 2 - (p.y - camera.y) * PX;
        if (p.type === "exhaust") {
          const green = Math.floor(135 + p.life * 95);
          const blue = Math.floor(30 + p.life * 90);
          ctx.fillStyle = `rgba(255, ${green}, ${blue}, ${p.life * 0.92})`;
          ctx.beginPath();
          ctx.arc(sx, sy, p.size * p.life, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.type === "burst") {
          ctx.fillStyle = skyIsBright
            ? `rgba(29, 78, 216, ${p.life})`
            : `rgba(255, 255, 255, ${p.life})`;
          ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
        } else {
          ctx.strokeStyle = skyIsBright
            ? `rgba(15, 23, 42, ${p.life * 0.22})`
            : `rgba(255, 255, 255, ${p.life * 0.28})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - p.vx * 0.1, sy + p.vy * 0.1);
          ctx.stroke();
        }
      }

      // Falcon-inspired vehicle (crisp slate stroke in daylight so white fuselage pops)
      const rX = W / 2 + (rocket.x - camera.x) * PX;
      const rY = H / 2 - (rocket.y - camera.y) * PX;

      ctx.save();
      ctx.translate(rX, rY);
      ctx.rotate(rocket.angle);

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-3.2, -12, 6.4, 19);
      ctx.beginPath();
      ctx.moveTo(-3.2, -12);
      ctx.quadraticCurveTo(0, -21, 3.2, -12);
      ctx.closePath();
      ctx.fill();
      if (isLight) {
        ctx.strokeStyle = "#0b1220";
        ctx.lineWidth = 1;
        ctx.strokeRect(-3.2, -12, 6.4, 19);
        ctx.stroke();
      }
      ctx.fillStyle = isLight ? "#0b1220" : "#18181b";
      ctx.fillRect(-3.2, -6, 6.4, 3);
      ctx.fillRect(-5.2, -5.5, 2, 2);
      ctx.fillRect(3.2, -5.5, 2, 2);
      // Animated carbon landing legs (deploy smoothly below 180 m altitude)
      const legDeploy = Math.max(0, Math.min(1, (180 - alt) / 90));
      const legSpread = 3.2 + legDeploy * 4.2;
      const legDrop = 6 + legDeploy * 3.8;
      ctx.strokeStyle = isLight ? "#0b1220" : "#d4d4d8";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-3, 4.5);
      ctx.lineTo(-legSpread, legDrop);
      ctx.moveTo(3, 4.5);
      ctx.lineTo(legSpread, legDrop);
      ctx.stroke();
      ctx.fillStyle = isLight ? "#334155" : "#52525b";
      ctx.fillRect(-2, 7, 4, 2);

      ctx.restore();
      ctx.restore();
    };

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;

    const loop = (time: number) => {
      const frameTime = Math.min(0.1, Math.max(0, (time - lastTime) / 1000));
      lastTime = time;
      accumulator += frameTime;

      while (accumulator >= FIXED_DT) {
        physicsStep(FIXED_DT);
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const p = sim.particles[i]!;
          p.x += p.vx * FIXED_DT;
          p.y += p.vy * FIXED_DT;
          p.life -= p.decay * FIXED_DT;
          if (p.life <= 0) sim.particles.splice(i, 1);
        }
        accumulator -= FIXED_DT;
      }

      render();

      // Direct HUD DOM mutations
      const activeMission = missionRef.current;
      const spd = Math.hypot(sim.rocket.vx, sim.rocket.vy);
      const vSpd = Math.abs(sim.rocket.vy);
      const hSpd = Math.abs(sim.rocket.vx);
      const angleDeg = Math.abs(((sim.rocket.angle * 180) / Math.PI) % 360);
      const tilt = Math.min(angleDeg % 360, 360 - (angleDeg % 360));
      const dxPad = activeMission.targetPadX - sim.rocket.x;

      if (statusElRef.current) statusElRef.current.textContent = sim.phase;
      if (altElRef.current)
        altElRef.current.textContent = `${Math.max(0, sim.rocket.y).toFixed(0)} m`;
      if (spdElRef.current) spdElRef.current.textContent = `${spd.toFixed(1)} m/s`;
      if (apogeeElRef.current)
        apogeeElRef.current.textContent = `${sim.stats.maxAlt.toFixed(0)} m`;
      if (windElRef.current) {
        const w = sim.windX;
        windElRef.current.textContent =
          Math.abs(w) < 0.1 ? "CALM" : `${w > 0 ? "→" : "←"} ${Math.abs(w).toFixed(1)} m/s`;
      }
      if (padNavElRef.current) {
        if (Math.abs(dxPad) <= activeMission.padHalfWidth) {
          padNavElRef.current.textContent = `ALIGNED ${activeMission.targetPadName}`;
          padNavElRef.current.style.color = isLightRef.current ? "#15803d" : "#34d399";
        } else {
          padNavElRef.current.textContent = `${dxPad > 0 ? "→" : "←"} ${Math.abs(dxPad).toFixed(0)} m`;
          padNavElRef.current.style.color = isLightRef.current ? "#0b1220" : "#ffffff";
        }
      }
      if (burnGuideElRef.current) {
        if (sim.rocket.vy < -2 && sim.rocket.y > 10) {
          const curMass = DRY_MASS + (sim.rocket.fuel / 100) * FUEL_MASS_MAX;
          const netDecel = Math.max(2, THRUST_FORCE / curMass - G);
          const stopDist = (vSpd * vSpd) / (2 * netDecel);
          const ratio = sim.rocket.y / Math.max(1, stopDist);
          if (sim.rocket.y < 140 && vSpd <= activeMission.safeV) {
            burnGuideElRef.current.textContent = "FINAL APPROACH";
            burnGuideElRef.current.style.color = isLightRef.current ? "#15803d" : "#34d399";
          } else if (ratio <= 1.35) {
            burnGuideElRef.current.textContent = "BURN NOW";
            burnGuideElRef.current.style.color = isLightRef.current ? "#dc2626" : "#f87171";
          } else {
            burnGuideElRef.current.textContent = `COAST (${Math.round(stopDist)} m)`;
            burnGuideElRef.current.style.color = isLightRef.current ? "#b45309" : "#fbbf24";
          }
        } else {
          burnGuideElRef.current.textContent = "STANDBY";
          burnGuideElRef.current.style.color = isLightRef.current ? "#64748b" : "#71717a";
        }
      }
      if (landingVRef.current) {
        landingVRef.current.textContent = `V ${vSpd.toFixed(1)}`;
        landingVRef.current.style.color =
          vSpd <= activeMission.safeV
            ? isLightRef.current
              ? "#15803d"
              : "#34d399"
            : isLightRef.current
              ? "#dc2626"
              : "#f87171";
      }
      if (landingHRef.current) {
        landingHRef.current.textContent = `H ${hSpd.toFixed(1)}`;
        landingHRef.current.style.color =
          hSpd <= activeMission.safeH
            ? isLightRef.current
              ? "#15803d"
              : "#34d399"
            : isLightRef.current
              ? "#dc2626"
              : "#f87171";
      }
      if (landingTiltRef.current) {
        landingTiltRef.current.textContent = `T ${tilt.toFixed(0)}°`;
        landingTiltRef.current.style.color =
          tilt <= activeMission.safeAngle
            ? isLightRef.current
              ? "#15803d"
              : "#34d399"
            : isLightRef.current
              ? "#dc2626"
              : "#f87171";
      }
      if (fuelFillRef.current) {
        fuelFillRef.current.style.width = `${sim.rocket.fuel}%`;
        fuelFillRef.current.style.backgroundColor =
          sim.rocket.fuel < 20
            ? "#dc2626"
            : isLightRef.current
              ? "#0b1220"
              : "#ffffff";
      }
      if (throttleFillRef.current) {
        throttleFillRef.current.style.width = `${sim.rocket.throttle * 100}%`;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [beacons, resetSimulation]);

  const handleTouchStart = useCallback(
    (code: string) => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      if (code === "Space") triggerLaunch();
      keysRef.current[code] = true;
    },
    [triggerLaunch]
  );

  const handleTouchEnd = useCallback(
    (code: string) => (e: React.PointerEvent<HTMLButtonElement>) => {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      keysRef.current[code] = false;
    },
    []
  );

  const hasNextMission = missionIdx < MISSIONS.length - 1;

  return (
    <div
      ref={containerRef}
      className="relative h-[calc(100dvh-64px)] min-h-[280px] w-full overflow-hidden bg-background text-foreground select-none sm:min-h-[420px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top-left Minimalist Flight Telemetry HUD */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 w-[166px] border border-border-strong/60 bg-card/85 p-2 shadow-e1 backdrop-blur-md sm:left-6 sm:top-6 sm:w-[244px] sm:p-3">
        <div className="flex items-center justify-between gap-1.5 border-b border-border/70 pb-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-muted sm:pb-2 sm:text-[9px] sm:tracking-[0.16em]">
          <span className="truncate font-semibold text-foreground">
            {mission.code} {"//"} {mission.name}
          </span>
          <span ref={statusElRef} className="shrink-0 font-semibold text-brand-600 dark:text-brand-300">
            READY
          </span>
        </div>

        {/* Primary Flight Instruments (ALT & SPD) */}
        <div className="mt-2.5 flex items-baseline justify-between font-mono">
          <div>
            <span className="text-[9px] uppercase tracking-[0.14em] text-ink-faint">ALT</span>
            <span ref={altElRef} className="block text-base font-bold tabular-nums text-foreground">
              0 m
            </span>
          </div>
          <div className="text-right">
            <span className="text-[9px] uppercase tracking-[0.14em] text-ink-faint">VEL</span>
            <span ref={spdElRef} className="block text-base font-bold tabular-nums text-foreground">
              0.0 m/s
            </span>
          </div>
        </div>

        {/* Fuel Gauge */}
        <div className="mt-2 space-y-1">
          <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
            <span>FUEL</span>
            <span ref={apogeeElRef} className="text-ink-muted">0 m</span>
          </div>
          <div className="h-1 w-full overflow-hidden border border-border bg-bg-subtle">
            <div
              ref={fuelFillRef}
              className="h-full bg-foreground transition-colors duration-200"
              style={{ width: "100%" }}
            />
          </div>
        </div>

        {/* Compact Flight Nav & Guidance Strip */}
        <div className="mt-2 flex items-center justify-between gap-1 border-t border-border/70 pt-1.5 font-mono text-[8.5px] tabular-nums sm:mt-2.5 sm:pt-2 sm:text-[9px]">
          <span ref={windElRef} className="hidden text-ink-muted sm:inline">CALM</span>
          <span ref={padNavElRef} className="truncate font-semibold text-foreground">PAD 0 m</span>
          {mission.mode === "landing" ? (
            <span ref={burnGuideElRef} className="shrink-0 font-semibold text-ink-muted">STANDBY</span>
          ) : (
            <span className={targetAltReached ? "shrink-0 font-semibold text-success" : "shrink-0 text-ink-muted"}>
              {targetAltReached ? "REACHED" : `${mission.targetAlt.toLocaleString()} M`}
            </span>
          )}
        </div>

        {/* Landing Assist meters */}
        <div className="mt-1.5 flex items-center justify-between border-t border-border/50 pt-1.5 font-mono text-[9px] tabular-nums">
          <span ref={landingVRef} className="text-success">V 0.0</span>
          <span ref={landingHRef} className="text-success">H 0.0</span>
          <span ref={landingTiltRef} className="text-success">T 0°</span>
        </div>
      </div>

      {/* Top-right Sleek Actions Capsule */}
      <div className="absolute right-2.5 top-2.5 z-20 flex items-center border border-border-strong/60 bg-card/85 p-0.5 shadow-e1 backdrop-blur-md sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={() => setManifestOpen((prev) => !prev)}
          className="inline-flex h-8 items-center gap-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground transition-colors hover:bg-bg-subtle sm:px-2.5 sm:tracking-[0.14em]"
        >
          <List className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden min-[420px]:inline">Skills </span>
          <span className="tabular-nums">{unlockedIds.length}/{beacons.length}</span>
        </button>
        <div className="h-4 w-px bg-border" />
        <button
          type="button"
          onClick={resetSimulation}
          aria-label="Restart mission"
          title="Restart (R)"
          className="inline-flex size-8 items-center justify-center text-foreground transition-colors hover:bg-bg-subtle"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Active Sky Skill Acquired HUD Pill */}
      {activeBeacon && (uiState === "flight" || uiState === "ignition") && !manifestOpen ? (
        <aside className="pointer-events-auto absolute inset-x-3 bottom-20 z-20 border border-border-strong/70 bg-card/90 p-2.5 shadow-e2 backdrop-blur-md sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-16 sm:w-[min(260px,calc(100vw-2rem))] animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.14em]">
            <span className="flex items-center gap-1 font-semibold text-success">
              <Check className="size-3" aria-hidden="true" />
              {activeBeacon.code} ACQUIRED
            </span>
            <button
              type="button"
              onClick={() => setActiveBeacon(null)}
              aria-label="Dismiss skill notification"
              className="text-ink-faint transition-colors hover:text-foreground"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </div>
          <h2 className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[0.04em] text-foreground">
            {activeBeacon.title}
          </h2>
          <p className="mt-0.5 font-mono text-[9px] text-ink-muted">
            {activeBeacon.subtitle}
          </p>
        </aside>
      ) : null}

      {/* Sky Manifest Drawer */}
      {manifestOpen ? (
        <div
          role="dialog"
          aria-label="Sky skills manifest"
          className="absolute right-4 top-16 z-30 max-h-[calc(100%-6rem)] w-[min(340px,calc(100vw-2rem))] overflow-y-auto border border-border-strong bg-card/95 p-3.5 shadow-e3 backdrop-blur-md sm:right-6 branded-scrollbar"
        >
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground">
              ENGINEERING SKILLS ({unlockedIds.length}/{beacons.length})
            </p>
            <button
              type="button"
              onClick={() => setManifestOpen(false)}
              aria-label="Close manifest"
              className="inline-flex size-7 items-center justify-center text-ink-muted hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <ul className="mt-2.5 divide-y divide-border/60">
            {beacons.map((b) => {
              const unlocked = unlockedIds.includes(b.id);
              return (
                <li key={b.id} className="py-2.5">
                  <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em]">
                    <span className="text-ink-muted">
                      {b.code} · {b.altitude.toLocaleString()} M
                    </span>
                    <span className={unlocked ? "text-success font-semibold" : "text-ink-faint"}>
                      {unlocked ? "ACQUIRED" : "LOCKED"}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs font-semibold uppercase tracking-[0.04em] text-foreground">
                    {b.title}
                  </p>
                  <p className="mt-0.5 font-mono text-[9px] text-brand-600 dark:text-brand-300">{b.subtitle}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{b.detail}</p>
                  <Link
                    href={b.href}
                    className="mt-1.5 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.14em] text-foreground hover:underline"
                  >
                    {b.cta}
                    <ArrowUpRight className="size-3" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {/* Bottom Integrated Flight Control Rail (Fine-pointer desktop) */}
      <div className="pointer-events-none absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-3 border border-border-strong/60 bg-card/85 px-4 py-1.5 shadow-e1 backdrop-blur-md [@media(hover:hover)_and_(pointer:fine)]:sm:flex">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">THRUST</span>
          <div className="h-1.5 w-24 overflow-hidden border border-border bg-bg-subtle">
            <div ref={throttleFillRef} className="h-full bg-foreground" style={{ width: "0%" }} />
          </div>
        </div>
        <div className="h-3 w-px bg-border" />
        <p className="whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.16em] text-ink-muted">
          SPACE THRUST · ← → GIMBAL · ↓ CUT · R RESTART
        </p>
      </div>

      {/* Touch Controls for Mobile / Coarse-pointer Tablets & Landscape Phones */}
      {uiState !== "ready" ? (
        <div className="absolute inset-x-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-2 [@media(hover:hover)_and_(pointer:fine)]:sm:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={handleTouchStart("ArrowLeft")}
              onPointerUp={handleTouchEnd("ArrowLeft")}
              onPointerCancel={handleTouchEnd("ArrowLeft")}
              aria-label="Rotate left"
              className="touch-none inline-flex size-11 items-center justify-center border border-border-strong/60 bg-card/80 text-foreground shadow-e1 backdrop-blur-md active:bg-foreground active:text-background"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onPointerDown={handleTouchStart("ArrowRight")}
              onPointerUp={handleTouchEnd("ArrowRight")}
              onPointerCancel={handleTouchEnd("ArrowRight")}
              aria-label="Rotate right"
              className="touch-none inline-flex size-11 items-center justify-center border border-border-strong/60 bg-card/80 text-foreground shadow-e1 backdrop-blur-md active:bg-foreground active:text-background"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={handleTouchStart("ArrowDown")}
              onPointerUp={handleTouchEnd("ArrowDown")}
              onPointerCancel={handleTouchEnd("ArrowDown")}
              aria-label="Cut throttle"
              className="touch-none inline-flex h-11 items-center gap-1 border border-border-strong/60 bg-card/80 px-2.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-muted shadow-e1 backdrop-blur-md active:bg-foreground active:text-background"
            >
              <Square className="size-3" aria-hidden="true" />
              CUT
            </button>
            <button
              type="button"
              onPointerDown={handleTouchStart("Space")}
              onPointerUp={handleTouchEnd("Space")}
              onPointerCancel={handleTouchEnd("Space")}
              aria-label="Engage thrust"
              className="touch-none inline-flex h-11 items-center gap-1.5 border border-foreground bg-foreground px-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-background shadow-e1 active:opacity-85"
            >
              <Flame className="size-3.5" aria-hidden="true" />
              THRUST
            </button>
          </div>
        </div>
      ) : null}

      {/* Mission Briefing / Debrief Overlay */}
      {uiState === "ready" || uiState === "landed" || uiState === "crashed" ? (
        <div className="absolute inset-0 z-20 flex justify-center overflow-y-auto bg-background/70 p-3 backdrop-blur-xs sm:p-6">
          <div className="my-auto w-full max-w-2xl border border-border-strong bg-card/95 p-4 shadow-e3 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
              <span>
                {brandName} {"//"} {legalName}
              </span>
              <span>
                {Object.keys(completedGrades).length}/{MISSIONS.length} MISSIONS CLEARED
              </span>
            </div>

            {/* 6-Mission Selector Strip (M-01..M-04 Ascent + M-05..M-06 Landing) */}
            <div className="mt-4 grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3">
              {MISSIONS.map((m, idx) => {
                const selected = idx === missionIdx;
                const grade = completedGrades[m.id];
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectMission(idx)}
                    className={cn(
                      "flex flex-col items-start gap-1 p-3 text-left transition-colors",
                      selected
                        ? "bg-foreground text-background"
                        : "bg-card text-foreground hover:bg-bg-subtle"
                    )}
                  >
                    <div className="flex w-full items-center justify-between font-mono text-[10px] font-semibold tracking-[0.14em]">
                      <span>{m.code}</span>
                      {grade ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px]",
                            selected
                              ? "bg-background text-foreground"
                              : "border border-success/40 bg-success-tint text-success"
                          )}
                        >
                          <Check className="size-2.5" aria-hidden="true" />
                          {grade}
                        </span>
                      ) : null}
                    </div>
                    <span className="font-heading text-xs font-semibold uppercase tracking-[0.04em]">
                      {m.name}
                    </span>
                    <span
                      className={cn(
                        "font-mono text-[10px]",
                        selected ? "text-background/75" : "text-ink-faint"
                      )}
                    >
                      {m.targetAlt.toLocaleString()} m · {m.targetPadName}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Briefing or Debrief Body */}
            <div className="mt-6 text-center">
              <div className="flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">
                <Target className="size-3.5 text-foreground" aria-hidden="true" />
                <span>
                  {mission.code} {"//"} {mission.name}
                </span>
                {lastGrade ? (
                  <span className="border border-success/50 bg-success-tint px-2 py-0.5 text-success">
                    GRADE {lastGrade}
                  </span>
                ) : null}
              </div>

              <h1 className="mt-2 font-heading text-2xl font-semibold uppercase tracking-[0.12em] text-foreground sm:text-3xl">
                {uiState === "ready"
                  ? "MISSION BRIEFING"
                  : missionCleared
                    ? "MISSION COMPLETE"
                    : uiState === "landed"
                      ? "OBJECTIVE INCOMPLETE"
                      : "LOSS OF VEHICLE"}
              </h1>

              {uiState === "ready" ? (
                <>
                  <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-ink-muted">
                    {mission.objective}
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-px border border-border bg-border font-mono text-xs min-[380px]:grid-cols-3">
                    <div className="bg-bg-subtle p-2.5">
                      <p className="text-[10px] tracking-[0.12em] text-ink-faint">
                        {mission.mode === "landing" ? "ENTRY ALT" : "TARGET ALT"}
                      </p>
                      <p className="mt-0.5 font-semibold text-foreground">
                        {mission.targetAlt.toLocaleString()} m
                      </p>
                    </div>
                    <div className="bg-bg-subtle p-2.5">
                      <p className="text-[10px] tracking-[0.12em] text-ink-faint">
                        {mission.isOcean ? "DRONE SHIP" : "RECOVERY PAD"}
                      </p>
                      <p className="mt-0.5 font-semibold text-foreground">
                        {mission.targetPadName}{" "}
                        {mission.isOcean
                          ? `(±${mission.padHalfWidth} m)`
                          : `(${mission.targetPadX >= 0 ? "+" : ""}${mission.targetPadX} m)`}
                      </p>
                    </div>
                    <div className="bg-bg-subtle p-2.5">
                      <p className="text-[10px] tracking-[0.12em] text-ink-faint">
                        {mission.mode === "landing" ? "START FUEL" : "FUEL RINGS"}
                      </p>
                      <p className="mt-0.5 font-semibold text-foreground">
                        {mission.mode === "landing"
                          ? `${mission.start?.fuel ?? 45}%`
                          : `${mission.gates.length} ${mission.gates.length === 1 ? "RING" : "RINGS"}`}
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-px border border-border bg-border font-mono sm:grid-cols-4">
                    <div className="bg-bg-subtle p-2.5">
                      <p className="text-[10px] tracking-[0.12em] text-ink-faint">APOGEE</p>
                      <p className="mt-0.5 text-xs font-semibold text-foreground">
                        {endStats.maxAlt.toLocaleString()} m
                      </p>
                    </div>
                    <div className="bg-bg-subtle p-2.5">
                      <p className="text-[10px] tracking-[0.12em] text-ink-faint">MAX VEL</p>
                      <p className="mt-0.5 text-xs font-semibold text-foreground">
                        {endStats.maxSpeed} m/s
                      </p>
                    </div>
                    <div className="bg-bg-subtle p-2.5">
                      <p className="text-[10px] tracking-[0.12em] text-ink-faint">RINGS</p>
                      <p className="mt-0.5 text-xs font-semibold text-foreground">
                        {endStats.gates}/{mission.gates.length}
                      </p>
                    </div>
                    <div className="bg-bg-subtle p-2.5">
                      <p className="text-[10px] tracking-[0.12em] text-ink-faint">FUEL</p>
                      <p className="mt-0.5 text-xs font-semibold text-foreground">
                        {endStats.fuel}%
                      </p>
                    </div>
                  </div>
                  {endReason ? (
                    <p className="mt-3 border border-border bg-bg-subtle px-4 py-2.5 font-mono text-xs leading-relaxed text-ink-muted">
                      {endReason}
                    </p>
                  ) : null}
                </>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {uiState === "ready" ? (
                  <button
                    type="button"
                    onClick={triggerLaunch}
                    className="inline-flex h-11 items-center gap-2 border border-foreground bg-foreground px-6 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-background transition-colors hover:bg-transparent hover:text-foreground"
                  >
                    <Flame className="size-4" aria-hidden="true" />
                    Launch {mission.code} (Space)
                  </button>
                ) : (
                  <>
                    {missionCleared && hasNextMission ? (
                      <button
                        type="button"
                        onClick={() => selectMission(missionIdx + 1)}
                        className="inline-flex h-11 items-center gap-2 border border-foreground bg-foreground px-6 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-background transition-colors hover:bg-transparent hover:text-foreground"
                      >
                        Next Mission ({MISSIONS[missionIdx + 1]!.code})
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={resetSimulation}
                      className={cn(
                        "inline-flex h-11 items-center gap-2 border px-6 font-mono text-xs font-semibold uppercase tracking-[0.16em] transition-colors",
                        missionCleared && hasNextMission
                          ? "border-border-strong bg-transparent text-foreground hover:border-foreground hover:bg-bg-subtle"
                          : "border-foreground bg-foreground text-background hover:bg-transparent hover:text-foreground"
                      )}
                    >
                      <RotateCcw className="size-4" aria-hidden="true" />
                      Retry {mission.code} (R)
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setManifestOpen(true)}
                  className="inline-flex h-11 items-center gap-2 border border-border-strong bg-transparent px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-foreground transition-colors hover:border-foreground hover:bg-bg-subtle"
                >
                  <List className="size-4" aria-hidden="true" />
                  Engineering Skills
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
