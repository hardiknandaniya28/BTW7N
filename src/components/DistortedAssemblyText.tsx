import { useMemo } from 'react';
import { segmentHeadlineTokens } from '../utils/headlineSegments';

interface DistortedAssemblyTextProps {
  text: string;
  /** Progress 0..1: 0 = fractured/clipped fragments, 1 = crisp assembled words. */
  progress: number;
  className?: string;
  prefersReducedMotion: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

interface UnitMetrics {
  ch: string;
  isGujarati: boolean;
  staggerStart: number;
  staggerEnd: number;
  leftY: number;
  rightY: number;
  leftScaleY: number;
  rightScaleY: number;
}

/**
 * Recreates the dual-slice vertical character distortion & baseline assembly
 * while treating Gujarati phrases as single shaped units so vowel marks
 * and conjuncts animate cleanly without splitting or clipping.
 */
export function DistortedAssemblyText({
  text,
  progress,
  className = '',
  prefersReducedMotion,
}: DistortedAssemblyTextProps) {
  const words = useMemo(() => {
    const tokens = segmentHeadlineTokens(text);
    const totalUnits =
      tokens.reduce((sum, token) => sum + token.units.length, 0) || 1;
    let globalIdx = 0;

    return tokens.map((token) => {
      const units: UnitMetrics[] = token.units.map((unit) => {
        const idx = globalIdx++;
        const norm = idx / totalUnits;
        const staggerStart = norm * 0.42;
        const staggerEnd = Math.min(1, staggerStart + 0.56);

        const s1 = Math.sin(idx * 2.71 + 0.4);
        const s2 = Math.cos(idx * 3.17 + 1.1);
        const leftY = (s1 >= 0 ? 1 : -1) * (72 + Math.abs(s2) * 48);
        const rightY = (s2 >= 0 ? -1 : 1) * (68 + Math.abs(s1) * 52);

        return {
          ch: unit.text,
          isGujarati: unit.isGujarati,
          staggerStart,
          staggerEnd,
          leftY,
          rightY,
          leftScaleY: 1.08 + Math.abs(s1) * 0.24,
          rightScaleY: 1.08 + Math.abs(s2) * 0.24,
        };
      });

      return { token, units };
    });
  }, [text]);

  const effectiveProgress = prefersReducedMotion ? (progress > 0.08 ? 1 : 0) : progress;

  return (
    <h1 className={className} aria-label={text}>
      {words.map(({ token, units }, wIdx) => (
        <span
          key={wIdx}
          className={`distort-word${token.isGujarati ? ' distort-word--gujarati' : ''}`}
          lang={token.isGujarati ? 'gu' : undefined}
          aria-hidden="true"
        >
          {units.map((m, cIdx) => {
            const localT = smoothstep(m.staggerStart, m.staggerEnd, effectiveProgress);
            const inv = 1 - localT;

            if (m.isGujarati) {
              const gY = (m.leftY >= 0 ? 1 : -1) * 56 * inv;
              const gSY = 1 + 0.14 * inv;
              return (
                <span key={cIdx} className="distort-char distort-char--gujarati">
                  <span className="distort-char__spacer">{m.ch}</span>
                  <span
                    className="distort-char__slice distort-char__slice--whole"
                    style={{
                      opacity: smoothstep(0, 0.35, localT),
                      transform: `translate3d(0, ${gY.toFixed(2)}%, 0) scaleY(${gSY.toFixed(3)})`,
                    }}
                  >
                    {m.ch}
                  </span>
                </span>
              );
            }

            const lY = m.leftY * inv;
            const rY = m.rightY * inv;
            const lSY = 1 + (m.leftScaleY - 1) * inv;
            const rSY = 1 + (m.rightScaleY - 1) * inv;

            return (
              <span key={cIdx} className="distort-char">
                <span className="distort-char__spacer">{m.ch}</span>
                <span
                  className="distort-char__slice distort-char__slice--left"
                  style={{
                    transform: `translate3d(0, ${lY.toFixed(2)}%, 0) scaleY(${lSY.toFixed(3)})`,
                  }}
                >
                  {m.ch}
                </span>
                <span
                  className="distort-char__slice distort-char__slice--right"
                  style={{
                    transform: `translate3d(0, ${rY.toFixed(2)}%, 0) scaleY(${rSY.toFixed(3)})`,
                  }}
                >
                  {m.ch}
                </span>
              </span>
            );
          })}
          {wIdx < words.length - 1 ? <span className="distort-space"> </span> : null}
        </span>
      ))}
    </h1>
  );
}
