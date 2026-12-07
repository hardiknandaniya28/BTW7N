import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { DistortedAssemblyText } from './DistortedAssemblyText';
import { GalleryScene } from './GalleryScene';
import { type ShowcaseRow, ShowcaseTrack } from './ShowcaseTrack';

interface BeliefSequenceProps {
  scrollProgress: number;
  transitionProgress: number;
  pointerOffset: PointerOffset;
  prefersReducedMotion: boolean;
  onGalleryReady: () => void;
}

const HEADLINE_TEXT =
  'A MULTIDISCIPLINARY CREATIVE STUDIO & CREATIVE INTELLIGENCE PLATFORM.';

const DEFINITION_TEXT =
  'We discover people across disciplines, map their creative languages, and assemble unconventional combinations of talent to create human experiences and original cultural projects.';

const UPCOMING_PROJECT_ROWS: readonly ShowcaseRow[] = [
  {
    id: 'btw7n-studio',
    title: 'BTW7N STUDIO',
    paragraphs: [
      'BTW7N Studios is launching a powerful suite of software tools designed to help creatives work, collaborate, and build faster, smarter, and more freely than ever before.',
      "Whether you're a designer, filmmaker, musician, developer, or in any discipline or something in between, these tools are built to power your process.",
    ],
  },
  {
    id: 'btw7n-spaces',
    title: 'BTW7N SPACES',
    paragraphs: [
      'We create spaces for extraordinary human experiences.',
      'Places where people can discover new worlds, experience different perspectives, connect with others and learn something new. Through performances, adventures, exhibitions, gatherings and immersive experiences, we create opportunities for people to participate, explore and experience the extraordinary.',
    ],
  },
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
  // Phase 2 (0.36 -> 0.45): gallery lifts to top strip while black Belief curtain rises.
  const galleryShiftT = smoothstep(0.36, 0.45, scrollProgress);

  // OUR BELIEF headline + definition moment (0.37 -> 0.49)
  const assemblyProgress = smoothstep(0.37, 0.44, scrollProgress);
  const labelAndSummaryT = smoothstep(0.40, 0.45, scrollProgress);
  const beliefIntroExitT = smoothstep(0.46, 0.50, scrollProgress);

  // Unified Pinned Two-Row Showcase: UPCOMING PROJECTS (0.47 -> 0.89)
  const showcaseEnterT = smoothstep(0.47, 0.51, scrollProgress);
  const showcaseRowsProgress = smoothstep(0.51, 0.85, scrollProgress);
  const showcaseExitT = smoothstep(0.85, 0.89, scrollProgress);

  // Clean fade out of Belief before Join Us enters at 0.90+
  const exitToJoinT = smoothstep(0.86, 0.90, scrollProgress);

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

  const introOpacity = (1 - beliefIntroExitT) * galleryShiftT;
  const introShiftY = prefersReducedMotion ? 0 : -beliefIntroExitT * 26;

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
            transform: `translate3d(0, ${introShiftY.toFixed(2)}px, 0)`,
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

        {/* Stage 2 — Unified UPCOMING PROJECTS Two-Row Editorial Showcase */}
        <ShowcaseTrack
          heading="UPCOMING PROJECTS"
          rows={UPCOMING_PROJECT_ROWS}
          enterT={showcaseEnterT}
          exitT={showcaseExitT}
          rowsProgress={showcaseRowsProgress}
          prefersReducedMotion={prefersReducedMotion}
        />
      </div>
    </section>
  );
}
