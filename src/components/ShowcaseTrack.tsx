import { useEffect, useRef, useState } from 'react';
import { smoothstep } from '../utils/math';
import './ShowcaseTrack.css';

export interface ShowcaseRow {
  id: string;
  title: string;
  description: string;
  tags: readonly string[];
  mediaType: 'concept-software' | 'photo';
  imageSrc: string;
  imageAlt: string;
}

interface ShowcaseTrackProps {
  kicker: string;
  heading: string;
  rows: readonly ShowcaseRow[];
  /** 0..1 visibility of this showcase stage (pinned heading + clipped rows viewport). */
  enterT: number;
  exitT: number;
  /** 0..1 continuous scroll progression across the rows inside this showcase. */
  rowsProgress: number;
  prefersReducedMotion: boolean;
}

/**
 * Conceptual software workspace + creative hardware frame for BTW7N Studio Row 1.
 * Communicates software tools in development without inventing product names or claims.
 */
function ConceptSoftwareVisual({ progress }: { progress: number }) {
  const playheadPct = 18 + progress * 64;
  const barHeights = [26, 54, 38, 72, 48, 86, 60, 42, 78, 34, 66, 50, 82, 44, 62, 30];

  return (
    <div className="showcase-concept-ui" aria-hidden="true">
      <img
        src="/images/belief/studio-tools.jpg"
        alt=""
        className="showcase-concept-ui__bg"
      />
      <div className="showcase-concept-ui__scrim" />

      <svg
        viewBox="0 0 640 380"
        className="showcase-concept-ui__svg"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Modular structural frame & crosshair grid */}
        <line x1="36" y1="54" x2="604" y2="54" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
        <line x1="36" y1="268" x2="604" y2="268" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
        <line x1="36" y1="326" x2="604" y2="326" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />

        {/* Node graph network representing multi-discipline creative linking */}
        <path
          d="M 110 158 C 195 158, 195 112, 290 112 C 370 112, 385 178, 472 178 C 518 178, 534 134, 566 134"
          fill="none"
          stroke="rgba(255,255,255,0.68)"
          strokeWidth="1.5"
        />
        <path
          d="M 110 158 C 190 158, 210 218, 315 218 C 395 218, 415 178, 472 178"
          fill="none"
          stroke="rgba(255,255,255,0.34)"
          strokeWidth="1.25"
          strokeDasharray="4 4"
        />

        <circle cx="110" cy="158" r="7" fill="#ffffff" />
        <circle cx="290" cy="112" r="5" fill="#050505" stroke="#ffffff" strokeWidth="2" />
        <circle cx="315" cy="218" r="5" fill="#050505" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
        <circle cx="472" cy="178" r="8" fill="#ffffff" />
        <circle cx="566" cy="134" r="4.5" fill="#050505" stroke="#ffffff" strokeWidth="1.5" />

        {/* Scrubbed playhead */}
        <line
          x1={playheadPct * 6.4}
          y1="54"
          x2={playheadPct * 6.4}
          y2="340"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="1.2"
        />

        {/* Audio / motion cadence bars */}
        {barHeights.map((h, i) => (
          <rect
            key={i}
            x={52 + i * 34}
            y={324 - h * 0.56}
            width="10"
            height={h * 0.56}
            fill={i % 3 === 0 ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.28)'}
          />
        ))}
      </svg>
    </div>
  );
}

export function ShowcaseTrack({
  kicker,
  heading,
  rows,
  enterT,
  exitT,
  rowsProgress,
  prefersReducedMotion,
}: ShowcaseTrackProps) {
  const maskRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [maxScrollY, setMaxScrollY] = useState(0);

  useEffect(() => {
    const maskEl = maskRef.current;
    const trackEl = trackRef.current;
    if (!maskEl || !trackEl) return;

    const measure = () => {
      const overflow = Math.max(0, trackEl.scrollHeight - maskEl.clientHeight + 24);
      setMaxScrollY(overflow);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(maskEl);
    ro.observe(trackEl);
    window.addEventListener('resize', measure);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rows.length]);

  const stageOpacity = enterT * (1 - exitT);
  const isInteractive = stageOpacity > 0.08;
  const headingSlideY = prefersReducedMotion
    ? 0
    : (1 - enterT) * 105 - exitT * 105;

  const translateY = prefersReducedMotion ? 0 : -rowsProgress * maxScrollY;

  return (
    <section
      aria-label={heading}
      className="showcase-stage"
      style={{
        opacity: stageOpacity,
        visibility: stageOpacity > 0.004 ? 'visible' : 'hidden',
        pointerEvents: isInteractive ? 'auto' : 'none',
      }}
      aria-hidden={!isInteractive}
    >
      {/* Anchored Top Section Header */}
      <header className="showcase-header">
        <p
          className="showcase-kicker"
          style={{
            opacity: enterT * (1 - exitT),
          }}
        >
          {kicker}
        </p>

        <div className="showcase-heading-mask">
          <h2
            className="showcase-heading"
            style={{
              transform: `translate3d(0, ${headingSlideY.toFixed(2)}%, 0)`,
            }}
          >
            {heading}
          </h2>
        </div>

        <div
          className="showcase-header__rule"
          style={{
            transform: prefersReducedMotion
              ? 'none'
              : `scaleX(${Math.min(1, enterT * 1.1).toFixed(3)})`,
          }}
        />
      </header>

      {/* Clipped 3-Column Scroll Showcase Track Beneath Pinned Heading */}
      <div ref={maskRef} className="showcase-body-mask">
        <div
          ref={trackRef}
          className="showcase-rows"
          style={{
            transform: `translate3d(0, ${translateY.toFixed(2)}px, 0)`,
          }}
        >
          {rows.map((row, idx) => {
            // Sequential row focus curve keyed cleanly to rowsProgress
            const stepSize = rows.length > 1 ? 1 / (rows.length - 1) : 1;
            const rowFocusStart = Math.max(0, (idx - 0.85) * stepSize);
            const rowFocusEnd = Math.min(1, idx * stepSize + 0.15);
            const localReveal = prefersReducedMotion
              ? enterT
              : idx === 0
                ? Math.max(smoothstep(0.08, 0.85, enterT), 0.25)
                : smoothstep(rowFocusStart, rowFocusEnd, rowsProgress);

            const clipInsetTop = prefersReducedMotion ? 0 : (1 - localReveal) * 14;
            const imgScale = prefersReducedMotion ? 1 : 1.04 - localReveal * 0.04;
            const textShiftY = prefersReducedMotion ? 0 : (1 - localReveal) * 16;

            return (
              <article key={row.id} className="showcase-row">
                {/* LEFT (52–54%): Large Editorial Visual Panel */}
                <div className="showcase-row__visual-col">
                  <div
                    className="showcase-row__frame"
                    style={{
                      clipPath: prefersReducedMotion
                        ? 'none'
                        : `inset(${clipInsetTop.toFixed(2)}% 0 0 0)`,
                    }}
                  >
                    {row.mediaType === 'concept-software' ? (
                      <ConceptSoftwareVisual progress={rowsProgress} />
                    ) : (
                      <img
                        src={row.imageSrc}
                        alt={row.imageAlt}
                        className="showcase-row__img"
                        style={{
                          transform: `scale(${imgScale.toFixed(4)})`,
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* CENTER (~26%): Description + Anchored Scope Tags */}
                <div
                  className="showcase-row__desc-col"
                  style={{
                    opacity: Math.max(0.38, localReveal),
                    transform: `translate3d(0, ${textShiftY.toFixed(2)}px, 0)`,
                  }}
                >
                  <p className="showcase-row__desc">{row.description}</p>
                  <ul className="showcase-row__tags">
                    {row.tags.map((tag) => (
                      <li key={tag} className="showcase-row__tag">
                        {tag}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* RIGHT (~21%): Prominent Featured Title */}
                <div
                  className="showcase-row__title-col"
                  style={{
                    opacity: Math.max(0.45, localReveal),
                    transform: `translate3d(0, ${(textShiftY * 1.15).toFixed(2)}px, 0)`,
                  }}
                >
                  <h3 className="showcase-row__title">{row.title}</h3>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
