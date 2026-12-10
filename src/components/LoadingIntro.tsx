import { type CSSProperties, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { smoothstep } from '../utils/math';
import './LoadingIntro.css';

interface LoadingIntroProps {
  transitionProgress: number;
  prefersReducedMotion: boolean;
  headerBrandAnchorRef: RefObject<HTMLSpanElement | null>;
  hideBrandOnMobileForm?: boolean;
  onIntroSettled: () => void;
}

const ECOSYSTEM_WORDS = [
  'IDEAS',
  'PEOPLE',
  'EXPERIMENTS',
  'CULTURE',
  'CREATION',
  'COLLABORATIONS',
  'EXPERIENCES',
] as const;

const ARCHIVE_TOKENS = [
  'DISCIPLINES',
  'INTELLIGENCE',
  'PERCEPTION',
  'EXPERIMENT',
  'MOVEMENT',
  'SOUND+FORM',
  'HUMAN EDGE',
  'ARCHIVE//01',
  'SYNTHESIS',
  'COLLISION',
  'CULTURE',
  'INQUIRY',
  'PRACTICE',
  'LANGUAGE',
  'CURIOSITY',
  'CONNECTION',
  'UNSEEN',
  'SIGNAL/07',
  'STUDIO/HQ',
  'MOTION',
  'CROSS-FIELD',
  'METHOD',
  'EXPLORE',
  'CREATION',
] as const;

/**
 * Controlled kinetic character frames inspired by the reference's
 * rapid horizontal multiplication & glyph transformation before resolving to BTW7N.
 */
const BRAND_FRAMES: ReadonlyArray<{
  atMs: number;
  text: string;
  expanded?: boolean;
}> = [
  { atMs: 260, text: 'BTW7N' },
  { atMs: 820, text: 'B7W7N' },
  { atMs: 920, text: 'BBTW7N' },
  { atMs: 1020, text: 'BBTTW77N' },
  { atMs: 1120, text: 'BBBBTTW77NN', expanded: true },
  { atMs: 1240, text: 'BBBBBTTTTT\nWWWWW77777\nNNNNN', expanded: true },
  { atMs: 1380, text: 'B8TTTWW77N\nW77NNB8TTW\nNN77B', expanded: true },
  { atMs: 1520, text: 'BBBBTTTTWW\n7777NNNN', expanded: true },
  { atMs: 1660, text: 'BTW7N00' },
  { atMs: 1770, text: 'B+W7N' },
  { atMs: 1870, text: 'BT#7N' },
  { atMs: 1970, text: 'BTW?N' },
  { atMs: 2070, text: 'BTW7N' },
];

const COLUMN_COUNT = 8;
const LINES_PER_COLUMN = 140;

function buildArchiveColumns(): string[][] {
  const columns: string[][] = [];
  for (let col = 0; col < COLUMN_COUNT; col++) {
    const lines: string[] = [];
    for (let row = 0; row < LINES_PER_COLUMN; row++) {
      const code = String((col * 17 + row * 3 + 1) % 99).padStart(2, '0');
      const token = ARCHIVE_TOKENS[(col * 5 + row * 7) % ARCHIVE_TOKENS.length];
      const suffix = row % 4 === 0 ? `//${(row + col) % 9}` : '';
      lines.push(`BTW7N/${code} ${token}${suffix}`);
    }
    columns.push(lines);
  }
  return columns;
}

interface BrandDelta {
  dx: number;
  dy: number;
  scale: number;
}

export function LoadingIntro({
  transitionProgress,
  prefersReducedMotion,
  headerBrandAnchorRef,
  hideBrandOnMobileForm = false,
  onIntroSettled,
}: LoadingIntroProps) {
  const columns = useMemo(() => buildArchiveColumns(), []);
  const brandRef = useRef<HTMLParagraphElement>(null);

  const [brandVisible, setBrandVisible] = useState(prefersReducedMotion);
  const [brandText, setBrandText] = useState('BTW7N');
  const [brandExpanded, setBrandExpanded] = useState(false);
  const [introFinished, setIntroFinished] = useState(prefersReducedMotion);
  const [topMarkVisible, setTopMarkVisible] = useState(prefersReducedMotion);
  const [visibleWordCount, setVisibleWordCount] = useState(
    prefersReducedMotion ? ECOSYSTEM_WORDS.length : 0,
  );
  const [delta, setDelta] = useState<BrandDelta>({ dx: 0, dy: 0, scale: 0.25 });

  // Measure the exact delta from BTW7N's hero position to the top-left header anchor
  const measureHeaderTarget = useCallback(() => {
    const sourceEl = brandRef.current;
    const anchorEl = headerBrandAnchorRef.current;
    if (!sourceEl || !anchorEl) return;

    const wrapEl = sourceEl.parentElement;
    if (!wrapEl) return;

    // Only measure single-line resolved BTW7N dimensions
    const wrapRect = wrapEl.getBoundingClientRect();
    const startCenterX = wrapRect.left + sourceEl.offsetLeft + sourceEl.offsetWidth / 2;
    const startCenterY = wrapRect.top + sourceEl.offsetTop + sourceEl.offsetHeight / 2;
    const sourceFontSize = parseFloat(window.getComputedStyle(sourceEl).fontSize) || 48;

    const anchorRect = anchorEl.getBoundingClientRect();
    const targetCenterX = anchorRect.left + anchorRect.width / 2;
    const targetCenterY = anchorRect.top + anchorRect.height / 2;
    const targetFontSize = parseFloat(window.getComputedStyle(anchorEl).fontSize) || 14;

    setDelta({
      dx: targetCenterX - startCenterX,
      dy: targetCenterY - startCenterY,
      scale: targetFontSize / sourceFontSize,
    });
  }, [headerBrandAnchorRef]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(measureHeaderTarget);
    window.addEventListener('resize', measureHeaderTarget);
    let cancelled = false;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) measureHeaderTarget();
      });
    }
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureHeaderTarget);
    };
  }, [measureHeaderTarget]);

  // Re-measure cleanly right once BTW7N finishes resolving to single line
  useEffect(() => {
    if (!brandExpanded && brandText === 'BTW7N') {
      const id = window.requestAnimationFrame(measureHeaderTarget);
      return () => window.cancelAnimationFrame(id);
    }
  }, [brandExpanded, brandText, measureHeaderTarget]);

  // Run the opening homepage animation once on load and keep the scene visible
  useEffect(() => {
    const timers: number[] = [];

    if (prefersReducedMotion) {
      onIntroSettled();
      return;
    }

    timers.push(window.setTimeout(() => setTopMarkVisible(true), 90));

    for (const frame of BRAND_FRAMES) {
      timers.push(
        window.setTimeout(() => {
          setBrandVisible(true);
          setBrandText(frame.text);
          setBrandExpanded(Boolean(frame.expanded));
        }, frame.atMs),
      );
    }

    ECOSYSTEM_WORDS.forEach((_, idx) => {
      const revealAt = 620 + idx * 195;
      timers.push(
        window.setTimeout(() => {
          setVisibleWordCount(idx + 1);
        }, revealAt),
      );
    });

    timers.push(
      window.setTimeout(() => {
        setIntroFinished(true);
        onIntroSettled();
      }, 2200),
    );

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [prefersReducedMotion, onIntroSettled]);

  // Automatic/unified progression: 0 = Intro screen on load, 0->1 = exit into Belief
  const heroTransitionT = prefersReducedMotion
    ? transitionProgress >= 1
      ? 1
      : 0
    : smoothstep(0, 0.95, transitionProgress);
  const heroFadeT = prefersReducedMotion
    ? transitionProgress >= 1
      ? 1
      : 0
    : smoothstep(0.08, 0.96, transitionProgress);

  const isTransitioning = transitionProgress > 0.005;
  const activeBrandText = isTransitioning || introFinished ? 'BTW7N' : brandText;
  const activeBrandExpanded = isTransitioning || introFinished ? false : brandExpanded;

  const brandX = delta.dx * heroTransitionT;
  const brandY = delta.dy * heroTransitionT;
  const brandScale = 1 + (delta.scale - 1) * heroTransitionT;
  const brandLetterSpacing = -0.025 + 0.085 * heroTransitionT;

  const heroLayerStyle: CSSProperties = {
    transform: prefersReducedMotion
      ? 'none'
      : `translate3d(0, ${(-heroTransitionT * 38).toFixed(2)}vh, 0)`,
    opacity: 1 - heroFadeT,
    visibility: heroFadeT >= 0.995 ? 'hidden' : 'visible',
  };

  const brandStyle: CSSProperties | undefined =
    heroTransitionT > 0
      ? {
          transform: `translate3d(${brandX.toFixed(2)}px, ${brandY.toFixed(2)}px, 0) scale(${brandScale.toFixed(4)})`,
          letterSpacing: `${brandLetterSpacing.toFixed(4)}em`,
        }
      : undefined;

  return (
    <>
      {/* Opening Homepage Hero Scene — rises upward and dissolves on scroll */}
      <section
        aria-label="introduction"
        className="btw7n-hero-layer"
        style={heroLayerStyle}
        aria-hidden={heroFadeT >= 0.995}
      >
        <div className="btw7n-hero-backdrop" aria-hidden="true" />

        <div
          className={`btw7n-loader__top-mark ${
            topMarkVisible ? 'btw7n-loader__top-mark--visible' : ''
          }`}
          aria-hidden="true"
        >
          BTW7N
        </div>

        {/* Progressive dense archive columns */}
        <div className="btw7n-loader__archive" aria-hidden="true">
          {columns.map((lines, colIdx) => (
            <div
              key={colIdx}
              className="btw7n-loader__col"
              style={
                {
                  '--col-delay': `${80 + colIdx * 125}ms`,
                  '--col-dur': `${760 + (colIdx % 3) * 140}ms`,
                } as CSSProperties
              }
            >
              {lines.map((line, lineIdx) => (
                <span className="btw7n-loader__archive-line" key={lineIdx}>
                  {line}
                </span>
              ))}
            </div>
          ))}
        </div>

        {/* Right-side vertical ecosystem word list */}
        <ul className="btw7n-loader__list">
          {ECOSYSTEM_WORDS.map((word, idx) => (
            <li
              key={word}
              className={`btw7n-loader__item ${
                idx < visibleWordCount ? 'btw7n-loader__item--visible' : ''
              }`}
            >
              {word}
            </li>
          ))}
        </ul>
      </section>

      {/* Single continuous BTW7N element: starts in Hero left, settles into top-left header */}
      <div className="btw7n-brand-stage" aria-hidden={hideBrandOnMobileForm}>
        <p
          ref={brandRef}
          className={`btw7n-loader__brand ${
            brandVisible || isTransitioning ? 'btw7n-loader__brand--visible' : ''
          } ${activeBrandExpanded ? 'btw7n-loader__brand--expanded' : ''} ${
            hideBrandOnMobileForm ? 'btw7n-loader__brand--hidden-mobile' : ''
          }`}
          style={brandStyle}
        >
          {activeBrandText}
        </p>
      </div>
    </>
  );
}
