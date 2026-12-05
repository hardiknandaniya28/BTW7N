import { useEffect, useMemo, useState } from 'react';
import './LoadingIntro.css';

interface LoadingIntroProps {
  prefersReducedMotion: boolean;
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
  onComplete,
}: LoadingIntroProps) {
  const columns = useMemo(() => buildArchiveColumns(), []);
  const [brandVisible, setBrandVisible] = useState(prefersReducedMotion);
  const [brandText, setBrandText] = useState('BTW7N');
  const [brandExpanded, setBrandExpanded] = useState(false);
  const [topMarkVisible, setTopMarkVisible] = useState(prefersReducedMotion);
  const [visibleWordCount, setVisibleWordCount] = useState(
    prefersReducedMotion ? ECOSYSTEM_WORDS.length : 0,
  );
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const timers: number[] = [];

    if (prefersReducedMotion) {
      timers.push(window.setTimeout(() => setIsExiting(true), 1050));
      timers.push(window.setTimeout(onComplete, 1280));
      return () => {
        for (const id of timers) window.clearTimeout(id);
      };
    }

    // Subtle top archive label
    timers.push(window.setTimeout(() => setTopMarkVisible(true), 90));

    // Main BTW7N reveal -> controlled character scrambling/expansion -> clean resolution
    for (const frame of BRAND_FRAMES) {
      timers.push(
        window.setTimeout(() => {
          setBrandVisible(true);
          setBrandText(frame.text);
          setBrandExpanded(Boolean(frame.expanded));
        }, frame.atMs),
      );
    }

    // Right-side ecosystem list progressive line-by-line reveal
    ECOSYSTEM_WORDS.forEach((_, idx) => {
      const revealAt = 620 + idx * 195;
      timers.push(
        window.setTimeout(() => {
          setVisibleWordCount(idx + 1);
        }, revealAt),
      );
    });

    // Hold full resolved composition briefly (~750ms), then dissolve smoothly into site
    timers.push(window.setTimeout(() => setIsExiting(true), 2950));
    timers.push(window.setTimeout(onComplete, 3550));

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [prefersReducedMotion, onComplete]);

  return (
    <div
      className={`btw7n-loader ${isExiting ? 'btw7n-loader--exiting' : ''}`}
      role="status"
      aria-label="Loading BTW7N"
    >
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

      {/* Main kinetic BTW7N brand text */}
      <div className="btw7n-loader__brand-wrap">
        <p
          className={`btw7n-loader__brand ${
            brandVisible ? 'btw7n-loader__brand--visible' : ''
          } ${brandExpanded ? 'btw7n-loader__brand--expanded' : ''}`}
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
            }`}
          >
            {word}
          </li>
        ))}
      </ul>
    </div>
  );
}
