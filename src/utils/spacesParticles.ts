export interface ParticleTierConfig {
  readonly total: number;
  readonly figurePerSide: number;
  readonly streamPerSide: number;
  readonly sphereShell: number;
  readonly ambientDust: number;
  readonly maxPixelRatio: number;
}

export interface SpacesParticleAttributes {
  readonly count: number;
  readonly positions: Float32Array;
  readonly seeds: Float32Array;
  /** 0 = left/right figure silhouette, 1 = flowing stream, 2 = outer sphere, 3 = dust */
  readonly roles: Float32Array;
  /** [side (-1/+1), flowT/bandA, bandB, shellRadius] */
  readonly params: Float32Array;
  readonly sizes: Float32Array;
  readonly tones: Float32Array;
}

export interface ChoreographyState {
  readonly cameraZ: number;
  readonly idleYaw: number;
  readonly idlePitch: number;
  readonly shellReveal: number;
  readonly flowPulse: number;
}

export function getSpacesParticleTier(
  isMobile: boolean,
  hardwareConcurrency = 8,
  prefersReducedMotion = false,
): ParticleTierConfig {
  const isLowPower =
    isMobile || hardwareConcurrency <= 4 || prefersReducedMotion;

  if (isLowPower) {
    return {
      total: 7200,
      figurePerSide: 1400,
      streamPerSide: 950,
      sphereShell: 2150,
      ambientDust: 350,
      maxPixelRatio: 1.5,
    };
  }

  return {
    total: 16400,
    figurePerSide: 3200,
    streamPerSide: 2200,
    sphereShell: 4800,
    ambientDust: 800,
    maxPixelRatio: 2,
  };
}

function createSeededRandom(seed = 7731) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Evaluates anatomical cross-section radii (rx depth front-to-back, rz breadth)
 * and forward lean offset at normalized vertical height v in [0, 1].
 */
function evalHumanCrossSection(
  v: number,
  side: -1 | 1,
  legSign: number,
): { cx: number; cz: number; rx: number; rz: number } {
  const faceDir = -side;
  let cx = 0;
  let cz = 0;
  let rx = 0.14;
  let rz = 0.18;

  if (v < 0.34) {
    // Twin legs merging smoothly at hips
    const t = v / 0.34;
    const legSplit = Math.max(0, 1 - t * 1.15);
    cz = legSign * (0.088 * legSplit + 0.02);
    rx = 0.085 + 0.07 * t;
    rz = 0.08 + 0.095 * t;
    cx = faceDir * (0.015 * Math.sin(t * Math.PI));
  } else if (v < 0.7) {
    // Waist -> ribcage -> broad sculptural chest & shoulders
    const t = (v - 0.34) / 0.36;
    const chestCurve = Math.sin(t * Math.PI * 0.92);
    rx = 0.145 + 0.075 * chestCurve;
    // Shoulder breadth flares near upper torso then tapers sharply to collar
    const shoulderPeak = Math.exp(-Math.pow((t - 0.8) / 0.24, 2));
    rz = 0.19 + 0.145 * shoulderPeak;
    cx = faceDir * (0.042 * chestCurve - 0.01);
  } else if (v < 0.78) {
    // Slender neck transition
    const t = (v - 0.7) / 0.08;
    rx = 0.095 - 0.01 * Math.sin(t * Math.PI);
    rz = 0.098;
    cx = faceDir * (0.025 + 0.015 * t);
  } else {
    // Sculptural smooth ellipsoidal cranium + distinct facing brow/chin profile
    const t = (v - 0.78) / 0.22;
    const uCentered = t * 2 - 1;
    const oval = Math.sqrt(Math.max(0.06, 1 - uCentered * uCentered * 0.92));
    rx = 0.19 * oval;
    rz = 0.16 * oval;
    const brow = Math.exp(-Math.pow((t - 0.56) / 0.2, 2)) * 0.052;
    const chin = Math.exp(-Math.pow((t - 0.16) / 0.12, 2)) * 0.028;
    cx = faceDir * (0.015 + brow + chin);
  }

  return { cx, cz, rx, rz };
}

/**
 * Generates deterministic BufferAttribute arrays for the Spaces 3D particle
 * sculpture (two opposing flowing figures, sweeping fluid ribbons, outer
 * 3D particle sphere, and ambient stardust).
 */
export function buildSpacesParticleAttributes(
  tier: ParticleTierConfig,
): SpacesParticleAttributes {
  const count = tier.total;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const roles = new Float32Array(count);
  const params = new Float32Array(count * 4);
  const sizes = new Float32Array(count);
  const tones = new Float32Array(count);

  const rand = createSeededRandom(20261208);
  let cursor = 0;

  const pushPoint = (
    x: number,
    y: number,
    z: number,
    role: number,
    p0: number,
    p1: number,
    p2: number,
    p3: number,
    size: number,
    tone: number,
  ) => {
    const i3 = cursor * 3;
    const i4 = cursor * 4;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
    seeds[cursor] = rand();
    roles[cursor] = role;
    params[i4] = p0;
    params[i4 + 1] = p1;
    params[i4 + 2] = p2;
    params[i4 + 3] = p3;
    sizes[cursor] = size;
    tones[cursor] = tone;
    cursor++;
  };

  // 1 & 2: Two opposing humanoid particle silhouettes (left -1, right +1)
  const sides: Array<-1 | 1> = [-1, 1];
  for (const side of sides) {
    const anchorX = side * 1.14;
    for (let i = 0; i < tier.figurePerSide; i++) {
      // Bias slightly toward upper body & head for clear sculptural silhouette
      const rawU = rand();
      const v = Math.min(0.998, Math.pow(rawU, 0.86));
      const y = -1.04 + v * 1.98;
      const legSign = i % 2 === 0 ? -1 : 1;
      const { cx, cz, rx, rz } = evalHumanCrossSection(v, side, legSign);

      const angle = rand() * Math.PI * 2;
      // 78% concentrated along outer contoured shell, 22% translucent inner depth
      const radialShell =
        rand() < 0.78 ? 0.86 + 0.14 * rand() : 0.3 + 0.56 * rand();

      const lx = anchorX + cx + Math.cos(angle) * rx * radialShell;
      const lz = cz + Math.sin(angle) * rz * radialShell;
      const wispFade = v < 0.14 ? v / 0.14 : 1;
      const size = (1.35 + rand() * 1.35) * (0.65 + 0.35 * wispFade);
      const tone = (0.62 + 0.38 * radialShell) * (0.4 + 0.6 * wispFade);

      pushPoint(lx, y, lz, 0, side, v, radialShell, angle, size, tone);
    }

    // 3 & 4: Sweeping arched ribbon/fabric streams radiating behind head & shoulders
    for (let i = 0; i < tier.streamPerSide; i++) {
      const flowT = rand();
      const yBand = rand() * 2 - 1; // [-1, 1] vertical spread across crown -> scapula
      const zBand = rand() * 2 - 1; // [-1, 1] ribbon sheet breadth
      // Initial rest coordinates mirror shader curve so bounding & tests stay meaningful
      const spread = 0.14 + 0.44 * Math.pow(flowT, 1.15);
      const archY =
        0.58 +
        yBand * (0.19 + 0.34 * flowT) +
        0.26 * Math.sin(flowT * 2.2) -
        0.1 * flowT * flowT;
      const reachX = side * (1.2 + flowT * 1.92);
      const swirlZ = zBand * spread;

      const size = 1.15 + rand() * 1.45 * (1 - 0.35 * flowT);
      const tone = 0.55 + rand() * 0.45;

      pushPoint(
        reachX,
        archY,
        swirlZ,
        1,
        side,
        flowT,
        yBand,
        zBand,
        size,
        tone,
      );
    }
  }

  // 5: Outer 3D organic spherical particle dome enclosing both silhouettes & streams
  const sphereRadius = 3.18;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < tier.sphereShell; i++) {
    const t = (i + 0.5) / tier.sphereShell;
    const ny = 1 - 2 * t;
    const ringR = Math.sqrt(Math.max(0, 1 - ny * ny));
    const theta = goldenAngle * i + (rand() - 0.5) * 0.35;

    const harmonic =
      1 +
      0.032 * Math.sin(theta * 3 + ny * 4) +
      (rand() - 0.5) * 0.045;
    const r = sphereRadius * harmonic;

    const x = Math.cos(theta) * ringR * r;
    const y = ny * r * 1.04;
    const z = Math.sin(theta) * ringR * r;

    const size = 0.95 + rand() * 1.15;
    const tone = 0.42 + rand() * 0.52;

    pushPoint(x, y, z, 2, 0, t, theta, r, size, tone);
  }

  // 6: Subtle interior ambient particles & drifting dust motes
  while (cursor < count) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const radial = 0.4 + Math.pow(rand(), 0.5) * 2.75;
    const s = Math.sqrt(1 - u * u);
    const x = Math.cos(phi) * s * radial;
    const y = u * radial;
    const z = Math.sin(phi) * s * radial;

    pushPoint(
      x,
      y,
      z,
      3,
      0,
      rand(),
      phi,
      radial,
      0.85 + rand() * 1.05,
      0.24 + rand() * 0.44,
    );
  }

  return { count, positions, seeds, roles, params, sizes, tones };
}

/**
 * Evaluates seamless periodic camera distance, idle motion, and spherical shell
 * emergence across the continuous ~18s four-stage sculptural sequence.
 */
export function evaluateChoreographyCycle(
  elapsedSec: number,
  prefersReducedMotion: boolean,
): ChoreographyState {
  if (prefersReducedMotion) {
    return {
      cameraZ: 6.2,
      idleYaw: 0,
      idlePitch: 0,
      shellReveal: 0.78,
      flowPulse: 0.5,
    };
  }

  const cyclePeriod = 18.0;
  const phase = (elapsedSec * Math.PI * 2) / cyclePeriod;
  // Smooth symmetric envelope in [0, 1] with zero derivative at loop boundaries
  const stageT = 0.5 - 0.5 * Math.cos(phase);

  // Stage 1 -> 2 -> 3 -> 4: close intimate silhouettes -> gradual pullback -> full sphere
  const cameraZ = 4.15 + stageT * 3.55;
  const shellReveal = 0.16 + Math.pow(stageT, 0.85) * 0.78;
  const idleYaw = Math.sin(elapsedSec * 0.24) * 0.18;
  const idlePitch = Math.cos(elapsedSec * 0.19) * 0.065;
  const flowPulse = 0.5 + 0.5 * Math.sin(elapsedSec * 0.85);

  return {
    cameraZ,
    idleYaw,
    idlePitch,
    shellReveal,
    flowPulse,
  };
}
