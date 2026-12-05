import { PointerOffset } from '../hooks/usePointerParallax';
import { type LineRevealState, MaskedLines } from './MaskedLines';

interface BeliefSequenceProps {
  scrollProgress: number;
  pointerOffset: PointerOffset;
  isMobile: boolean;
  prefersReducedMotion: boolean;
  /** Controlled by LoadingIntro handoff so entrance begins at the exact reveal moment. */
  isRevealed: boolean;
}

const HEADLINE_TEXT =
  'WE MAKE COOL SHIT';

const DEFINITION_TEXT =
  'We discover people across disciplines, discover what they know and what they can create, map their creative languages, and assemble unconventional combinations of talent to create human experiences and original cultural projects.';

export function BeliefSequence({
  scrollProgress,
  pointerOffset,
  isMobile,
  prefersReducedMotion,
  isRevealed,
}: BeliefSequenceProps) {
  let revealState: LineRevealState = 'entering';
  if (isRevealed) {
    revealState = scrollProgress >= 0.18 ? 'exiting' : 'visible';
  }

  const isInteractive = isRevealed && scrollProgress < 0.42;

  const px = isMobile || prefersReducedMotion ? 0 : pointerOffset.x * 4;
  const py = isMobile || prefersReducedMotion ? 0 : pointerOffset.y * 3;

  return (
    <section
      aria-label="belief"
      className="belief-editorial"
      style={{
        transform: `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`,
        pointerEvents: isInteractive ? 'auto' : 'none',
      }}
      aria-hidden={!isInteractive}
    >
      <MaskedLines
        as="h1"
        text={HEADLINE_TEXT}
        className="belief-headline"
        state={revealState}
        baseDelayMs={40}
        staggerMs={75}
        exitStaggerMs={45}
      />

      <MaskedLines
        as="p"
        text={DEFINITION_TEXT}
        className="belief-summary"
        state={revealState}
        baseDelayMs={290}
        staggerMs={48}
        exitStaggerMs={35}
      />
    </section>
  );
}
