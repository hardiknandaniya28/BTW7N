import { clamp } from './math.ts';

export interface MotionVector {
  x: number;
  y: number;
}

export interface OrientationSample {
  beta: number;
  gamma: number;
}

export interface OrientationNormalizeOptions {
  /** Sensitivity multiplier (default 0.72 for calm editorial feel). */
  sensitivity?: number;
  /** Physical tilt degrees at sensitivity=1 producing ~76% deflection via tanh. */
  referenceRangeDeg?: number;
  /** Angular deadzone in degrees to suppress hand micro-tremor. */
  deadzoneDeg?: number;
}

/**
 * Validates that a DeviceOrientationEvent payload contains real finite numbers.
 */
export function isValidOrientationSample(
  beta: number | null | undefined,
  gamma: number | null | undefined,
): beta is number {
  return (
    typeof beta === 'number' &&
    Number.isFinite(beta) &&
    typeof gamma === 'number' &&
    Number.isFinite(gamma)
  );
}

/**
 * Computes the shortest signed angular delta across circular wrap boundaries.
 */
export function shortestAngleDelta(
  currentDeg: number,
  baselineDeg: number,
  periodDeg: number,
): number {
  let delta = (((currentDeg - baselineDeg) % periodDeg) + periodDeg) % periodDeg;
  if (delta > periodDeg / 2) {
    delta -= periodDeg;
  }
  return delta;
}

/**
 * Maps device-frame beta/gamma deltas into screen-aligned horizontal/vertical tilt degrees.
 */
export function remapTiltToViewport(
  dBeta: number,
  dGamma: number,
  screenAngleDeg: number,
): { xDeg: number; yDeg: number } {
  const angle = (((Math.round(screenAngleDeg / 90) * 90) % 360) + 360) % 360;

  switch (angle) {
    case 90:
      return { xDeg: -dBeta, yDeg: dGamma };
    case 180:
      return { xDeg: -dGamma, yDeg: -dBeta };
    case 270:
      return { xDeg: dBeta, yDeg: -dGamma };
    case 0:
    default:
      return { xDeg: dGamma, yDeg: dBeta };
  }
}

/**
 * Removes micro-jitter via soft deadzone and smoothly normalizes tilt degrees into [-1..1].
 */
export function normalizeTiltDegrees(
  xDeg: number,
  yDeg: number,
  options: OrientationNormalizeOptions = {},
): MotionVector {
  const sensitivity = clamp(options.sensitivity ?? 0.72, 0.1, 2);
  const referenceRange = options.referenceRangeDeg ?? 22;
  const deadzone = options.deadzoneDeg ?? 0.18;
  const scaleDeg = Math.max(4, referenceRange / sensitivity);

  const shape = (deg: number) => {
    const abs = Math.abs(deg);
    if (abs <= deadzone) return 0;
    const adjusted = Math.sign(deg) * (abs - deadzone);
    return clamp(Math.tanh(adjusted / scaleDeg), -1, 1);
  };

  return {
    x: shape(xDeg),
    y: shape(yDeg),
  };
}
