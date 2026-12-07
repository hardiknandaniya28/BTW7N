import { useEffect, useRef, useState } from 'react';
import { smoothstep } from '../utils/math';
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
 * Sticky editorial showcase container modeled after two-row black-and-white
 * project directories: a left-aligned pinned heading above horizontally
 * divided rows (left empty media container | center description | right title).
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
  const rowsRef = useRef<HTMLDivElement>(null);
  const [maxTranslate, setMaxTranslate] = useState(0);

  const sectionVisibility = enterT * (1 - exitT);
  const isVisible = sectionVisibility > 0.004;

  useEffect(() => {
    const maskEl = maskRef.current;
    const rowsEl = rowsRef.current;
    if (!maskEl || !rowsEl) return;

    const measure = () => {
      const overflow = Math.max(0, rowsEl.scrollHeight - maskEl.clientHeight);
      setMaxTranslate(overflow);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(maskEl);
    ro.observe(rowsEl);
    window.addEventListener('resize', measure);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rows.length]);

  const stageShiftY = prefersReducedMotion
    ? 0
    : (1 - enterT) * 28 - exitT * 24;

  const trackOffsetPx = prefersReducedMotion ? 0 : rowsProgress * maxTranslate;
  const headingReveal = smoothstep(0.05, 0.55, enterT);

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
              : `translate3d(0, ${((1 - headingReveal) * 22).toFixed(2)}px, 0)`,
          }}
        >
          {heading}
        </h2>
      </header>

      <div ref={maskRef} className="showcase-body-mask">
        <div
          ref={rowsRef}
          className="showcase-rows"
          style={{
            transform: `translate3d(0, ${(-trackOffsetPx).toFixed(2)}px, 0)`,
          }}
        >
          {rows.map((row) => (
            <article key={row.id} className="showcase-row">
              <div className="showcase-row__visual-col">
                <div
                  className="showcase-row__frame"
                  data-media-slot="empty"
                  aria-hidden="true"
                />
              </div>

              <div className="showcase-row__desc-col">
                <div className="showcase-row__paragraphs">
                  {row.paragraphs.map((paragraph, idx) => (
                    <p key={idx} className="showcase-row__description">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>

              <div className="showcase-row__title-col">
                <h3 className="showcase-row__title">{row.title}</h3>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
