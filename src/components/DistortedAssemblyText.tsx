import { useMemo } from 'react';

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

interface CharMetrics {
  ch: string;
  staggerStart: number;
  staggerEnd: number;
  leftY: number;
  rightY: number;
  leftScaleY: number;
  rightScaleY: number;
}

/**
 * Recreates the dual-slice vertical character distortion & baseline assembly
 * seen in the reference video (00:14 -> 00:17): each glyph splits vertically
 * into two displaced slices inside an overflow-clipped slot and assembles into
 * crisp typography as scroll progresses.
 */
export function DistortedAssemblyText({
  text,
  progress,
  className = '',
  prefersReducedMotion,
}: DistortedAssemblyTextProps) {
  const words = useMemo(() => {
    const tokens = text.split(' ');
    let globalIdx = 0;
    const totalNonSpace = text.replace(/\s+/g, '').length || 1;

    return tokens.map((word) => {
      const chars: CharMetrics[] = Array.from(word).map((ch) => {
        const idx = globalIdx++;
        const norm = idx / totalNonSpace;
        // Stagger arrival smoothly across characters while finishing together by 1.0
        const staggerStart = norm * 0.42;
        const staggerEnd = Math.min(1, staggerStart + 0.56);

        // Deterministic opposing vertical displacements per half-slice
        const s1 = Math.sin(idx * 2.71 + 0.4);
        const s2 = Math.cos(idx * 3.17 + 1.1);
        const leftY = (s1 >= 0 ? 1 : -1) * (72 + Math.abs(s2) * 48);
        const rightY = (s2 >= 0 ? -1 : 1) * (68 + Math.abs(s1) * 52);

        return {
          ch,
          staggerStart,
          staggerEnd,
          leftY,
          rightY,
          leftScaleY: 1.08 + Math.abs(s1) * 0.24,
          rightScaleY: 1.08 + Math.abs(s2) * 0.24,
        };
      });

      return { word, chars };
    });
  }, [text]);

  const effectiveProgress = prefersReducedMotion ? (progress > 0.08 ? 1 : 0) : progress;

  return (
    <h1 className={className} aria-label={text}>
      {words.map((token, wIdx) => (
        <span key={wIdx} className="distort-word" aria-hidden="true">
          {token.chars.map((m, cIdx) => {
            const localT = smoothstep(m.staggerStart, m.staggerEnd, effectiveProgress);
            const inv = 1 - localT;

            const lY = m.leftY * inv;
            const rY = m.rightY * inv;
            const lSY = 1 + (m.leftScaleY - 1) * inv;
            const rSY = 1 + (m.rightScaleY - 1) * inv;

            return (
              <span key={cIdx} className="distort-char">
                {/* Invisible native-kerning glyph establishes exact baseline & width */}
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
