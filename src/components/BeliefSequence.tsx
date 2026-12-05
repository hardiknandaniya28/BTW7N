import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { DistortedAssemblyText } from './DistortedAssemblyText';
import { GalleryScene } from './GalleryScene';

interface BeliefSequenceProps {
  scrollProgress: number;
  pointerOffset: PointerOffset;
  prefersReducedMotion: boolean;
}

const HEADLINE_TEXT =
  'A MULTIDISCIPLINARY CREATIVE STUDIO AND CREATIVE INTELLIGENCE PLATFORM.';

const DEFINITION_TEXT =
  'We discover people across disciplines, map their creative languages, and assemble unconventional combinations of talent to create human experiences and original cultural projects.';

export function BeliefSequence({
  scrollProgress,
  pointerOffset,
  prefersReducedMotion,
}: BeliefSequenceProps) {
  // Gallery upper shift (0.04 -> 0.44): leaves upper gallery strip at top while black Belief rises
  const galleryShiftT = smoothstep(0.04, 0.44, scrollProgress);
  // Final dissolve into Part Two (Join Us)
  const exitToJoinT = smoothstep(0.60, 0.70, scrollProgress);

  // Black Belief section rises cleanly from bottom (0.04 -> 0.42), matching 00:13 -> 00:17
  const curtainYPercent = prefersReducedMotion ? 0 : (1 - galleryShiftT) * 100;
  const galleryYPercent = prefersReducedMotion ? 0 : -galleryShiftT * 76;

  // Distorted character assembly scrubs continuously with scroll (0.14 -> 0.48)
  // and cleanly reverses when scrolling backwards
  const assemblyProgress = smoothstep(0.14, 0.48, scrollProgress);
  const labelAndSummaryT = smoothstep(0.32, 0.52, scrollProgress);

  const galleryActive = exitToJoinT < 0.96 && galleryShiftT < 0.99;
  const beliefActive = galleryShiftT > 0.02 && exitToJoinT < 0.95;

  return (
    <section
      aria-label="belief"
      className="belief-gallery-experience"
      style={{
        opacity: 1 - exitToJoinT,
        pointerEvents: exitToJoinT >= 0.95 ? 'none' : 'auto',
        visibility: exitToJoinT >= 0.99 ? 'hidden' : 'visible',
      }}
      aria-hidden={exitToJoinT >= 0.95}
    >
      {/* Upper 3D Architectural Gallery Corridor */}
      <div
        className="belief-gallery-wrap"
        style={{
          transform: `translate3d(0, ${galleryYPercent.toFixed(2)}%, 0)`,
        }}
      >
        <GalleryScene
          pointerOffset={pointerOffset}
          isActive={galleryActive}
          prefersReducedMotion={prefersReducedMotion}
          scrollProgress={scrollProgress}
        />
      </div>

      {/* Emerging Black Belief Section */}
      <div
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
          pointerEvents: beliefActive ? 'auto' : 'none',
        }}
      >
        <div className="belief-panel-inner">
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
      </div>
    </section>
  );
}
