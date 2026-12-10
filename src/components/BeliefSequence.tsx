import { useEffect, useRef, useState } from 'react';
import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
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
  readonly tags: readonly string[];
}

const HEADLINE_TEXT =
  'A multidisciplinary creative studio & creative intelligence platform making cool shit that elevates the game & leaves a mark.';

const BELIEF_PILLARS: readonly BeliefPillar[] = [
  {
    id: 'project-based-teams',
    title: ' Introducing Fractional Artist Teams',
    body: 'Artists build flexible, project-based teams by bringing together the right talent when they need it — without traditional label commitments or long-term management contracts.',
    tags: [
      'Creative Direction',
      'Production',
      'Collaboration',
      'Project Strategy',
    ],
  },
  {
    id: 'geographic-audience',
    title: 'Elevating Local Cultures',
    body: 'A thousand dedicated local audience can be more valuable than a hundred thousand scattered worldwide. Build a strong community first. Let global reach follow.',
    tags: ['Community Building', 'Local Culture', 'Audience Growth'],
  },
  {
    id: 'artist-development',
    title: 'Evolving Artists',
    body: "Develop craft and audience together. Let audience discover an artist's journey, grow alongside them, and become invested in their evolution.",
    tags: ['Creative Development', 'Artist Strategy', 'Audience Building'],
  },
  {
    id: 'irl-experiences',
    title: 'Creating IRL Experiences',
    body: 'Create real-world experiences that bring people together, spark connection, and leave lasting memories long after the moment has passed.',
    tags: ['Live Experiences', 'Event Design', 'Installations', 'Community'],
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
  const tapTimerRef = useRef<number | undefined>(undefined);
  const [innerOverflowPx, setInnerOverflowPx] = useState(0);
  const [activeTapId, setActiveTapId] = useState<string | null>(null);

  // Measure vertical overflow only on extra-short viewports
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
  // Phase 2 (0.36 -> 0.45): gallery lifts while pure black Belief canvas rises smoothly.
  const galleryShiftT = smoothstep(0.36, 0.45, scrollProgress);

  // Reference vertical scroll progression (stable crisp text, no scrambling or staggered pop-in)
  const withinScrollT = smoothstep(0.47, 0.58, scrollProgress);
  const overflowShiftPx = prefersReducedMotion ? 0 : -innerOverflowPx * withinScrollT;

  // Clean vertical transition into Invitation (0.58 -> 0.68)
  const recedStart = isMobile ? 0.57 : 0.58;
  const recedEnd = isMobile ? 0.65 : 0.68;
  const partARecedeT = smoothstep(recedStart, recedEnd, scrollProgress);

  const partAOpacity = isFormOpen ? 0 : galleryShiftT * (1 - partARecedeT);
  const partAYShiftPx =
    overflowShiftPx - (prefersReducedMotion ? 0 : partARecedeT * 36);

  const isRevealingOrVisible = transitionProgress > 0.005;
  const titlesInteractive = partAOpacity > 0.25 && !isFormOpen;

  // Clear mobile tap underline when tapping elsewhere, scrolling away, or timing out cleanly
  useEffect(() => {
    if (!titlesInteractive && activeTapId !== null) {
      setActiveTapId(null);
    }
  }, [titlesInteractive, activeTapId]);

  useEffect(() => {
    if (!activeTapId) return;
    const onDocPointerDown = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null;
      const tappedHeading = target?.closest('[data-belief-heading-id]');
      if (tappedHeading?.getAttribute('data-belief-heading-id') !== activeTapId) {
        setActiveTapId(null);
      }
    };
    document.addEventListener('pointerdown', onDocPointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
    };
  }, [activeTapId]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== undefined) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  const handleHeadingPointerDown = (
    id: string,
    pointerType: string,
  ) => {
    if (pointerType === 'mouse' || !titlesInteractive) return;
    if (tapTimerRef.current !== undefined) {
      window.clearTimeout(tapTimerRef.current);
    }
    setActiveTapId(id);
    tapTimerRef.current = window.setTimeout(() => {
      setActiveTapId((curr) => (curr === id ? null : curr));
      tapTimerRef.current = undefined;
    }, 1000);
  };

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

      {/* Unified Pure Black Canvas hosting Belief (Top) -> Invitation (Bottom) */}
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
          <h1 className="belief-assembled-headline">{HEADLINE_TEXT}</h1>

          <div className="belief-pillars-grid" role="list">
            {BELIEF_PILLARS.map((pillar) => {
              const isTapActive = activeTapId === pillar.id;
              return (
                <article key={pillar.id} role="listitem" className="belief-pillar">
                  <div className="belief-pillar__copy">
                    <h2 className="belief-pillar__title">
                      <span
                        data-belief-heading-id={pillar.id}
                        className={`belief-pillar__title-text${isTapActive ? ' belief-pillar__title-text--active' : ''
                          }`}
                        style={{
                          pointerEvents: titlesInteractive ? 'auto' : 'none',
                        }}
                        onPointerDown={(e) =>
                          handleHeadingPointerDown(pillar.id, e.pointerType)
                        }
                      >
                        {pillar.title}
                      </span>
                    </h2>
                    <p className="belief-pillar__body">{pillar.body}</p>
                  </div>
                  <div className="belief-pillar__tags">
                    {pillar.tags.map((tag) => (
                      <span key={tag} className="belief-pillar__tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
