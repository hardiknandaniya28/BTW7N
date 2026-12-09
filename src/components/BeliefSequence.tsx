import { useEffect, useRef, useState } from 'react';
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

interface BeliefPillar {
  readonly id: string;
  readonly title: string;
  readonly body: string;
}

const HEADLINE_TEXT =
  'A MULTIDISCIPLINARY CREATIVE STUDIO & CREATIVE INTELLIGENCE PLATFORM MAKING COOL SHIT THAT PERFORMS';

const BELIEF_PILLARS: readonly BeliefPillar[] = [
  {
    id: 'project-based-teams',
    title: 'Project-Based Teams',
    body: 'A new way for artists to build their teams. Instead of committing to traditional labels or long-term management contracts, artists assemble the right mix of creative talent, collaborators, and professionals for each project — bringing together the people they need, when they need them.',
  },
  {
    id: 'geographic-audience',
    title: 'Geographic Audience → Global Reach',
    body: 'A thousand dedicated fans in your own city can be more valuable than a hundred thousand scattered across the world. We believe in building meaningful local communities first — creating real connections, stronger cultural relevance, and a foundation for global growth.',
  },
  {
    id: 'artist-development',
    title: 'Artist Development',
    body: "Why wait until an artist is fully developed to build an audience? We believe artists should develop their craft and their community simultaneously. This allows audiences to discover, follow, and become emotionally invested in the artist's journey as it unfolds.",
  },
  {
    id: 'irl-experiences',
    title: 'IRL Experiences',
    body: "Beyond screens, streams, and digital interactions, we create real-world experiences that bring people together. From unexpected collaborations to immersive gatherings, we turn ideas into moments people feel, share, and remember long after they're over.",
  },
];

export function BeliefSequence({
  scrollProgress,
  transitionProgress,
  pointerOffset,
  isMobile,
  isFormOpen,
  prefersReducedMotion,
  onGalleryReady,
}: BeliefSequenceProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [innerOverflowPx, setInnerOverflowPx] = useState(0);

  // Measure only if small mobile/short viewport overflows panel height
  useEffect(() => {
    const panelEl = panelRef.current;
    const innerEl = innerRef.current;
    if (!panelEl || !innerEl) return;

    const measure = () => {
      const style = window.getComputedStyle(panelEl);
      const padV = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const availableH = Math.max(0, panelEl.clientHeight - padV);
      setInnerOverflowPx(Math.max(0, innerEl.offsetHeight - availableH));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(panelEl);
    ro.observe(innerEl);
    window.addEventListener('resize', measure);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Progressive reveal synchronized with automatic intro exit (0 -> 1)
  const beliefEnterT = prefersReducedMotion
    ? transitionProgress >= 1
      ? 1
      : 0
    : smoothstep(0.04, 0.92, transitionProgress);

  // Phase 1 (0.00 -> 0.36): 3D gallery overhead-to-corridor camera descent.
  // Phase 2 (0.36 -> 0.45): gallery lifts while shared black canvas rises.
  const galleryShiftT = smoothstep(0.36, 0.45, scrollProgress);

  // Part A — Main headline assembly (0.37 -> 0.44), followed by 4 columns (0.40 -> 0.48)
  const assemblyProgress = smoothstep(0.37, 0.44, scrollProgress);

  // Clean internal scroll assist only on viewports shorter than stacked mobile content
  const withinBeliefScrollT = smoothstep(0.47, 0.57, scrollProgress);
  const overflowShiftPx = prefersReducedMotion ? 0 : -innerOverflowPx * withinBeliefScrollT;

  // Seamless handoff out of Part A before Invitation takes center stage (avoiding collision with 4 columns)
  const recedStart = isMobile ? 0.57 : 0.58;
  const recedEnd = isMobile ? 0.65 : 0.68;
  const partARecedeT = smoothstep(recedStart, recedEnd, scrollProgress);

  const partAOpacity = isFormOpen ? 0 : galleryShiftT * (1 - partARecedeT);
  const partAYShiftPx = overflowShiftPx - (prefersReducedMotion ? 0 : partARecedeT * 28);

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
        ref={panelRef}
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
          pointerEvents: 'none',
        }}
      >
        <div
          ref={innerRef}
          className="belief-panel-inner belief-panel-inner--stage"
          style={{
            opacity: partAOpacity,
            transform: `translate3d(0, ${partAYShiftPx.toFixed(2)}px, 0)`,
            visibility: partAOpacity > 0.004 ? 'visible' : 'hidden',
          }}
        >
          <DistortedAssemblyText
            text={HEADLINE_TEXT}
            progress={assemblyProgress}
            className="belief-assembled-headline"
            prefersReducedMotion={prefersReducedMotion}
          />

          <div className="belief-pillars-grid" role="list">
            {BELIEF_PILLARS.map((pillar, idx) => {
              const colEnterT = prefersReducedMotion
                ? galleryShiftT
                : smoothstep(0.395 + idx * 0.015, 0.455 + idx * 0.015, scrollProgress);
              const colShiftY = prefersReducedMotion ? 0 : (1 - colEnterT) * 14;

              return (
                <article
                  key={pillar.id}
                  role="listitem"
                  className="belief-pillar"
                  style={{
                    opacity: colEnterT,
                    transform: `translate3d(0, ${colShiftY.toFixed(2)}px, 0)`,
                  }}
                >
                  <h2 className="belief-pillar__title">{pillar.title}</h2>
                  <p className="belief-pillar__body">{pillar.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
