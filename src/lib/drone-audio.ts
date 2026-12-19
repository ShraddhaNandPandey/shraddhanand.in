/**
 * Advanced Quadcopter Acoustic & Atmospheric Wind Synthesizer (Web Audio API)
 *
 * Engineered like a real X-frame brushless UAV (PX4 / BLHeli32):
 * - Iconic 3-tone BLHeli brushless ESC arming chime ("Di-Di-Diii!") on takeoff.
 * - Protected takeoff spool-up ramp so 60fps telemetry smoothly blends in without cutting off spool-up.
 * - 4 independent ESC/motor oscillators driven by real differential roll/pitch/collective mixing.
 * - Descent vortex-ring prop-wash flutter when diving downward.
 * - Dedicated atmospheric wind-shear noise layer synced to live wind knots & gusts.
 * - Stereo Doppler panning tracking horizontal screen position.
 * - 100% pure code — zero audio files, zero external assets, ₹0 cost.
 */

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

export type SpatialCoords3D = {
  /** Left (-) to Right (+) in virtual meters relative to listener */
  x: number;
  /** Below (-) to Overhead (+) elevation in meters (Atmos height channel) */
  y: number;
  /** Front (-) to Behind (+) depth in meters (negative is in front of listener) */
  z: number;
};

export type DroneAcousticTelemetry = {
  /** 0..1 normalized ground speed */
  speedRatio: number;
  /** 0..1 active pilot throttle effort */
  throttle: number;
  /** -1 (full left bank) to +1 (full right bank) */
  rollEffort: number;
  /** -1 (climbing up / high load) to +1 (diving down / unloaded prop-wash) */
  verticalEffort: number;
  /** -1 (left screen edge) to +1 (right screen edge) */
  panX: number;
  /** 0..1 live atmospheric wind intensity + gusts */
  windIntensity: number;
  /** -1 (blowing left) to +1 (blowing right) for directional wind-front L/R stereo shear */
  windDirX?: number;
  /** True when turbo boost or Sport high-torque thrust is engaged */
  boosting: boolean;
  /** Flight mode multiplier: 0.84 (CINE) | 1.0 (NORM) | 1.24 (SPORT) */
  modeScale: number;
  /** 3D Binaural HRTF object coordinates (Dolby Atmos-style azimuth + height + depth) */
  spatial?: SpatialCoords3D;
  /** Acoustic Doppler pitch multiplier (~0.88 receding to ~1.12 approaching) */
  dopplerShift?: number;
  /** 0..1 Ground-Effect acoustic air-cushion resonance near the charging pad */
  groundEffect?: number;
};

function setPannerPosition3D(
  panner: PannerNode,
  x: number,
  y: number,
  z: number,
  now: number,
  smoothTau = 0.06
): void {
  const sx = Number.isFinite(x) ? x : 0;
  const sy = Number.isFinite(y) ? y : 0;
  const sz = Number.isFinite(z) ? z : -2;
  if (panner.positionX && panner.positionY && panner.positionZ) {
    if (smoothTau <= 0) {
      panner.positionX.setValueAtTime(sx, now);
      panner.positionY.setValueAtTime(sy, now);
      panner.positionZ.setValueAtTime(sz, now);
    } else {
      panner.positionX.setTargetAtTime(sx, now, smoothTau);
      panner.positionY.setTargetAtTime(sy, now, smoothTau);
      panner.positionZ.setTargetAtTime(sz, now, smoothTau);
    }
  } else if (typeof panner.setPosition === "function") {
    panner.setPosition(sx, sy, sz);
  }
}

function holdAndAnchorParam(param: AudioParam, now: number, minPositive?: number): number {
  const paramWithHold = param as AudioParam & {
    cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
  };
  let cur: number;
  if (typeof paramWithHold.cancelAndHoldAtTime === "function") {
    paramWithHold.cancelAndHoldAtTime(now);
    cur = param.value;
  } else {
    // Read interpolated value BEFORE cancelling scheduled ramps so we don't snap to the pre-ramp anchor!
    cur = param.value;
    param.cancelScheduledValues(now);
  }
  const safeCur = Number.isFinite(cur)
    ? minPositive !== undefined
      ? Math.max(minPositive, cur)
      : cur
    : minPositive ?? 0;
  param.setValueAtTime(safeCur, now);
  return safeCur;
}

export class DroneAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private uiOutputBus: AudioNode | null = null;
  private motorBusGain: GainNode | null = null;
  private propWashGain: GainNode | null = null;
  private propWashFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windGainL: GainNode | null = null;
  private windGainR: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windFilterR: BiquadFilterNode | null = null;
  private motorLowpass: BiquadFilterNode | null = null;
  private groundEffectBoost: BiquadFilterNode | null = null;
  private airAbsorptionFilter: BiquadFilterNode | null = null;
  private spatialPanner: PannerNode | null = null;
  private spatialReverbSend: GainNode | null = null;

  // 4 independent X-quad motors: [Front-Left, Front-Right, Rear-Left, Rear-Right]
  private motorFundOscs: OscillatorNode[] = [];
  private motorHarmOscs: OscillatorNode[] = [];
  private escWhineOsc: OscillatorNode | null = null;
  private escWhineGain: GainNode | null = null;
  private flutterLfo: OscillatorNode | null = null;
  private flutterDepth: GainNode | null = null;
  private propNoiseSource: AudioBufferSourceNode | null = null;
  private windNoiseSource: AudioBufferSourceNode | null = null;
  private windNoiseSourceR: AudioBufferSourceNode | null = null;

  private isRunning = false;
  private isMuted = false;
  private isTabHidden = false;
  private takeoffDoneAt = 0;

  // Slight natural ESC/propeller micro-detune per motor for authentic acoustic beating
  private readonly motorDetune = [0.985, 1.018, 1.006, 0.992];

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
    const len = Math.max(4096, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    const nextPink = (): number => {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
      b6 = white * 0.115926;
      return sample;
    };
    // Warm up filter poles so sample 0 doesn't start from zero-DC step
    for (let i = 0; i < 1024; i++) {
      nextPink();
    }
    for (let i = 0; i < len; i++) {
      out[i] = nextPink();
    }
    // Seamlessly crossfade extra tail samples into the start of the loop to eliminate periodic 3s ticks
    const fadeLen = Math.min(2048, Math.floor(len / 8));
    for (let i = 0; i < fadeLen; i++) {
      const tailSample = nextPink();
      const t = i / fadeLen; // 0 -> 1
      const wStart = 0.5 - 0.5 * Math.cos(Math.PI * t); // smooth raised-cosine fade-in
      out[i] = tailSample * (1 - wStart) + out[i] * wStart;
    }
    return buffer;
  }

  /** Iconic 3-note BLHeli32 brushless motor ESC arming chime ("Di-Di-Diii!") — routed through 3D spatial field! */
  private playEscArmingChime(ctx: AudioContext, startAt: number, destination: AudioNode): void {
    if (this.isMuted || this.isTabHidden) return;
    const notes = [
      { hz: 1046, offset: 0.0, dur: 0.065 },
      { hz: 1318, offset: 0.08, dur: 0.065 },
      { hz: 1568, offset: 0.16, dur: 0.11 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.hz, startAt + n.offset);
      gain.gain.setValueAtTime(0.0001, startAt + n.offset);
      gain.gain.linearRampToValueAtTime(0.36, startAt + n.offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + n.offset + n.dur);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(startAt + n.offset);
      osc.stop(startAt + n.offset + n.dur + 0.02);
    }
  }

  start(muted = false, initialSpatial?: SpatialCoords3D): boolean {
    if (this.isRunning) {
      this.setMuted(muted);
      return true;
    }

    const Ctor = getAudioContextCtor();
    if (!Ctor) return false;

    let ctx: AudioContext | null = null;
    try {
      ctx = new Ctor();
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const hiddenNow =
        this.isTabHidden || (typeof document !== "undefined" && Boolean(document.hidden));
      this.isTabHidden = hiddenNow;
      this.isMuted = muted;
      const silent = muted || hiddenNow;
      const now = ctx.currentTime;

      const rawCoords = initialSpatial ?? { x: 0, y: 0.2, z: -2.2 };
      const startCoords: SpatialCoords3D = {
        x: Number.isFinite(rawCoords.x) ? rawCoords.x : 0,
        y: Number.isFinite(rawCoords.y) ? rawCoords.y : 0.2,
        z: Number.isFinite(rawCoords.z) ? rawCoords.z : -2.2,
      };
      const startDist = Math.hypot(startCoords.x, startCoords.y, startCoords.z);
      const isDistantSummon = startDist > 4.2;

      // Orient 3D binaural listener at origin facing -Z (toward the screen), up = +Y
      const listener = ctx.listener;
      if (listener) {
        if (listener.positionX && listener.positionY && listener.positionZ) {
          listener.positionX.setValueAtTime(0, now);
          listener.positionY.setValueAtTime(0, now);
          listener.positionZ.setValueAtTime(0, now);
        }
        if (listener.forwardX && listener.upY) {
          listener.forwardX.setValueAtTime(0, now);
          listener.forwardY.setValueAtTime(0, now);
          listener.forwardZ.setValueAtTime(-1, now);
          listener.upX.setValueAtTime(0, now);
          listener.upY.setValueAtTime(1, now);
          listener.upZ.setValueAtTime(0, now);
        } else if (typeof listener.setOrientation === "function") {
          listener.setOrientation(0, 0, -1, 0, 1, 0);
        }
      }

      // Protect initial motor arming + vertical liftoff climb curve (matches 0-250ms ESC chime -> 250-460ms spool -> 460-1020ms climb!)
      this.takeoffDoneAt = isDistantSummon ? now + 0.34 : now + 0.92;

      // Fast 15ms anti-click open on masterGain so the 0.00-0.27s BLHeli32 ESC arming chime plays clearly!
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      if (silent) {
        masterGain.gain.setValueAtTime(0.0001, now + 0.015);
      } else {
        masterGain.gain.linearRampToValueAtTime(0.65, now + 0.015);
      }

      // Studio soft-limiter prevents clipping while giving full, clear presence at normal 35–50% speaker volume!
      let uiOutputBus: AudioNode = ctx.destination;
      if (typeof ctx.createDynamicsCompressor === "function") {
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-7, now);
        limiter.knee.setValueAtTime(12, now);
        limiter.ratio.setValueAtTime(8, now);
        limiter.attack.setValueAtTime(0.004, now);
        limiter.release.setValueAtTime(0.12, now);
        masterGain.connect(limiter);
        limiter.connect(ctx.destination);
        uiOutputBus = limiter;
      } else {
        masterGain.connect(ctx.destination);
      }

      // True 3D Binaural HRTF Object Panner (calibrated refDistance & rolloff so hover is full & distant summon stays clearly audible!)
      const spatialPanner = ctx.createPanner();
      spatialPanner.panningModel = "HRTF";
      spatialPanner.distanceModel = "inverse";
      spatialPanner.refDistance = 3.8;
      spatialPanner.maxDistance = 85;
      spatialPanner.rolloffFactor = 0.62;
      spatialPanner.coneInnerAngle = 360;
      spatialPanner.coneOuterAngle = 360;
      setPannerPosition3D(spatialPanner, startCoords.x, startCoords.y, startCoords.z, now, 0);
      spatialPanner.connect(masterGain);

      // Atmospheric Air-Absorption Low-Pass (far away = muffled dark tone, close up = crisp blade air rush!)
      const initAirCutoff = Math.max(300, Math.min(12000, 11500 / (1 + Math.pow(Math.max(0, startDist - 2.2) * 0.24, 1.55))));
      const airAbsorptionFilter = ctx.createBiquadFilter();
      airAbsorptionFilter.type = "lowpass";
      airAbsorptionFilter.frequency.setValueAtTime(initAirCutoff, now);
      airAbsorptionFilter.Q.setValueAtTime(0.65, now);
      airAbsorptionFilter.connect(spatialPanner);

      // Post-Panner Spatial Early Reflections (preserves 100% of 3D HRTF azimuth + distance rolloff!)
      const spatialReverbSend = ctx.createGain();
      const initReverbWet = Math.min(0.28, 0.06 + Math.max(0, startDist - 2.6) * 0.01);
      spatialReverbSend.gain.setValueAtTime(initReverbWet, now);

      const refFilter = ctx.createBiquadFilter();
      refFilter.type = "lowpass";
      refFilter.frequency.setValueAtTime(1280, now);

      if (
        typeof ctx.createChannelSplitter === "function" &&
        typeof ctx.createChannelMerger === "function"
      ) {
        const splitter = ctx.createChannelSplitter(2);
        const merger = ctx.createChannelMerger(2);
        const delayL = ctx.createDelay(0.1);
        delayL.delayTime.setValueAtTime(0.021, now);
        const delayR = ctx.createDelay(0.1);
        delayR.delayTime.setValueAtTime(0.034, now);

        // Tap POST-spatialPanner so distant far-left/right drones NEVER bleed centered into both ears!
        spatialPanner.connect(spatialReverbSend);
        spatialReverbSend.connect(splitter);
        splitter.connect(delayL, 0);
        splitter.connect(delayR, 1);
        delayL.connect(merger, 0, 0);
        delayR.connect(merger, 0, 1);
        merger.connect(refFilter);
        refFilter.connect(masterGain);
      }

      // Play authentic BLHeli32 ESC arming chime THROUGH the 3D HRTF + Air Absorption field!
      // On Home Pad = crisp close-up chime; on Experience/Contact = authentic distant muffled far-left chime!
      this.playEscArmingChime(ctx, now, airAbsorptionFilter);

      const droneBus: AudioNode = airAbsorptionFilter;

      // Ground-Effect Low-Mid Air-Cushion Resonance (throaty bass warmth within ~3.5m of the charging pad!)
      const groundEffectBoost = ctx.createBiquadFilter();
      groundEffectBoost.type = "peaking";
      groundEffectBoost.frequency.setValueAtTime(165, now);
      groundEffectBoost.Q.setValueAtTime(1.15, now);
      groundEffectBoost.gain.setValueAtTime(isDistantSummon ? 0 : 6.5, now);
      groundEffectBoost.connect(droneBus);

      // Dynamic acoustic lowpass for motor harmonics
      const motorLowpass = ctx.createBiquadFilter();
      motorLowpass.type = "lowpass";
      if (isDistantSummon) {
        motorLowpass.frequency.setValueAtTime(420, now);
        motorLowpass.frequency.exponentialRampToValueAtTime(1450, now + 0.34);
      } else {
        motorLowpass.frequency.setValueAtTime(180, now);
        motorLowpass.frequency.setValueAtTime(190, now + 0.22);
        motorLowpass.frequency.exponentialRampToValueAtTime(460, now + 0.46);
        motorLowpass.frequency.exponentialRampToValueAtTime(940, now + 0.84);
        motorLowpass.frequency.exponentialRampToValueAtTime(480, now + 0.98);
      }
      motorLowpass.Q.setValueAtTime(2.05, now);

      // Smooth fade-in after the ESC arming chime so spool-up & climb match visual takeoff
      const motorBusGain = ctx.createGain();
      motorBusGain.gain.setValueAtTime(0.0001, now);
      if (isDistantSummon) {
        motorBusGain.gain.exponentialRampToValueAtTime(0.42, now + 0.34);
      } else {
        motorBusGain.gain.setValueAtTime(0.0001, now + 0.2);
        motorBusGain.gain.exponentialRampToValueAtTime(0.38, now + 0.46);
        motorBusGain.gain.exponentialRampToValueAtTime(0.56, now + 0.82);
        motorBusGain.gain.exponentialRampToValueAtTime(0.42, now + 0.98);
      }
      motorBusGain.connect(motorLowpass);
      motorLowpass.connect(groundEffectBoost);

      // Delicate Brushless ESC High-Frequency Punch-Out Harmonic (audible during Boost / Sport spikes!)
      const escWhineOsc = ctx.createOscillator();
      escWhineOsc.type = "sine";
      escWhineOsc.frequency.setValueAtTime(440, now);
      const escWhineGain = ctx.createGain();
      escWhineGain.gain.setValueAtTime(0.0001, now);
      escWhineGain.gain.exponentialRampToValueAtTime(0.006, now + 0.34);
      escWhineOsc.connect(escWhineGain);
      escWhineGain.connect(droneBus);
      escWhineOsc.start(now);

      // 4 independent X-quad brushless motors (fundamental + 2nd blade harmonic)
      const motorFundOscs: OscillatorNode[] = [];
      const motorHarmOscs: OscillatorNode[] = [];

      for (let i = 0; i < 4; i++) {
        const d = this.motorDetune[i] ?? 1;

        const fund = ctx.createOscillator();
        fund.type = "sawtooth";
        fund.frequency.setValueAtTime(42 * d, now);
        if (isDistantSummon) {
          fund.frequency.exponentialRampToValueAtTime(162 * d, now + 0.34);
        } else {
          fund.frequency.setValueAtTime(44 * d, now + 0.22);
          fund.frequency.exponentialRampToValueAtTime(112 * d, now + 0.46);
          fund.frequency.exponentialRampToValueAtTime(168 * d, now + 0.84);
          fund.frequency.exponentialRampToValueAtTime(116 * d, now + 0.98);
        }

        const fundGain = ctx.createGain();
        fundGain.gain.setValueAtTime(0.24, now);
        fund.connect(fundGain);
        fundGain.connect(motorBusGain);
        fund.start(now);
        motorFundOscs.push(fund);

        const harm = ctx.createOscillator();
        harm.type = "triangle";
        harm.frequency.setValueAtTime(84 * d, now);
        if (isDistantSummon) {
          harm.frequency.exponentialRampToValueAtTime(324 * d, now + 0.34);
        } else {
          harm.frequency.setValueAtTime(88 * d, now + 0.22);
          harm.frequency.exponentialRampToValueAtTime(224 * d, now + 0.46);
          harm.frequency.exponentialRampToValueAtTime(336 * d, now + 0.84);
          harm.frequency.exponentialRampToValueAtTime(232 * d, now + 0.98);
        }

        const harmGain = ctx.createGain();
        harmGain.gain.setValueAtTime(0.16, now);
        harm.connect(harmGain);
        harmGain.connect(motorBusGain);
        harm.start(now);
        motorHarmOscs.push(harm);
      }

      // Blade-pass & vortex-ring flutter LFO
      const flutterLfo = ctx.createOscillator();
      flutterLfo.type = "sine";
      flutterLfo.frequency.setValueAtTime(13, now);
      const flutterDepth = ctx.createGain();
      flutterDepth.gain.setValueAtTime(0.055, now);
      flutterLfo.connect(flutterDepth);
      flutterDepth.connect(motorBusGain.gain);
      flutterLfo.start(now);

      const pinkBuf = this.createPinkNoiseBuffer(ctx, 3);

      // Layer A: Propeller Air-Wash (spatialized through the 3D HRTF object!)
      const propNoiseSource = ctx.createBufferSource();
      propNoiseSource.buffer = pinkBuf;
      propNoiseSource.loop = true;

      const propWashFilter = ctx.createBiquadFilter();
      propWashFilter.type = "bandpass";
      propWashFilter.frequency.setValueAtTime(640, now);
      propWashFilter.Q.setValueAtTime(1.25, now);

      const propWashGain = ctx.createGain();
      propWashGain.gain.setValueAtTime(0.02, now);
      if (isDistantSummon) {
        propWashGain.gain.linearRampToValueAtTime(0.46, now + 0.34);
      } else {
        propWashGain.gain.setValueAtTime(0.02, now + 0.22);
        propWashGain.gain.linearRampToValueAtTime(0.22, now + 0.46);
        propWashGain.gain.linearRampToValueAtTime(0.46, now + 0.84);
        propWashGain.gain.linearRampToValueAtTime(0.28, now + 0.98);
      }

      propNoiseSource.connect(propWashFilter);
      propWashFilter.connect(propWashGain);
      propWashGain.connect(groundEffectBoost);
      propNoiseSource.start(now);

      // Layer B: Decorrelated Wide-Stereo 3D Atmos Enveloping Wind Bed (Left + Right uncorrelated fields!)
      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.0001, now);
      windGain.gain.exponentialRampToValueAtTime(0.035, now + 0.34);
      windGain.connect(masterGain);

      const windNoiseSource = ctx.createBufferSource();
      windNoiseSource.buffer = pinkBuf;
      windNoiseSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.setValueAtTime(230, now);
      windFilter.Q.setValueAtTime(2.4, now);

      const windNoiseSourceR = ctx.createBufferSource();
      windNoiseSourceR.buffer = pinkBuf;
      windNoiseSourceR.loop = true;

      const windFilterR = ctx.createBiquadFilter();
      windFilterR.type = "bandpass";
      windFilterR.frequency.setValueAtTime(265, now);
      windFilterR.Q.setValueAtTime(2.4, now);

      const windGainL = ctx.createGain();
      windGainL.gain.setValueAtTime(1.0, now);
      const windGainR = ctx.createGain();
      windGainR.gain.setValueAtTime(1.0, now);

      if (typeof ctx.createStereoPanner === "function") {
        const wPanL = ctx.createStereoPanner();
        wPanL.pan.setValueAtTime(-0.88, now);
        const wPanR = ctx.createStereoPanner();
        wPanR.pan.setValueAtTime(0.88, now);
        windNoiseSource.connect(windFilter);
        windFilter.connect(wPanL);
        wPanL.connect(windGainL);
        windGainL.connect(windGain);
        windNoiseSourceR.connect(windFilterR);
        windFilterR.connect(wPanR);
        wPanR.connect(windGainR);
        windGainR.connect(windGain);
      } else {
        windNoiseSource.connect(windFilter);
        windFilter.connect(windGainL);
        windGainL.connect(windGain);
        windNoiseSourceR.connect(windFilterR);
        windFilterR.connect(windGainR);
        windGainR.connect(windGain);
      }
      // Decorrelated start offsets (0.4s vs 1.9s) create wide 360-degree enveloping Atmos wind immersion!
      windNoiseSource.start(now, 0.4);
      windNoiseSourceR.start(now, 1.9);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.uiOutputBus = uiOutputBus;
      this.motorBusGain = motorBusGain;
      this.propWashGain = propWashGain;
      this.propWashFilter = propWashFilter;
      this.windGain = windGain;
      this.windGainL = windGainL;
      this.windGainR = windGainR;
      this.windFilter = windFilter;
      this.windFilterR = windFilterR;
      this.motorLowpass = motorLowpass;
      this.groundEffectBoost = groundEffectBoost;
      this.airAbsorptionFilter = airAbsorptionFilter;
      this.spatialPanner = spatialPanner;
      this.spatialReverbSend = spatialReverbSend;
      this.motorFundOscs = motorFundOscs;
      this.motorHarmOscs = motorHarmOscs;
      this.escWhineOsc = escWhineOsc;
      this.escWhineGain = escWhineGain;
      this.flutterLfo = flutterLfo;
      this.flutterDepth = flutterDepth;
      this.propNoiseSource = propNoiseSource;
      this.windNoiseSource = windNoiseSource;
      this.windNoiseSourceR = windNoiseSourceR;
      this.isRunning = true;

      return true;
    } catch {
      if (ctx) {
        void ctx.close().catch(() => {});
      }
      this.ctx = null;
      this.isRunning = false;
      return false;
    }
  }

  /**
   * Live 60fps 3D Binaural HRTF (Dolby Atmos-style) differential quadcopter,
   * Doppler pitch shift, atmospheric air absorption & wind-shear mixer.
   */
  updateFlightTelemetry(t: DroneAcousticTelemetry): void {
    if (!this.isRunning || !this.ctx || !this.motorLowpass || !this.motorBusGain) return;
    if (this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;

    const wind = Math.max(0, Math.min(1.2, t.windIntensity));
    const speed = Math.max(0, Math.min(1.3, t.speedRatio));

    if (this.windGain && this.windFilter) {
      const wGain = 0.038 + wind * 0.26 + speed * 0.07;
      const wFreq = 190 + wind * 450 + speed * 120;
      const shearDir = Math.max(-1, Math.min(1, t.windDirX ?? 0));
      const shearBias = shearDir * Math.min(1, wind) * 0.26;
      this.windGain.gain.setTargetAtTime(wGain, now, 0.11);
      // Upwind ear swells gently into oncoming crosswind gusts in sync with visual streamlines
      this.windGainL?.gain.setTargetAtTime(1 + shearBias, now, 0.18);
      this.windGainR?.gain.setTargetAtTime(1 - shearBias, now, 0.18);
      this.windFilter.frequency.setTargetAtTime(wFreq * (1 + shearBias * 0.15), now, 0.11);
      this.windFilterR?.frequency.setTargetAtTime(wFreq * 1.14 * (1 - shearBias * 0.15), now, 0.11);
    }

    // Update 3D Binaural HRTF Object Coordinates + Distance Air Absorption + Early Reflection Wetness!
    const sp: SpatialCoords3D = t.spatial ?? {
      x: t.panX * 3.2,
      y: 0.3,
      z: -2.2,
    };
    const dist3D = Math.hypot(sp.x, sp.y, sp.z);

    if (this.spatialPanner) {
      setPannerPosition3D(this.spatialPanner, sp.x, sp.y, sp.z, now, 0.055);
    }
    if (this.airAbsorptionFilter) {
      // Real atmospheric high-frequency attenuation over distance (dark muffled buzz when far -> crisp close up)
      const airCutoff = Math.max(
        290,
        Math.min(13500, 12500 / (1 + Math.pow(Math.max(0, dist3D - 2.2) * 0.24, 1.55)))
      );
      this.airAbsorptionFilter.frequency.setTargetAtTime(airCutoff, now, 0.07);
    }
    if (this.spatialReverbSend) {
      // Post-panner early reflections: gently increases ambient depth ratio at distance without washing out 3D localization!
      const wet = Math.max(0.05, Math.min(0.28, 0.06 + Math.max(0, dist3D - 2.6) * 0.01));
      this.spatialReverbSend.gain.setTargetAtTime(wet, now, 0.08);
    }
    if (this.groundEffectBoost) {
      // Ground-Effect acoustic resonance swells warm low-mid air cushion within ~3.5m of the charging pad!
      const ge = Math.max(0, Math.min(1, t.groundEffect ?? 0));
      this.groundEffectBoost.gain.setTargetAtTime(ge * 7.5, now, 0.07);
    }

    // Do not interrupt the initial ESC arming takeoff spool-up ramp!
    if (now < this.takeoffDoneAt) return;

    const throttle = Math.max(0, Math.min(1.2, t.throttle));
    const boostAdd = t.boosting ? 76 : 0;
    const doppler = Math.max(0.86, Math.min(1.14, t.dopplerShift ?? 1.0));

    // Climbing loads all 4 motors; descending unloads them + adds vortex-ring air flutter!
    const isDescending = t.verticalEffort > 0.15;
    const climbLoad = t.verticalEffort < 0 ? Math.abs(t.verticalEffort) * 48 : -t.verticalEffort * 24;
    const gustLoad = wind * 24;

    const collectiveHz = Math.max(
      68,
      (94 + throttle * 92 + speed * 44 + climbLoad + gustLoad + boostAdd) * t.modeScale * doppler
    );

    const rollMix = t.rollEffort * 28;
    const pitchMix = t.verticalEffort * 15;
    const motorOffsets = [
      +rollMix - pitchMix, // M1 FL
      -rollMix - pitchMix, // M2 FR
      +rollMix + pitchMix, // M3 RL
      -rollMix + pitchMix, // M4 RR
    ];

    for (let i = 0; i < 4; i++) {
      const detune = this.motorDetune[i] ?? 1;
      const hz = Math.max(60, (collectiveHz + (motorOffsets[i] ?? 0)) * detune);
      this.motorFundOscs[i]?.frequency.setTargetAtTime(hz, now, 0.055);
      this.motorHarmOscs[i]?.frequency.setTargetAtTime(hz * 2.02, now, 0.055);
    }

    // Subtle high-frequency brushless ESC PWM harmonic during Boost / Sport throttle spikes!
    if (this.escWhineOsc && this.escWhineGain) {
      this.escWhineOsc.frequency.setTargetAtTime(Math.min(2400, collectiveHz * 4.15), now, 0.05);
      const whineLevel = t.boosting
        ? 0.055
        : t.modeScale > 1.1
          ? 0.024 + throttle * 0.02
          : 0.005 + throttle * 0.014;
      this.escWhineGain.gain.setTargetAtTime(whineLevel, now, 0.06);
    }

    const targetMotorGain = 0.4 + throttle * 0.36 + speed * 0.22 + (t.boosting ? 0.22 : 0);
    this.motorBusGain.gain.setTargetAtTime(targetMotorGain, now, 0.06);

    const targetCutoff =
      (340 + throttle * 820 + speed * 460 + wind * 160 + (t.boosting ? 600 : 0)) * doppler;
    this.motorLowpass.frequency.setTargetAtTime(Math.min(3000, targetCutoff), now, 0.06);

    if (this.propWashGain && this.propWashFilter) {
      const descentBuffet = isDescending ? t.verticalEffort * 0.2 : 0;
      const washGain =
        0.24 + throttle * 0.36 + speed * 0.24 + descentBuffet + (t.boosting ? 0.26 : 0);
      const washFreq = (560 + throttle * 660 + speed * 320 + (t.boosting ? 360 : 0)) * doppler;
      this.propWashGain.gain.setTargetAtTime(washGain, now, 0.065);
      this.propWashFilter.frequency.setTargetAtTime(washFreq, now, 0.065);
    }

    if (this.flutterLfo && this.flutterDepth) {
      // Deeper rhythmic prop-wash flutter during downward descent (vortex-ring acoustics)
      this.flutterLfo.frequency.setTargetAtTime(
        isDescending ? 18 + speed * 8 : 12 + throttle * 16 + speed * 10 + (t.boosting ? 10 : 0),
        now,
        0.07
      );
      this.flutterDepth.gain.setTargetAtTime(isDescending ? 0.11 : 0.055, now, 0.08);
    }
  }

  playLockOnPing(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const osc = this.ctx.createOscillator();
      const gain = ctxGain(this.ctx);
      osc.type = "sine";
      osc.frequency.setValueAtTime(860, now);
      osc.frequency.exponentialRampToValueAtTime(1280, now + 0.065);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.uiOutputBus ?? this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {
      // Ignore transient audio error
    }
  }

  playModeChirp(pitchHz = 660): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const osc = this.ctx.createOscillator();
      const gain = ctxGain(this.ctx);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(pitchHz, now);
      osc.frequency.exponentialRampToValueAtTime(pitchHz * 1.25, now + 0.055);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.uiOutputBus ?? this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // Ignore transient audio error
    }
  }

  playPortalWarp(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      [520, 780].forEach((f, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = ctxGain(this.ctx);
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 2.1, now + 0.22);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
        osc.connect(gain);
        gain.connect(this.spatialPanner ?? this.uiOutputBus ?? this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.28);
      });
    } catch {
      // Ignore transient audio error
    }
  }

  /** Authentic aerospace Return-To-Home (RTH) double confirmation chirp. */
  playRthBeacon(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const notes = [
        { hz: 920, offset: 0, dur: 0.075 },
        { hz: 740, offset: 0.095, dur: 0.075 },
        { hz: 1120, offset: 0.19, dur: 0.11 },
      ];
      for (const n of notes) {
        const osc = this.ctx.createOscillator();
        const gain = ctxGain(this.ctx);
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.hz, now + n.offset);
        gain.gain.setValueAtTime(0.0001, now + n.offset);
        gain.gain.linearRampToValueAtTime(0.16, now + n.offset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);
        osc.connect(gain);
        gain.connect(this.spatialPanner ?? this.uiOutputBus ?? this.ctx.destination);
        osc.start(now + n.offset);
        osc.stop(now + n.offset + n.dur + 0.02);
      }
    } catch {
      // Ignore transient audio error
    }
  }

  /** Subtle DJI-style controller double-beep when flying below 15% battery. */
  playLowBatteryAlert(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      [0, 0.14].forEach((offset) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = ctxGain(this.ctx);
        osc.type = "sine";
        osc.frequency.setValueAtTime(1480, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.linearRampToValueAtTime(0.16, now + offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);
        osc.connect(gain);
        gain.connect(this.uiOutputBus ?? this.ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.1);
      });
    } catch {
      // Ignore transient audio error
    }
  }

  /** Warm ascending Qi / Wireless Inductive Coil engagement chime on dock touchdown. */
  playWirelessChargeLock(muted = false): void {
    const hiddenNow =
      this.isTabHidden || (typeof document !== "undefined" && Boolean(document.hidden));
    if (muted || this.isMuted || hiddenNow) return;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    try {
      const ctx = this.ctx ?? new Ctor();
      const ownsCtx = !this.ctx;
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const outNode = ownsCtx ? ctx.destination : (this.uiOutputBus ?? ctx.destination);
      const now = ctx.currentTime;
      const notes = [
        { hz: 440, offset: 0.0, dur: 0.11 },
        { hz: 659.25, offset: 0.09, dur: 0.12 },
        { hz: 880, offset: 0.18, dur: 0.2 },
      ];
      let lastOsc: OscillatorNode | null = null;
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctxGain(ctx);
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.hz, now + n.offset);
        gain.gain.setValueAtTime(0.0001, now + n.offset);
        gain.gain.linearRampToValueAtTime(0.18, now + n.offset + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);
        osc.connect(gain);
        gain.connect(outNode);
        osc.start(now + n.offset);
        osc.stop(now + n.offset + n.dur + 0.02);
        lastOsc = osc;
      }
      if (ownsCtx) {
        let closed = false;
        const closeOnce = () => {
          if (closed) return;
          closed = true;
          window.clearTimeout(fallbackTimer);
          void ctx.close().catch(() => {});
        };
        const fallbackTimer = window.setTimeout(closeOnce, 1800);
        if (lastOsc) {
          lastOsc.onended = () => {
            window.setTimeout(closeOnce, 60);
          };
        }
      }
    } catch {
      // Ignore transient audio error
    }
  }

  /** Authoritative 2-tone DGCA Red-Zone / Naval No-Fly Zone perimeter alert chime. */
  playNfzAlert(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const tones = [
        { hz: 980, offset: 0, dur: 0.085 },
        { hz: 740, offset: 0.11, dur: 0.11 },
      ];
      for (const t of tones) {
        const osc = this.ctx.createOscillator();
        const gain = ctxGain(this.ctx);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(t.hz, now + t.offset);
        gain.gain.setValueAtTime(0.0001, now + t.offset);
        gain.gain.linearRampToValueAtTime(0.17, now + t.offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + t.offset + t.dur);
        osc.connect(gain);
        gain.connect(this.uiOutputBus ?? this.ctx.destination);
        osc.start(now + t.offset);
        osc.stop(now + t.offset + t.dur + 0.015);
      }
    } catch {
      // Ignore transient audio error
    }
  }

  /** Subtle directional Naval radar advisory ping when entering outer NFZ buffer. */
  playNavalRadarPing(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const osc = this.ctx.createOscillator();
      const gain = ctxGain(this.ctx);
      osc.type = "sine";
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.spatialPanner ?? this.uiOutputBus ?? this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // Ignore transient audio error
    }
  }

  /** Crisp UAV gimbal DSLR shutter click + outcome verification chirp on Enter capture. */
  playCameraShutter(outcome: "captured" | "unlock" | "duplicate" | "miss"): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const out = this.uiOutputBus ?? this.ctx.destination;
      // Curtain open + return mechanical double-click
      for (const click of [
        { offset: 0, startHz: 2100, endHz: 520 },
        { offset: 0.042, startHz: 1580, endHz: 390 },
      ]) {
        const osc = this.ctx.createOscillator();
        const gain = ctxGain(this.ctx);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(click.startHz, now + click.offset);
        osc.frequency.exponentialRampToValueAtTime(click.endHz, now + click.offset + 0.024);
        gain.gain.setValueAtTime(0.0001, now + click.offset);
        gain.gain.linearRampToValueAtTime(0.14, now + click.offset + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + click.offset + 0.032);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now + click.offset);
        osc.stop(now + click.offset + 0.038);
      }

      if (outcome === "captured") {
        const notes = [
          { offset: 0.09, hz: 740, dur: 0.075 },
          { offset: 0.165, hz: 987.77, dur: 0.14 },
        ];
        for (const n of notes) {
          const osc = this.ctx.createOscillator();
          const gain = ctxGain(this.ctx);
          osc.type = "triangle";
          osc.frequency.setValueAtTime(n.hz, now + n.offset);
          gain.gain.setValueAtTime(0.0001, now + n.offset);
          gain.gain.linearRampToValueAtTime(0.13, now + n.offset + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now + n.offset);
          osc.stop(now + n.offset + n.dur + 0.015);
        }
      } else if (outcome === "unlock") {
        this.playMilestoneUnlockChime();
      } else if (outcome === "miss" || outcome === "duplicate") {
        const osc = this.ctx.createOscillator();
        const gain = ctxGain(this.ctx);
        osc.type = "sine";
        osc.frequency.setValueAtTime(outcome === "duplicate" ? 520 : 340, now + 0.09);
        gain.gain.setValueAtTime(0.0001, now + 0.09);
        gain.gain.linearRampToValueAtTime(0.075, now + 0.098);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now + 0.09);
        osc.stop(now + 0.19);
      }
    } catch {
      // Ignore transient audio error
    }
  }

  /** Tactile 3-tone confirmation chime when Milestone 01 reaches 2/2 captured zones. */
  playMilestoneUnlockChime(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const notes = [
        { offset: 0.08, hz: 784, dur: 0.07 },
        { offset: 0.155, hz: 1046.5, dur: 0.07 },
        { offset: 0.23, hz: 1318.5, dur: 0.18 },
      ];
      for (const n of notes) {
        const osc = this.ctx.createOscillator();
        const gain = ctxGain(this.ctx);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(n.hz, now + n.offset);
        gain.gain.setValueAtTime(0.0001, now + n.offset);
        gain.gain.linearRampToValueAtTime(0.14, now + n.offset + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);
        osc.connect(gain);
        gain.connect(this.uiOutputBus ?? this.ctx.destination);
        osc.start(now + n.offset);
        osc.stop(now + n.offset + n.dur + 0.015);
      }
    } catch {
      // Ignore transient audio error
    }
  }

  /** Escalating RF Counter-UAS interlock pulse while pushing against restricted perimeter. */
  playRfEscalationBeep(urgency01 = 0.5): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const clamped = Math.max(0, Math.min(1, urgency01));
      const baseHz = 1120 + clamped * 440;
      const osc = this.ctx.createOscillator();
      const gain = ctxGain(this.ctx);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(baseHz, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.88, now + 0.065);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14 + clamped * 0.06, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.uiOutputBus ?? this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // Ignore transient audio error
    }
  }

  /** Quiet ultrasonic obstacle-avoidance proximity tick when cursor approaches hovering drone. */
  playProximityBeep(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      [0, 0.065].forEach((offset) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = ctxGain(this.ctx);
        osc.type = "sine";
        osc.frequency.setValueAtTime(2350, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.linearRampToValueAtTime(0.095, now + offset + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.042);
        osc.connect(gain);
        gain.connect(this.uiOutputBus ?? this.ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.048);
      });
    } catch {
      // Ignore transient audio error
    }
  }

  /** Cleanly attenuate/restore audio when user switches browser tabs so motors don't buzz in background. */
  setTabHidden(hidden: boolean): void {
    this.isTabHidden = hidden;
    if (!this.isRunning || !this.ctx || !this.masterGain) return;
    const silent = hidden || this.isMuted;
    if (!silent && this.ctx.state !== "running") {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    holdAndAnchorParam(this.masterGain.gain, now, 0.0001);
    this.masterGain.gain.exponentialRampToValueAtTime(silent ? 0.0001 : 0.65, now + 0.16);
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (!this.isRunning || !this.ctx || !this.masterGain) return;
    const silent = muted || this.isTabHidden;
    if (!silent && this.ctx.state !== "running") {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    holdAndAnchorParam(this.masterGain.gain, now, 0.0001);
    this.masterGain.gain.exponentialRampToValueAtTime(silent ? 0.0001 : 0.65, now + 0.14);
  }

  /** Subtle tactile rubber-skid contact thump when landing gear touches the charging pad. */
  playTouchdownThud(): void {
    if (!this.isRunning || this.isMuted || this.isTabHidden || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      const osc = this.ctx.createOscillator();
      const gain = ctxGain(this.ctx);
      osc.type = "sine";
      osc.frequency.setValueAtTime(105, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.065);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      osc.connect(gain);
      gain.connect(this.spatialPanner ?? this.uiOutputBus ?? this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    } catch {
      // Ignore transient audio error
    }
  }

  /** Realistic motor spool-down (matches smooth visual touchdown animation). */
  stop(): void {
    if (!this.isRunning || !this.ctx || !this.masterGain) return;
    this.isRunning = false;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    try {
      this.motorFundOscs.forEach((osc, i) => {
        const d = this.motorDetune[i] ?? 1;
        holdAndAnchorParam(osc.frequency, now, 20);
        osc.frequency.exponentialRampToValueAtTime(32 * d, now + 0.52);
        osc.stop(now + 0.55);
      });
      this.motorHarmOscs.forEach((osc, i) => {
        const d = this.motorDetune[i] ?? 1;
        holdAndAnchorParam(osc.frequency, now, 40);
        osc.frequency.exponentialRampToValueAtTime(64 * d, now + 0.52);
        osc.stop(now + 0.55);
      });

      if (this.escWhineOsc) {
        holdAndAnchorParam(this.escWhineOsc.frequency, now, 120);
        this.escWhineOsc.frequency.exponentialRampToValueAtTime(180, now + 0.52);
        this.escWhineOsc.stop(now + 0.55);
      }
      this.flutterLfo?.stop(now + 0.55);
      this.propNoiseSource?.stop(now + 0.55);
      this.windNoiseSource?.stop(now + 0.55);
      this.windNoiseSourceR?.stop(now + 0.55);

      holdAndAnchorParam(this.masterGain.gain, now, 0.0001);
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);

      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 620);
    } catch {
      void ctx.close().catch(() => {});
    }

    this.ctx = null;
    this.masterGain = null;
    this.uiOutputBus = null;
    this.motorBusGain = null;
    this.propWashGain = null;
    this.propWashFilter = null;
    this.windGain = null;
    this.windGainL = null;
    this.windGainR = null;
    this.windFilter = null;
    this.windFilterR = null;
    this.motorLowpass = null;
    this.groundEffectBoost = null;
    this.airAbsorptionFilter = null;
    this.spatialPanner = null;
    this.spatialReverbSend = null;
    this.motorFundOscs = [];
    this.motorHarmOscs = [];
    this.escWhineOsc = null;
    this.escWhineGain = null;
    this.flutterLfo = null;
    this.flutterDepth = null;
    this.propNoiseSource = null;
    this.windNoiseSource = null;
    this.windNoiseSourceR = null;
  }
}

function ctxGain(ctx: AudioContext): GainNode {
  return ctx.createGain();
}
