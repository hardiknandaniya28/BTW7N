export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export interface ScrollWindow {
  enterStart: number;
  enterEnd: number;
  exitStart: number;
  exitEnd: number;
  scrollDrift: { x: number; y: number };
}

export function computeScrollMotion(
  part: 'intro' | 'join',
  progress: number,
  windowCfg: ScrollWindow,
): { opacity: number; driftX: number; driftY: number } {
  if (part === 'intro') {
    const exitT = smoothstep(windowCfg.exitStart, windowCfg.exitEnd, progress);
    return {
      opacity: 1 - exitT,
      driftX: windowCfg.scrollDrift.x * exitT,
      driftY: windowCfg.scrollDrift.y * exitT,
    };
  }

  const enterT = smoothstep(windowCfg.enterStart, windowCfg.enterEnd, progress);
  const remaining = 1 - enterT;
  return {
    opacity: enterT,
    driftX: windowCfg.scrollDrift.x * remaining,
    driftY: windowCfg.scrollDrift.y * remaining,
  };
}
