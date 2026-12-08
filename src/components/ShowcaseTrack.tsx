import { smoothstep } from '../utils/math';
import './ShowcaseTrack.css';

interface ShowcaseTrackProps {
  heading: string;
  paragraphs: readonly string[];
  enterT: number;
  exitT: number;
  holdProgress: number;
  prefersReducedMotion: boolean;
}

/**
 * Editorial UPCOMING PROJECTS statement section rendered in bold white
 * typography on a pure black background with continuous scroll entry and exit.
 */
export function ShowcaseTrack({
  heading,
  paragraphs,
  enterT,
  exitT,
  holdProgress,
  prefersReducedMotion,
}: ShowcaseTrackProps) {
  const enterOpacity = smoothstep(0.0, 0.3, enterT);
  const exitOpacity = 1 - smoothstep(0.55, 1.0, exitT);
  const sectionOpacity = enterOpacity * exitOpacity;
  const isVisible = enterT > 0.004 && exitT < 0.996;

  // Enters directly beneath Belief; releases upward right before Join Us
  const stageTranslateVh = prefersReducedMotion
    ? 0
    : (1 - enterT) * 52 - exitT * 92;

  const subtleReadDriftPx = prefersReducedMotion ? 0 : -holdProgress * 16;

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
      <div
        className="showcase-editorial-wrap"
        style={{
          transform: `translate3d(0, ${subtleReadDriftPx.toFixed(2)}px, 0)`,
        }}
      >
        <header className="showcase-header">
          <h2 className="showcase-heading">{heading}</h2>
        </header>

        <div className="showcase-editorial-body">
          {paragraphs.map((paragraph, idx) => (
            <p key={idx} className="showcase-editorial-paragraph">
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
