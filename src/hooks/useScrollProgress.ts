import { useEffect, useState, RefObject } from 'react';

/**
 * Returns smoothed scroll progress [0..1] over the given track element.
 * Uses native scrolling so wheel, touch, and keyboard feel natural,
 * with light rAF damping for fluid spatial interpolation.
 */
export function useScrollProgress(
  trackRef: RefObject<HTMLElement | null>,
  reducedMotion: boolean,
): number {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let target = 0;
    let current = 0;
    let rafId: number | null = null;

    const computeTarget = () => {
      const el = trackRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const scrollable = el.offsetHeight - window.innerHeight;
      if (scrollable <= 0) return 0;
      const raw = -rect.top / scrollable;
      return Math.min(1, Math.max(0, raw));
    };

    const tick = () => {
      if (reducedMotion) {
        current = target;
      } else {
        current += (target - current) * 0.14;
        if (Math.abs(target - current) < 0.0008) {
          current = target;
        }
      }
      setProgress(current);

      if (Math.abs(target - current) >= 0.0008) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const onScroll = () => {
      target = computeTarget();
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    target = computeTarget();
    current = target;
    setProgress(current);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [trackRef, reducedMotion]);

  return progress;
}
