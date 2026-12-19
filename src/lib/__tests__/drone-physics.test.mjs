import assert from "node:assert/strict";
import test from "node:test";
import {
  computeBatteryPowerFactor,
  computeBatteryRpmFactor,
  computeBatteryVolts,
  computeChargeWatts,
  computeEffectiveBoostMult,
  computeScannerBeamPolygon,
  computeShadowMetrics,
  computeViewportDroneScale,
  evaluateManualPadLanding,
  evaluateReconPhotoCapture,
  normalizeSectorKey,
} from "../drone-constants.ts";
import {
  enforceNoFlyZonePerimeter,
  findSafePointOutsideNfz,
  getNfzHardPadding,
  planSafeAutonomousStep,
} from "../drone-nfz.ts";

const MAZAGON_ZONE = {
  left: 360,
  top: 260,
  right: 760,
  bottom: 420,
  label: "MAZAGON DOCK · NAVAL NO-FLY ZONE",
};

test("normalizeSectorKey maps sector paths and subroutes cleanly", () => {
  assert.equal(normalizeSectorKey("/"), "/");
  assert.equal(normalizeSectorKey("/projects"), "/projects");
  assert.equal(normalizeSectorKey("/projects/my-uav"), "/projects");
  assert.equal(normalizeSectorKey("/experience#timeline"), "/experience");
  assert.equal(normalizeSectorKey("/flight"), null);
});

test("computeViewportDroneScale shrinks proportionately on small phones and expands on wide monitors", () => {
  const smallPhone = computeViewportDroneScale(360, 640);
  const tablet = computeViewportDroneScale(768, 1024);
  const laptop = computeViewportDroneScale(1440, 960);
  const ultrawide = computeViewportDroneScale(2560, 1440);

  assert.ok(smallPhone >= 0.64 && smallPhone < 0.72);
  assert.ok(tablet > smallPhone && tablet < laptop);
  assert.equal(laptop, 1);
  assert.ok(ultrawide > 1 && ultrawide <= 1.12);
});

test("6S LiPo battery sag and CC/CV charging curve behave realistically", () => {
  assert.equal(computeBatteryPowerFactor(80, true), 1);
  assert.equal(computeBatteryPowerFactor(10, false), 1);
  const lowPower = computeBatteryPowerFactor(10, true);
  assert.ok(lowPower < 1 && lowPower >= 0.76);

  const lowRpm = computeBatteryRpmFactor(8, true);
  assert.ok(lowRpm < 1 && lowRpm >= 0.86);

  assert.equal(computeEffectiveBoostMult(1.5, false, 8, lowPower), 1.0);
  assert.ok(computeEffectiveBoostMult(1.5, true, 12, lowPower) < 1.5);

  const fullHoverVolts = computeBatteryVolts(100, 0, false, 0, false);
  const loadedBoostVolts = computeBatteryVolts(100, 1, true, 1, false);
  assert.equal(fullHoverVolts, 25.2);
  assert.ok(loadedBoostVolts < fullHoverVolts);

  assert.equal(computeChargeWatts(50), 65);
  assert.ok(computeChargeWatts(92) < 65 && computeChargeWatts(92) > 0);
  assert.equal(computeChargeWatts(100), 0);
});

test("daylight shadow parallax increases blur/offset and tightens core at cruise altitude", () => {
  const low = computeShadowMetrics(0.1, "flight");
  const high = computeShadowMetrics(1.1, "flight");
  assert.ok(high.dy > low.dy);
  assert.ok(high.dx > low.dx);
  assert.ok(high.blurPx > low.blurPx);
  assert.ok(high.opacity < low.opacity);
  assert.ok(high.scale < low.scale);
});

test("scanner beam polygon tracks off-axis target direction", () => {
  const leftBeam = computeScannerBeamPolygon(-120, 40);
  const rightBeam = computeScannerBeamPolygon(120, 40);
  assert.notEqual(leftBeam, rightBeam);
  assert.ok(leftBeam.startsWith("54,0 66,0 "));
});

test("enforceNoFlyZonePerimeter prevents Sport+Boost tunneling across thin NFZ strip", () => {
  const vw = 1280;
  const vh = 800;
  const { padY } = getNfzHardPadding(vw, vh);
  const thinNfz = {
    left: 300,
    top: 340,
    right: 900,
    bottom: 390,
    label: "MAZAGON DOCK · NAVAL NO-FLY ZONE",
  };

  const state = {
    x: 600,
    y: 440,
    vx: 0,
    vy: 900,
    hoverLocked: false,
    hoverLockX: 600,
    hoverLockY: 440,
    windIx: 0,
    windIy: 0,
  };

  const res = enforceNoFlyZonePerimeter(
    state,
    [thinNfz],
    0,
    1,
    vw,
    vh,
    0.016,
    [],
    600,
    290
  );

  assert.equal(res.nfzStage, "perimeter");
  assert.equal(res.pushingInward, true);
  assert.deepEqual(res.exitNormal, { x: 0, y: -1 });
  assert.ok(state.y <= thinNfz.top - padY + 0.01);
});

test("enforceNoFlyZonePerimeter triggers buffer advisory in outer apron", () => {
  const vw = 1280;
  const vh = 800;
  const { padY } = getNfzHardPadding(vw, vh);
  const state = {
    x: 560,
    y: MAZAGON_ZONE.top - padY - 18,
    vx: 0,
    vy: 30,
    hoverLocked: false,
    hoverLockX: 560,
    hoverLockY: 200,
  };

  const res = enforceNoFlyZonePerimeter(state, [MAZAGON_ZONE], 0, 0, vw, vh, 0.016, []);
  assert.equal(res.nfzStage, "buffer");
  assert.equal(res.nfzLabel, MAZAGON_ZONE.label);
});

test("planSafeAutonomousStep routes around Mazagon Dock without cutting inside", () => {
  const vw = 1280;
  const vh = 800;
  const { padX, padY } = getNfzHardPadding(vw, vh);

  const direct = planSafeAutonomousStep(120, 120, 260, 140, [MAZAGON_ZONE], vw, vh);
  assert.equal(direct.detouring, false);

  const blocked = planSafeAutonomousStep(220, 340, 920, 340, [MAZAGON_ZONE], vw, vh);
  assert.equal(blocked.detouring, true);
  assert.ok(
    !(
      blocked.targetX > MAZAGON_ZONE.left - padX &&
      blocked.targetX < MAZAGON_ZONE.right + padX &&
      blocked.targetY > MAZAGON_ZONE.top - padY &&
      blocked.targetY < MAZAGON_ZONE.bottom + padY
    )
  );
});

test("findSafePointOutsideNfz ejects trapped point outside all adjacent NFZs", () => {
  const vw = 1280;
  const vh = 800;
  const { padX, padY } = getNfzHardPadding(vw, vh);
  const zoneB = {
    left: 760,
    top: 260,
    right: 980,
    bottom: 420,
    label: "ADJACENT NAVAL ZONE",
  };
  const safe = findSafePointOutsideNfz(755, 340, [MAZAGON_ZONE, zoneB], vw, vh);
  for (const z of [MAZAGON_ZONE, zoneB]) {
    const inside =
      safe.x > z.left - padX &&
      safe.x < z.right + padX &&
      safe.y > z.top - padY &&
      safe.y < z.bottom + padY;
    assert.equal(inside, false);
  }
});

test("evaluateManualPadLanding supports controlled pilot landing and skips fast flyovers or takeoff grace", () => {
  // 1. Grace window immediately after takeoff prevents instant re-docking
  const grace = evaluateManualPadLanding({
    droneX: 500,
    droneY: 400,
    padX: 500,
    padY: 400,
    padFound: true,
    speedPx: 20,
    inputY: 0.5,
    isBoosting: false,
    phaseElapsedMs: 400,
    dwellMs: 0,
    dt: 0.016,
    screenScale: 1,
  });
  assert.equal(grace.shouldTouchdown, false);

  // 2. Boosting flyover across the pad ignores landing capture
  const boostFlyby = evaluateManualPadLanding({
    droneX: 500,
    droneY: 405,
    padX: 500,
    padY: 400,
    padFound: true,
    speedPx: 420,
    inputY: 0.5,
    isBoosting: true,
    phaseElapsedMs: 3000,
    dwellMs: 0,
    dt: 0.016,
    screenScale: 1,
  });
  assert.equal(boostFlyby.shouldTouchdown, false);
  assert.equal(boostFlyby.inRange, false);

  // 3. Deliberate downward steering onto the coils triggers touchdown immediately
  const descendTouch = evaluateManualPadLanding({
    droneX: 512,
    droneY: 396,
    padX: 500,
    padY: 400,
    padFound: true,
    speedPx: 140,
    inputY: 0.65,
    isBoosting: false,
    phaseElapsedMs: 3200,
    dwellMs: 0,
    dt: 0.016,
    screenScale: 1,
  });
  assert.equal(descendTouch.inRange, true);
  assert.equal(descendTouch.shouldTouchdown, true);

  // 4. Slow centered hover settles and docks cleanly once dwell >= 260ms
  const dwellStart = evaluateManualPadLanding({
    droneX: 504,
    droneY: 404,
    padX: 500,
    padY: 400,
    padFound: true,
    speedPx: 30,
    inputY: 0,
    isBoosting: false,
    phaseElapsedMs: 3500,
    dwellMs: 250,
    dt: 0.02,
    screenScale: 1,
  });
  assert.equal(dwellStart.inRange, true);
  assert.equal(dwellStart.shouldTouchdown, true);
});

test("evaluateReconPhotoCapture requires identifying and capturing two distinct restricted zones", () => {
  const zoneOne = {
    id: "home-snapshot",
    left: 200,
    top: 300,
    right: 480,
    bottom: 420,
    label: "MAZAGON DOCK · NAVAL NO-FLY ZONE",
  };
  const zoneTwo = {
    id: "home-experience",
    left: 200,
    top: 560,
    right: 880,
    bottom: 700,
    label: "MAZAGON DOCK · NAVAL NO-FLY ZONE",
  };

  // 1. Snapping photo far away from any restricted zone records a miss
  const miss = evaluateReconPhotoCapture({
    droneX: 40,
    droneY: 40,
    zones: [zoneOne, zoneTwo],
    capturedIds: [],
    screenScale: 1,
  });
  assert.equal(miss.status, "miss");
  assert.equal(miss.unlocked, false);

  // 2. Snapping near zoneOne captures 1/2 without prematurely completing milestone
  const first = evaluateReconPhotoCapture({
    droneX: 340,
    droneY: 240,
    zones: [zoneOne, zoneTwo],
    capturedIds: [],
    screenScale: 1,
  });
  assert.equal(first.status, "captured");
  assert.equal(first.zoneId, "home-snapshot");
  assert.deepEqual(first.nextCapturedIds, ["home-snapshot"]);
  assert.equal(first.unlocked, false);
  assert.equal(first.justUnlocked, false);

  // 3. Re-shooting the same zone reports duplicate and keeps count at 1
  const duplicate = evaluateReconPhotoCapture({
    droneX: 340,
    droneY: 250,
    zones: [zoneOne, zoneTwo],
    capturedIds: first.nextCapturedIds,
    screenScale: 1,
  });
  assert.equal(duplicate.status, "duplicate");
  assert.deepEqual(duplicate.nextCapturedIds, ["home-snapshot"]);
  assert.equal(duplicate.unlocked, false);

  // 4. Snapping near a second distinct zone unlocks Milestone 01 at 2/2
  const second = evaluateReconPhotoCapture({
    droneX: 520,
    droneY: 510,
    zones: [zoneOne, zoneTwo],
    capturedIds: first.nextCapturedIds,
    screenScale: 1,
  });
  assert.equal(second.status, "captured");
  assert.equal(second.zoneId, "home-experience");
  assert.deepEqual(second.nextCapturedIds, ["home-snapshot", "home-experience"]);
  assert.equal(second.justUnlocked, true);
  assert.equal(second.unlocked, true);

  // 5. Small-screen hovering right above the card frames comfortably within generous gimbal range
  const mobileFraming = evaluateReconPhotoCapture({
    droneX: 340,
    droneY: 170,
    zones: [zoneOne],
    capturedIds: [],
    screenScale: 0.65,
  });
  assert.equal(mobileFraming.status, "captured");
  assert.equal(mobileFraming.zoneId, "home-snapshot");
});
