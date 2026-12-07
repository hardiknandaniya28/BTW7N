import { useEffect, useRef, useState } from 'react';
import { smoothstep } from '../utils/math';
import {
  computeShowcaseStackTransforms,
  type StackMetrics,
} from '../utils/showcaseStack';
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
 * Sticky editorial two-row showcase with scroll-driven layered stacking:
 * Row 1 docks to its sticky position and remains pinned while Row 2
 * glides upward over it with higher stacking priority, reversing cleanly on scroll up.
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

  const sectionVisibility = enterT * (1 - exitT);
  const isVisible = sectionVisibility > 0.004;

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

  const stageShiftY = prefersReducedMotion
    ? 0
    : (1 - enterT) * 24 - exitT * 24;

  const headingReveal = smoothstep(0.05, 0.55, enterT);

  const { row1Y, row2Y } = computeShowcaseStackTransforms(
    rowsProgress,
    metrics,
    prefersReducedMotion,
  );

  return (
    <div
      className="showcase-stage"
      style={{
        opacity: sectionVisibility,
        transform: `translate3d(0, ${stageShiftY.toFixed(2)}px, 0)`,
        visibility: isVisible ? 'visible' : 'hidden',
        pointerEvents: sectionVisibility > 0.25 ? 'auto' : 'none',
      }}
      aria-hidden={!isVisible}
    >
      <header className="showcase-header">
        <h2
          className="showcase-heading"
          style={{
            opacity: headingReveal,
            transform: prefersReducedMotion
              ? 'none'
              : `translate3d(0, ${((1 - headingReveal) * 18).toFixed(2)}px, 0)`,
          }}
        >
          {heading}
        </h2>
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
                  <div
                    className="showcase-row__frame"
                    data-media-slot="empty"
                    aria-hidden="true"
                  />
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
