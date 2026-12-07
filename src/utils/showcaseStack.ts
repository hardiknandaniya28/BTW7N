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
 * 1) 0.00 -> 0.10: Row 1 settles cleanly onto sticky dock (y = 0).
 * 2) 0.10 -> 0.22: Brief full-size hold showing Row 1 complete + Row 2 peeking below.
 * 3) 0.22 -> 0.86: Row 1 stays pinned (y = 0); Row 2 (z-index: 2) rises over Row 1.
 * 4) 0.86 -> 1.00: Row 2 holds docked as dominant layer; short-screen overflow scrolls cleanly.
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
    metrics.maskHeight > 0 ? Math.min(12, metrics.maskHeight * 0.015) : 10;
  const dockT = smoothstep(0.0, 0.1, rowsProgress);
  const overlapT = smoothstep(0.22, 0.86, rowsProgress);
  const tailT = smoothstep(0.86, 1.0, rowsProgress);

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
