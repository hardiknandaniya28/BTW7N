import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './LoadingIntro.css';

interface LoadingIntroProps {
  prefersReducedMotion: boolean;
  targetBrandRef: RefObject<HTMLDivElement | null>;
  onRevealStart: () => void;
  onComplete: () => void;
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
const LINES_PER_COLUMN = 56;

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

export function LoadingIntro({
  prefersReducedMotion,
  targetBrandRef,
  onRevealStart,
  onComplete,
}: LoadingIntroProps) {
  const columns = useMemo(() => buildArchiveColumns(), []);
  const brandRef = useRef<HTMLParagraphElement>(null);

  const [brandVisible, setBrandVisible] = useState(prefersReducedMotion);
  const [brandText, setBrandText] = useState('BTW7N');
  const [brandExpanded, setBrandExpanded] = useState(false);
  const [topMarkVisible, setTopMarkVisible] = useState(prefersReducedMotion);
  const [visibleWordCount, setVisibleWordCount] = useState(
    prefersReducedMotion ? ECOSYSTEM_WORDS.length : 0,
  );

  // Coordinated transition stages after loading animation finishes
  const [isMovingToCenter, setIsMovingToCenter] = useState(false);
  const [isFadingElements, setIsFadingElements] = useState(false);
  const [isRevealingBelief, setIsRevealingBelief] = useState(false);
  const [brandTransform, setBrandTransform] = useState<string | undefined>(undefined);

  const computeCenterTransform = useCallback(() => {
    const sourceEl = brandRef.current;
    if (!sourceEl) return;

    // Measure untransformed origin center by reading offset relative to viewport
    const wrapEl = sourceEl.parentElement;
    if (!wrapEl) return;

    const wrapRect = wrapEl.getBoundingClientRect();
    const startCenterX = wrapRect.left + sourceEl.offsetLeft + sourceEl.offsetWidth / 2;
    const startCenterY = wrapRect.top + sourceEl.offsetTop + sourceEl.offsetHeight / 2;
    const sourceFontSize = parseFloat(window.getComputedStyle(sourceEl).fontSize) || 48;

    const targetEl = targetBrandRef.current;
    let targetCenterX = window.innerWidth / 2;
    let targetCenterY = window.innerHeight / 2;
    let scale = 0.5;

    if (targetEl) {
      const targetRect = targetEl.getBoundingClientRect();
      targetCenterX = targetRect.left + targetRect.width / 2;
      targetCenterY = targetRect.top + targetRect.height / 2;
      const targetFontSize = parseFloat(window.getComputedStyle(targetEl).fontSize) || 32;
      scale = targetFontSize / sourceFontSize;
    }

    const dx = targetCenterX - startCenterX;
    const dy = targetCenterY - startCenterY;

    setBrandTransform(
      `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
    );
  }, [targetBrandRef]);

  useEffect(() => {
    if (!isMovingToCenter) return;
    const frameId = window.requestAnimationFrame(() => {
      computeCenterTransform();
    });
    window.addEventListener('resize', computeCenterTransform);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', computeCenterTransform);
    };
  }, [isMovingToCenter, computeCenterTransform]);

  useEffect(() => {
    const timers: number[] = [];

    if (prefersReducedMotion) {
      timers.push(
        window.setTimeout(() => {
          setIsFadingElements(true);
          setIsRevealingBelief(true);
          onRevealStart();
        }, 900),
      );
      timers.push(window.setTimeout(onComplete, 1180));
      return () => {
        for (const id of timers) window.clearTimeout(id);
      };
    }

    // Subtle top archive label
    timers.push(window.setTimeout(() => setTopMarkVisible(true), 90));

    // Phase A (Existing loading animation — preserved intact): 260ms -> 2070ms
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

    // Phase B — Continuous Loading -> Belief Page Transition (~1850ms):
    // 0–20% (2650ms): BTW7N starts moving horizontally from left toward exact center
    timers.push(
      window.setTimeout(() => {
        setIsMovingToCenter(true);
      }, 2650),
    );

    // 20–50% (2920ms): Archive columns & right-side ecosystem list progressively fade out
    timers.push(
      window.setTimeout(() => {
        setIsFadingElements(true);
      }, 2920),
    );

    // 50–75% (3580ms): BTW7N nears center; black loading backdrop dissolves to reveal Belief page
    timers.push(
      window.setTimeout(() => {
        setIsRevealingBelief(true);
        onRevealStart();
      }, 3580),
    );

    // 75–100% (4520ms): Belief page is fully visible, BTW7N settled seamlessly into center; hand off
    timers.push(window.setTimeout(onComplete, 4520));

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [prefersReducedMotion, onRevealStart, onComplete]);

  return (
    <div
      className={`btw7n-loader ${isRevealingBelief ? 'btw7n-loader--passthrough' : ''}`}
      role="status"
      aria-label="Loading BTW7N"
    >
      {/* Solid #000 backdrop prevents Belief page flash until 50–75% reveal stage */}
      <div
        className={`btw7n-loader__backdrop ${
          isRevealingBelief ? 'btw7n-loader__backdrop--fading' : ''
        }`}
        aria-hidden="true"
      />

      <div
        className={`btw7n-loader__top-mark ${
          topMarkVisible ? 'btw7n-loader__top-mark--visible' : ''
        } ${isFadingElements ? 'btw7n-loader__top-mark--exiting' : ''}`}
        aria-hidden="true"
      >
        BTW7N
      </div>

      {/* Progressive dense archive columns */}
      <div className="btw7n-loader__archive" aria-hidden="true">
        {columns.map((lines, colIdx) => (
          <div
            key={colIdx}
            className={`btw7n-loader__col ${
              isFadingElements ? 'btw7n-loader__col--exiting' : ''
            }`}
            style={
              {
                '--col-delay': `${80 + colIdx * 125}ms`,
                '--col-dur': `${760 + (colIdx % 3) * 140}ms`,
                '--col-exit-delay': `${(COLUMN_COUNT - 1 - colIdx) * 55}ms`,
              } as React.CSSProperties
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

      {/* Same BTW7N text physically travelling from left to center */}
      <div className="btw7n-loader__brand-wrap">
        <p
          ref={brandRef}
          className={`btw7n-loader__brand ${
            brandVisible ? 'btw7n-loader__brand--visible' : ''
          } ${brandExpanded ? 'btw7n-loader__brand--expanded' : ''} ${
            isMovingToCenter ? 'btw7n-loader__brand--moving' : ''
          } ${isRevealingBelief ? 'btw7n-loader__brand--settling' : ''}`}
          style={brandTransform ? { transform: brandTransform } : undefined}
        >
          {brandText}
        </p>
      </div>

      {/* Right-side vertical ecosystem word list */}
      <ul className="btw7n-loader__list">
        {ECOSYSTEM_WORDS.map((word, idx) => (
          <li
            key={word}
            className={`btw7n-loader__item ${
              idx < visibleWordCount ? 'btw7n-loader__item--visible' : ''
            } ${isFadingElements ? 'btw7n-loader__item--exiting' : ''}`}
            style={
              {
                '--item-exit-delay': `${idx * 40}ms`,
              } as React.CSSProperties
            }
          >
            {word}
          </li>
        ))}
      </ul>
    </div>
  );
}
