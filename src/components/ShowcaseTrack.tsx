import { useEffect, useRef, useState } from 'react';
import { smoothstep } from '../utils/math';
import {
  computeShowcaseStackTransforms,
  type StackMetrics,
} from '../utils/showcaseStack';
import { SpacesParticleSculpture } from './SpacesParticleSculpture';
import './ShowcaseTrack.css';

export interface ShowcaseRow {
  readonly id: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
}

interface ShowcaseTrackProps {
  heading: string;
  rows: readonly ShowcaseRow[];
  enterT: number;
  exitT: number;
  rowsProgress: number;
  prefersReducedMotion: boolean;
}

/**
 * Sticky editorial two-row showcase with continuous vertical entrance below
 * Belief, scroll-driven layered stacking (Row 2 over pinned Row 1), and smooth
 * upward release directly before Join Us.
 */
export function ShowcaseTrack({
  heading,
  rows,
  enterT,
  exitT,
  rowsProgress,
  prefersReducedMotion,
}: ShowcaseTrackProps) {
  const maskRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLElement | null>>([]);
  const [metrics, setMetrics] = useState<StackMetrics>({
    maskHeight: 0,
    row1Height: 0,
    row2Height: 0,
  });

  const enterOpacity = smoothstep(0.0, 0.3, enterT);
  const exitOpacity = 1 - smoothstep(0.55, 1.0, exitT);
  const sectionOpacity = enterOpacity * exitOpacity;
  const isVisible = enterT > 0.004 && exitT < 0.996;

  useEffect(() => {
    const maskEl = maskRef.current;
    const row1El = rowRefs.current[0];
    const row2El = rowRefs.current[1];
    if (!maskEl) return;

    const measure = () => {
      setMetrics({
        maskHeight: maskEl.clientHeight,
        row1Height: row1El ? row1El.offsetHeight : 0,
        row2Height: row2El ? row2El.offsetHeight : 0,
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(maskEl);
    if (row1El) ro.observe(row1El);
    if (row2El) ro.observe(row2El);
    window.addEventListener('resize', measure);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rows.length]);

  // Enters directly below Belief without empty viewport wait; releases smoothly upward before Join Us
  const stageTranslateVh = prefersReducedMotion
    ? 0
    : (1 - enterT) * 52 - exitT * 92;

  const { row1Y, row2Y } = computeShowcaseStackTransforms(
    rowsProgress,
    metrics,
    prefersReducedMotion,
  );

  return (
    <div
      className="showcase-stage"
      style={{
        opacity: prefersReducedMotion ? enterT * (1 - exitT) : sectionOpacity,
        transform: `translate3d(0, ${stageTranslateVh.toFixed(2)}vh, 0)`,
        visibility: isVisible ? 'visible' : 'hidden',
        pointerEvents: sectionOpacity > 0.25 ? 'auto' : 'none',
      }}
      aria-hidden={!isVisible}
    >
      <header className="showcase-header">
        <h2 className="showcase-heading">{heading}</h2>
      </header>

      <div ref={maskRef} className="showcase-body-mask">
        <div className="showcase-rows">
          {rows.map((row, index) => {
            const isCoveringRow = index > 0;
            const translateY = index === 0 ? row1Y : row2Y;
            const layerZIndex = index + 1;

            return (
              <article
                key={row.id}
                ref={(el) => {
                  rowRefs.current[index] = el;
                }}
                className={`showcase-row ${
                  isCoveringRow ? 'showcase-row--covering' : 'showcase-row--pinned'
                }`}
                style={{
                  zIndex: layerZIndex,
                  transform: `translate3d(0, ${translateY.toFixed(2)}px, 0)`,
                }}
              >
                <div className="showcase-row__visual-col">
                  {row.id === 'btw7n-spaces' ? (
                    <div
                      className="showcase-row__frame showcase-row__frame--interactive"
                      data-media-slot="spaces-3d"
                    >
                      <SpacesParticleSculpture
                        isVisible={isVisible && sectionOpacity > 0.01}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                    </div>
                  ) : (
                    <div
                      className="showcase-row__frame"
                      data-media-slot="empty"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="showcase-row__desc-col">
                  <div className="showcase-row__paragraphs">
                    {row.paragraphs.map((paragraph, pIdx) => (
                      <p key={pIdx} className="showcase-row__description">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="showcase-row__title-col">
                  <h3 className="showcase-row__title">{row.title}</h3>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
