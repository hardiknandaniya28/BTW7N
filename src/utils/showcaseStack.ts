import { smoothstep } from './math.ts';

export interface StackMetrics {
  readonly maskHeight: number;
  readonly row1Height: number;
  readonly row2Height: number;
}

export interface ShowcaseStackTransforms {
  readonly row1Y: number;
  readonly row2Y: number;
  readonly overlapProgress: number;
}

/**
 * Computes deterministic vertical transforms for the two-row sticky stacking
 * sequence:
 * 1) 0.00 -> 0.12: Row 1 settles to sticky dock (y = 0) while Row 2 sits flush underneath.
 * 2) 0.12 -> 0.88: Row 1 stays pinned (y = 0); Row 2 (z-index: 2) rises over Row 1.
 * 3) 0.88 -> 1.00: Row 2 holds docked at top; any short-screen overflow scrolls cleanly.
 */
export function computeShowcaseStackTransforms(
  rowsProgress: number,
  metrics: StackMetrics,
  prefersReducedMotion: boolean,
): ShowcaseStackTransforms {
  if (prefersReducedMotion) {
    return {
      row1Y: 0,
      row2Y: 0,
      overlapProgress: 0,
    };
  }

  const leadPx =
    metrics.maskHeight > 0 ? Math.min(14, metrics.maskHeight * 0.02) : 12;
  const dockT = smoothstep(0.0, 0.12, rowsProgress);
  const overlapT = smoothstep(0.12, 0.88, rowsProgress);
  const tailT = smoothstep(0.88, 1.0, rowsProgress);

  const row1PreOverflow = Math.max(0, metrics.row1Height - metrics.maskHeight);
  const row2PostOverflow = Math.max(0, metrics.row2Height - metrics.maskHeight);

  const row1Y = leadPx * (1 - dockT) - row1PreOverflow * dockT;
  const row2Y =
    leadPx * (1 - dockT) -
    metrics.row1Height * overlapT -
    row2PostOverflow * tailT;

  return {
    row1Y,
    row2Y,
    overlapProgress: overlapT,
  };
}
