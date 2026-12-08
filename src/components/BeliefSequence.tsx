import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { DistortedAssemblyText } from './DistortedAssemblyText';
import { GalleryScene } from './GalleryScene';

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
  'We discover people across disciplines, map their creative languages, and assemble unconventional combinations of talent to create  original cultural projects and human experiences.';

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
  // Phase 2 (0.36 -> 0.45): gallery lifts while black Belief curtain rises.
  const galleryShiftT = smoothstep(0.36, 0.45, scrollProgress);

  // OUR BELIEF headline + definition moment (0.37 -> 0.46)
  const assemblyProgress = smoothstep(0.37, 0.44, scrollProgress);
  const labelAndSummaryT = smoothstep(0.40, 0.46, scrollProgress);

  // Clean fade & gentle upward exit directly before Join Us enters (0.68 -> 0.76)
  const exitToJoinT = smoothstep(0.68, 0.76, scrollProgress);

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

  const introShiftVh = prefersReducedMotion ? 0 : -exitToJoinT * 28;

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

      {/* Pure Black Belief Experience -> Direct Handoff to Join Us */}
      <div
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
          pointerEvents: beliefActive ? 'auto' : 'none',
        }}
      >
        <div
          className="belief-panel-inner belief-panel-inner--stage"
          style={{
            opacity: galleryShiftT,
            transform: `translate3d(0, ${introShiftVh.toFixed(2)}vh, 0)`,
            visibility: galleryShiftT > 0.004 ? 'visible' : 'hidden',
            pointerEvents: galleryShiftT > 0.2 ? 'auto' : 'none',
          }}
        >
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
      </div>
    </section>
  );
}
