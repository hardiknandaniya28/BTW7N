import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { DistortedAssemblyText } from './DistortedAssemblyText';
import { GalleryScene } from './GalleryScene';
import { ShowcaseTrack } from './ShowcaseTrack';

interface BeliefSequenceProps {
  scrollProgress: number;
  transitionProgress: number;
  pointerOffset: PointerOffset;
  prefersReducedMotion: boolean;
  onGalleryReady: () => void;
}

const HEADLINE_TEXT =
  'A MULTIDISCIPLINARY CREATIVE STUDIO & CREATIVE INTELLIGENCE PLATFORM making cool shit that performs';

const DEFINITION_TEXT =
  'We discover people across disciplines, map their creative languages, and assemble unconventional combinations of talent to create human experiences and original cultural projects.';

const UPCOMING_PROJECTS_PARAGRAPHS: readonly string[] = [
  'BTW7N Studios helps people work, collaborate, and build faster, smarter, and more freely than ever before.',
  "Whether you're a designer, filmmaker, musician, developer, athlete, or work in any discipline or somewhere in between, these tools are built to power your process.",
];

export function BeliefSequence({
  scrollProgress,
  transitionProgress,
  pointerOffset,
  prefersReducedMotion,
  onGalleryReady,
}: BeliefSequenceProps) {
  // Progressive reveal synchronized with automatic intro exit (0 -> 1)
  const beliefEnterT = prefersReducedMotion
    ? transitionProgress >= 1
      ? 1
      : 0
    : smoothstep(0.04, 0.92, transitionProgress);

  // Phase 1 (0.00 -> 0.36): 3D gallery overhead-to-corridor camera descent.
  // Phase 2 (0.36 -> 0.44): gallery lifts while black Belief curtain rises.
  const galleryShiftT = smoothstep(0.36, 0.44, scrollProgress);

  // OUR BELIEF headline + definition moment (0.365 -> 0.44), followed by smooth upward exit (0.445 -> 0.51)
  const assemblyProgress = smoothstep(0.365, 0.425, scrollProgress);
  const labelAndSummaryT = smoothstep(0.39, 0.44, scrollProgress);
  const beliefHandoffT = smoothstep(0.445, 0.51, scrollProgress);

  // UPCOMING PROJECTS editorial statement rises right beneath Belief (0.445 -> 0.77)
  const showcaseEnterT = smoothstep(0.445, 0.51, scrollProgress);
  const showcaseHoldProgress = smoothstep(0.51, 0.69, scrollProgress);
  const showcaseExitT = smoothstep(0.69, 0.77, scrollProgress);

  // Final release directly before Join Us enters (0.73 -> 0.78)
  const exitToJoinT = smoothstep(0.73, 0.78, scrollProgress);

  const sectionOpacity = beliefEnterT * (1 - exitToJoinT);
  const isRevealingOrVisible = transitionProgress > 0.005 && exitToJoinT < 0.99;

  const galleryYPercent = prefersReducedMotion
    ? 0
    : (1 - beliefEnterT) * 4 - galleryShiftT * 76;
  const galleryScale = prefersReducedMotion ? 1 : 0.97 + 0.03 * beliefEnterT;
  const curtainYPercent = prefersReducedMotion ? 0 : (1 - galleryShiftT) * 100;

  const galleryActive =
    transitionProgress > 0.005 && exitToJoinT < 0.96 && galleryShiftT < 0.99;
  const beliefActive = galleryShiftT > 0.02 && exitToJoinT < 0.95;

  const introFadeOut = 1 - smoothstep(0.47, 0.51, scrollProgress);
  const introOpacity = introFadeOut * galleryShiftT;
  const introShiftVh = prefersReducedMotion ? 0 : -beliefHandoffT * 52;

  return (
    <section
      aria-label="belief"
      className="belief-gallery-experience"
      style={{
        opacity: sectionOpacity,
        pointerEvents: isRevealingOrVisible && exitToJoinT < 0.95 ? 'auto' : 'none',
        visibility: exitToJoinT >= 0.99 ? 'hidden' : 'visible',
      }}
      aria-hidden={!isRevealingOrVisible || exitToJoinT >= 0.95}
    >
      {/* Upper 3D Architectural Gallery Corridor */}
      <div
        className="belief-gallery-wrap"
        style={{
          transform: `translate3d(0, ${galleryYPercent.toFixed(2)}%, 0) scale(${galleryScale.toFixed(4)})`,
        }}
      >
        <GalleryScene
          pointerOffset={pointerOffset}
          isActive={galleryActive}
          prefersReducedMotion={prefersReducedMotion}
          scrollProgress={scrollProgress}
          onReady={onGalleryReady}
        />
      </div>

      {/* Pure Black Belief Experience (Our Belief -> UPCOMING PROJECTS) */}
      <div
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
          pointerEvents: beliefActive ? 'auto' : 'none',
        }}
      >
        {/* Stage 1 — OUR BELIEF Manifesto Opener */}
        <div
          className="belief-panel-inner belief-panel-inner--stage"
          style={{
            opacity: introOpacity,
            transform: `translate3d(0, ${introShiftVh.toFixed(2)}vh, 0)`,
            visibility: introOpacity > 0.004 ? 'visible' : 'hidden',
            pointerEvents: introOpacity > 0.2 ? 'auto' : 'none',
          }}
        >
          <p
            className="belief-kicker"
            style={{
              opacity: labelAndSummaryT,
              transform: prefersReducedMotion
                ? 'none'
                : `translate3d(0, ${((1 - labelAndSummaryT) * 12).toFixed(2)}px, 0)`,
            }}
          >
            OUR BELIEF
          </p>

          <DistortedAssemblyText
            text={HEADLINE_TEXT}
            progress={assemblyProgress}
            className="belief-assembled-headline"
            prefersReducedMotion={prefersReducedMotion}
          />

          <p
            className="belief-panel-definition"
            style={{
              opacity: labelAndSummaryT,
              transform: prefersReducedMotion
                ? 'none'
                : `translate3d(0, ${((1 - labelAndSummaryT) * 18).toFixed(2)}px, 0)`,
            }}
          >
            {DEFINITION_TEXT}
          </p>
        </div>

        {/* Stage 2 — UPCOMING PROJECTS Editorial Statement */}
        <ShowcaseTrack
          heading="UPCOMING PROJECTS"
          paragraphs={UPCOMING_PROJECTS_PARAGRAPHS}
          enterT={showcaseEnterT}
          exitT={showcaseExitT}
          holdProgress={showcaseHoldProgress}
          prefersReducedMotion={prefersReducedMotion}
        />
      </div>
    </section>
  );
}
