import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { DistortedAssemblyText } from './DistortedAssemblyText';
import { GalleryScene } from './GalleryScene';

interface BeliefSequenceProps {
  scrollProgress: number;
  transitionProgress: number;
  pointerOffset: PointerOffset;
  isMobile: boolean;
  isFormOpen: boolean;
  prefersReducedMotion: boolean;
  onGalleryReady: () => void;
}

const HEADLINE_TEXT =
  'A MULTIDISCIPLINARY CREATIVE STUDIO & CREATIVE INTELLIGENCE PLATFORM making cool shit that performs';

const DEFINITION_TEXT =
  'We discover people across disciplines, map their creative languages, and bring together unconventional combinations of talent, tools, and spaces to create original projects and extraordinary human experiences.';

export function BeliefSequence({
  scrollProgress,
  transitionProgress,
  pointerOffset,
  isMobile,
  isFormOpen,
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
  // Phase 2 (0.36 -> 0.45): gallery lifts while the shared black Belief/Invitation canvas rises.
  const galleryShiftT = smoothstep(0.36, 0.45, scrollProgress);

  // Part A — The Belief headline + supporting definition (0.37 -> 0.46)
  const assemblyProgress = smoothstep(0.37, 0.44, scrollProgress);
  const labelAndSummaryT = smoothstep(0.40, 0.46, scrollProgress);

  // Continuous continuation transition from Part A (Belief) -> Part B (Invitation).
  // Desktop holds brief layered overlap across negative space; mobile keeps cleaner non-overlapping crossfade.
  const recedStart = isMobile ? 0.54 : 0.56;
  const recedEnd = isMobile ? 0.64 : 0.74;
  const partARecedeT = smoothstep(recedStart, recedEnd, scrollProgress);
  const partAMotionT = smoothstep(recedStart, isMobile ? 0.66 : 0.78, scrollProgress);

  // Delicate architectural rule bridging Belief -> Invitation on desktop during handoff
  const bridgeExpandT = smoothstep(0.55, 0.66, scrollProgress);
  const bridgeFadeT = 1 - smoothstep(0.68, 0.76, scrollProgress);
  const bridgeOpacity = isMobile || isFormOpen ? 0 : bridgeExpandT * bridgeFadeT;

  const partAOpacity = isFormOpen ? 0 : galleryShiftT * (1 - partARecedeT);
  const partAShiftVh = prefersReducedMotion
    ? 0
    : isMobile
      ? -partAMotionT * 5
      : -partAMotionT * 2.5;
  const partAScale = prefersReducedMotion || isMobile ? 1 : 1 - partAMotionT * 0.035;

  const isRevealingOrVisible = transitionProgress > 0.005;

  const galleryYPercent = prefersReducedMotion
    ? 0
    : (1 - beliefEnterT) * 4 - galleryShiftT * 76;
  const galleryScale = prefersReducedMotion ? 1 : 0.97 + 0.03 * beliefEnterT;
  const curtainYPercent = prefersReducedMotion ? 0 : (1 - galleryShiftT) * 100;

  const galleryActive = transitionProgress > 0.005 && galleryShiftT < 0.99;

  return (
    <section
      aria-label="belief"
      className="belief-gallery-experience"
      style={{
        opacity: beliefEnterT,
        pointerEvents: 'none',
        visibility: isRevealingOrVisible ? 'visible' : 'hidden',
      }}
      aria-hidden={!isRevealingOrVisible}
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

      {/* Unified Pure Black Canvas hosting Part A (Belief) & Part B (Invitation / Join Us) */}
      <div
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
          pointerEvents: 'none',
        }}
      >
        <div
          className="belief-panel-inner belief-panel-inner--stage"
          style={{
            opacity: partAOpacity,
            transform: `translate3d(0, ${partAShiftVh.toFixed(2)}vh, 0) scale(${partAScale.toFixed(4)})`,
            visibility: partAOpacity > 0.004 ? 'visible' : 'hidden',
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

          {/* Subtle horizontal compositional hairline bridging Part A into Part B */}
          <div
            className="belief-continuation-rule"
            aria-hidden="true"
            style={{
              opacity: bridgeOpacity,
              transform: `scaleX(${bridgeExpandT.toFixed(4)})`,
            }}
          />
        </div>
      </div>
    </section>
  );
}
