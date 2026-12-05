import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { type LineRevealState, MaskedLines } from './MaskedLines';

interface BeliefSequenceProps {
  scrollProgress: number;
  pointerOffset: PointerOffset;
  isMobile: boolean;
  prefersReducedMotion: boolean;
}

const HEADLINE_TEXT =
  'A MULTIDISCIPLINARY CREATIVE STUDIO AND CREATIVE INTELLIGENCE PLATFORM.';

const DEFINITION_TEXT =
  'We discover people across disciplines, discover what they know and what they can create, map their creative languages, and assemble unconventional combinations of talent to create human experiences and original cultural projects.';

export function BeliefSequence({
  scrollProgress,
  pointerOffset,
  isMobile,
  prefersReducedMotion,
}: BeliefSequenceProps) {
  // Belief curtain emerges smoothly from below as user scrolls down from Hero (0.03 -> 0.34)
  const enterT = smoothstep(0.03, 0.34, scrollProgress);
  const exitFadeT = smoothstep(0.62, 0.72, scrollProgress);

  let revealState: LineRevealState = 'entering';
  if (scrollProgress >= 0.56) {
    revealState = 'exiting';
  } else if (scrollProgress >= 0.13) {
    revealState = 'visible';
  }

  const curtainYPercent = prefersReducedMotion ? 0 : (1 - enterT) * 100;
  const curtainOpacity = prefersReducedMotion
    ? enterT * (1 - exitFadeT)
    : enterT > 0.005
      ? 1 - exitFadeT
      : 0;

  const isInteractive = enterT > 0.45 && exitFadeT < 0.55;

  const px = isMobile || prefersReducedMotion ? 0 : pointerOffset.x * 4;
  const py = isMobile || prefersReducedMotion ? 0 : pointerOffset.y * 3;

  return (
    <section
      aria-label="belief"
      className="belief-curtain"
      style={{
        opacity: curtainOpacity,
        transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
        pointerEvents: isInteractive ? 'auto' : 'none',
        visibility: curtainOpacity <= 0.005 ? 'hidden' : 'visible',
      }}
      aria-hidden={!isInteractive}
    >
      <div
        className="belief-editorial"
        style={{
          transform: `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`,
        }}
      >
        <MaskedLines
          as="h1"
          text={HEADLINE_TEXT}
          className="belief-headline"
          state={revealState}
          baseDelayMs={20}
          staggerMs={65}
          exitStaggerMs={42}
        />

        <MaskedLines
          as="p"
          text={DEFINITION_TEXT}
          className="belief-summary"
          state={revealState}
          baseDelayMs={230}
          staggerMs={44}
          exitStaggerMs={32}
        />
      </div>
    </section>
  );
}
