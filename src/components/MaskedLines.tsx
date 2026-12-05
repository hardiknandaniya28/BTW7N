import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

export type LineRevealState = 'entering' | 'visible' | 'exiting';

interface MaskedLinesProps {
  text: string;
  as: 'h1' | 'p';
  className: string;
  state: LineRevealState;
  baseDelayMs?: number;
  staggerMs?: number;
  exitStaggerMs?: number;
}

/**
 * Splits naturally wrapped typography into exact visual lines using a hidden
 * measurement mirror, then animates each line through an overflow-hidden mask.
 */
export function MaskedLines({
  text,
  as: Tag,
  className,
  state,
  baseDelayMs = 0,
  staggerMs = 65,
  exitStaggerMs = 45,
}: MaskedLinesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<string[]>([text]);

  const tokens = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);

  const measureLines = useCallback(() => {
    const mirror = mirrorRef.current;
    if (!mirror) return;

    const wordEls = mirror.querySelectorAll<HTMLSpanElement>('[data-word-idx]');
    if (wordEls.length === 0) {
      setLines([text]);
      return;
    }

    const grouped: string[] = [];
    let currentTop: number | null = null;
    let currentWords: string[] = [];

    wordEls.forEach((el) => {
      const top = el.offsetTop;
      const word = el.dataset.wordText ?? '';
      if (currentTop === null || Math.abs(top - currentTop) <= 4) {
        currentTop = currentTop ?? top;
        currentWords.push(word);
      } else {
        grouped.push(currentWords.join(' '));
        currentTop = top;
        currentWords = [word];
      }
    });

    if (currentWords.length > 0) {
      grouped.push(currentWords.join(' '));
    }

    if (grouped.length > 0) {
      setLines((prev) =>
        prev.length === grouped.length && prev.every((l, i) => l === grouped[i])
          ? prev
          : grouped,
      );
    }
  }, [text]);

  useLayoutEffect(() => {
    measureLines();
  }, [measureLines]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => {
      measureLines();
    });
    ro.observe(container);

    let cancelled = false;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) measureLines();
      });
    }

    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [measureLines]);

  return (
    <div ref={containerRef} className="masked-lines-root">
      {/* Hidden mirror with identical typography for exact natural line measurement */}
      <div
        ref={mirrorRef}
        className={`${className} masked-lines-mirror`}
        aria-hidden="true"
      >
        {tokens.map((word, idx) => (
          <span
            key={idx}
            data-word-idx={idx}
            data-word-text={word}
          >
            {word}
            {idx < tokens.length - 1 ? ' ' : ''}
          </span>
        ))}
      </div>

      <Tag className={className} aria-label={text}>
        {lines.map((line, idx) => {
          const delayMs =
            state === 'exiting'
              ? idx * exitStaggerMs
              : baseDelayMs + idx * staggerMs;

          return (
            <span className="editorial-line-mask" key={`${idx}-${line}`} aria-hidden="true">
              <span
                className={`editorial-line-inner editorial-line-inner--${state}`}
                style={{ '--line-delay': `${delayMs}ms` } as React.CSSProperties}
              >
                {line}
              </span>
            </span>
          );
        })}
      </Tag>
    </div>
  );
}
