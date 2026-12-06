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
  // Overlapping coordinated entrance (0.01 -> 0.26) as Homepage exits (0.015 -> 0.34)
  const beliefEnterT = smoothstep(0.01, 0.26, scrollProgress);
  // Gallery upper shift (0.30 -> 0.56): begins smoothly as gallery settles, lifting into top strip
  const galleryShiftT = smoothstep(0.30, 0.56, scrollProgress);
  // Final dissolve into Part Two (Join Us)
  const exitToJoinT = smoothstep(0.74, 0.83, scrollProgress);

  const sectionOpacity = beliefEnterT * (1 - exitToJoinT);
  const isVisible = sectionOpacity > 0.002;

  // Gallery subtly arrives forward & upward (0.01 -> 0.26), then lifts cleanly (-76%)
  const galleryYPercent = prefersReducedMotion
    ? 0
    : (1 - beliefEnterT) * 5 - galleryShiftT * 76;
  const galleryScale = prefersReducedMotion ? 1 : 0.965 + 0.035 * beliefEnterT;

  // Black Belief section rises cleanly from bottom (0.30 -> 0.56)
  const curtainYPercent = prefersReducedMotion ? 0 : (1 - galleryShiftT) * 100;

  // Distorted character assembly begins during gallery-to-panel transition (0.34 -> 0.60)
  // and cleanly reverses when scrolling backwards
  const assemblyProgress = smoothstep(0.34, 0.60, scrollProgress);
  // Label & supporting definition appear after main headline starts settling (0.48 -> 0.66)
  const labelAndSummaryT = smoothstep(0.48, 0.66, scrollProgress);

  const galleryActive = isVisible && exitToJoinT < 0.97 && galleryShiftT < 0.995;
  const beliefActive = galleryShiftT > 0.02 && exitToJoinT < 0.95;

  return (
    <section
      aria-label="belief"
      className="belief-gallery-experience"
      style={{
        opacity: sectionOpacity,
        pointerEvents: isVisible && exitToJoinT < 0.95 ? 'auto' : 'none',
        visibility: isVisible ? 'visible' : 'hidden',
      }}
      aria-hidden={!isVisible || exitToJoinT >= 0.95}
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
