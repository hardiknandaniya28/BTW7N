import { useEffect, useRef, useState } from 'react';
import { PointerOffset } from '../hooks/usePointerParallax';
import { BELIEF_TIMINGS_MS, resolveBeliefStage } from '../utils/beliefTimeline';
import { computeScrollMotion } from '../utils/math';

interface BeliefSequenceProps {
  scrollProgress: number;
  pointerOffset: PointerOffset;
  isMobile: boolean;
  prefersReducedMotion: boolean;
  paused?: boolean;
}

const BELIEF_SCROLL_WINDOW = {
  enterStart: 0,
  enterEnd: 0,
  exitStart: 0.2,
  exitEnd: 0.52,
  scrollDrift: { x: 0, y: -38 },
};

export function BeliefSequence({
  scrollProgress,
  pointerOffset,
  isMobile,
  prefersReducedMotion,
  paused = false,
}: BeliefSequenceProps) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [cycleId, setCycleId] = useState(0);
  const visitedJoinRef = useRef(false);

  // Replay cleanly from Scene 1 if the visitor travels to Part 2 and returns to the top
  useEffect(() => {
    if (scrollProgress > 0.65) {
      visitedJoinRef.current = true;
    } else if (visitedJoinRef.current && scrollProgress < 0.03) {
      visitedJoinRef.current = false;
      setElapsedMs(0);
      setCycleId((id) => id + 1);
    }
  }, [scrollProgress]);

  useEffect(() => {
    if (paused) return;
    const start = performance.now();
    const timers: number[] = [];

    const checkpoints = [
      BELIEF_TIMINGS_MS.brandFadeStart,
      BELIEF_TIMINGS_MS.visionsStart,
      BELIEF_TIMINGS_MS.andStart,
      BELIEF_TIMINGS_MS.realityStart,
    ];

    for (const ms of checkpoints) {
      const id = window.setTimeout(() => {
        setElapsedMs(performance.now() - start + 10);
      }, ms);
      timers.push(id);
    }

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [cycleId, paused]);

  const { showBrand, showVisions, showAnd, showReality } = resolveBeliefStage(
    elapsedMs,
    scrollProgress,
  );

  const { opacity: scrollOpacity, driftX, driftY } = computeScrollMotion(
    'intro',
    scrollProgress,
    BELIEF_SCROLL_WINDOW,
  );

  const px = isMobile || prefersReducedMotion ? 0 : pointerOffset.x * 5;
  const py = isMobile || prefersReducedMotion ? 0 : pointerOffset.y * 4;
  const totalX = (prefersReducedMotion ? 0 : driftX) + px;
  const totalY = (prefersReducedMotion ? 0 : driftY) + py;

  const isVisibleOnCanvas = scrollOpacity > 0.04;

  return (
    <section
      aria-label="belief"
      className="belief-sequence"
      style={{
        opacity: scrollOpacity,
        transform: `translate3d(${totalX.toFixed(2)}px, ${totalY.toFixed(2)}px, 0)`,
        pointerEvents: isVisibleOnCanvas ? 'auto' : 'none',
      }}
      aria-hidden={!isVisibleOnCanvas}
    >
      {/* Scene 1 — BTW7N */}
      <div
        key={`brand-${cycleId}`}
        className={`belief-brand ${
          showBrand ? 'belief-brand--visible' : 'belief-brand--hidden'
        }`}
        aria-hidden={!showBrand}
      >
        BTW7N
      </div>

      {/* Scenes 2, 3, 4 — VISIONS   AND   REALITY */}
      <div className="belief-triptych" aria-hidden={showBrand}>
        <span
          className={`belief-word belief-word--left ${
            showVisions ? 'belief-word--visible' : 'belief-word--hidden'
          }`}
        >
          VISIONS
        </span>
        <span
          className={`belief-word belief-word--center ${
            showAnd ? 'belief-word--visible' : 'belief-word--hidden'
          }`}
        >
          AND
        </span>
        <span
          className={`belief-word belief-word--right ${
            showReality ? 'belief-word--visible' : 'belief-word--hidden'
          }`}
        >
          REALITY
        </span>
      </div>
    </section>
  );
}
