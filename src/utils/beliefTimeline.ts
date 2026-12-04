export interface BeliefStageState {
  stage: 1 | 1.5 | 2 | 3 | 4;
  showBrand: boolean;
  showVisions: boolean;
  showAnd: boolean;
  showReality: boolean;
}

export const BELIEF_TIMINGS_MS = {
  brandFadeStart: 2050,
  visionsStart: 2800,
  andStart: 4350,
  realityStart: 5850,
} as const;

export function resolveBeliefStage(
  elapsedMs: number,
  scrollProgress: number,
): BeliefStageState {
  let timeStage: 1 | 1.5 | 2 | 3 | 4 = 1;
  if (elapsedMs >= BELIEF_TIMINGS_MS.realityStart) {
    timeStage = 4;
  } else if (elapsedMs >= BELIEF_TIMINGS_MS.andStart) {
    timeStage = 3;
  } else if (elapsedMs >= BELIEF_TIMINGS_MS.visionsStart) {
    timeStage = 2;
  } else if (elapsedMs >= BELIEF_TIMINGS_MS.brandFadeStart) {
    timeStage = 1.5;
  }

  let scrollStage: 1 | 2 | 3 | 4 = 1;
  if (scrollProgress >= 0.19) {
    scrollStage = 4;
  } else if (scrollProgress >= 0.12) {
    scrollStage = 3;
  } else if (scrollProgress >= 0.05) {
    scrollStage = 2;
  }

  const stage = Math.max(timeStage, scrollStage) as 1 | 1.5 | 2 | 3 | 4;

  return {
    stage,
    showBrand: stage === 1,
    showVisions: stage >= 2,
    showAnd: stage >= 3,
    showReality: stage >= 4,
  };
}
