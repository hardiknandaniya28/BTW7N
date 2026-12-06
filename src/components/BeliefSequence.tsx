import { useEffect, useRef, useState } from 'react';
import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { DistortedAssemblyText } from './DistortedAssemblyText';
import { GalleryScene } from './GalleryScene';
import type { WallDestination } from './WallPortalPage';

interface BeliefSequenceProps {
  scrollProgress: number;
  transitionProgress: number;
  pointerOffset: PointerOffset;
  prefersReducedMotion: boolean;
  activePortalWall: WallDestination | null;
  portalProgress: number;
  portalState: 'idle' | 'entering' | 'open' | 'exiting';
  onSelectWall: (wall: WallDestination) => void;
  onGalleryReady: () => void;
}

const HEADLINE_TEXT =
  'A MULTIDISCIPLINARY CREATIVE STUDIO & CREATIVE INTELLIGENCE PLATFORM.';

const DEFINITION_TEXT =
  'We discover people across disciplines, map their creative languages, and assemble unconventional combinations of talent to create human experiences and original cultural projects.';

const STUDIO_PILLARS = [
  'Tools and equipment',
  'Creative resources',
  'Production and working spaces',
  'Creative collaborations',
  'Experimentation and making',
  'Original projects',
] as const;

const SPACES_PILLARS = [
  'Performances',
  'Adventures',
  'Exhibitions',
  'Cultural gatherings',
  'Immersive experiences',
  'Learning opportunities',
  'Human connections',
] as const;

export function BeliefSequence({
  scrollProgress,
  transitionProgress,
  pointerOffset,
  prefersReducedMotion,
  activePortalWall,
  portalProgress,
  portalState,
  onSelectWall,
  onGalleryReady,
}: BeliefSequenceProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const [maxFlowShift, setMaxFlowShift] = useState(0);

  // Measure actual Belief content height dynamically across desktop, tablet, and mobile
  useEffect(() => {
    const panelEl = panelRef.current;
    const flowEl = flowRef.current;
    if (!panelEl || !flowEl) return;

    const measure = () => {
      const availableHeight = panelEl.clientHeight;
      const paddingTop = parseFloat(window.getComputedStyle(panelEl).paddingTop) || 0;
      const contentViewport = Math.max(240, availableHeight - paddingTop);
      const overflow = Math.max(0, flowEl.scrollHeight - contentViewport + 56);
      setMaxFlowShift(overflow);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(panelEl);
    ro.observe(flowEl);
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

  // Phase 1 (0.00 -> 0.36): camera descends from overhead into symmetrical corridor.
  // Phase 2 (0.36 -> 0.50): gallery lifts to upper strip while black Belief panel rises.
  const galleryShiftT = smoothstep(0.36, 0.50, scrollProgress);
  // Continuous vertical editorial travel through OUR BELIEF -> BTW7N STUDIO -> BTW7N SPACES
  const flowScrollT = smoothstep(0.50, 0.84, scrollProgress);
  // Final dissolve into Part Two (Join Us)
  const exitToJoinT = smoothstep(0.85, 0.91, scrollProgress);

  const sectionOpacity = beliefEnterT * (1 - exitToJoinT);
  const isRevealingOrVisible = transitionProgress > 0.005 && exitToJoinT < 0.99;

  // Allow clicking Left/Right walls once intro settles and while gallery walls remain visible
  const wallInteractionEnabled =
    transitionProgress >= 0.98 &&
    galleryShiftT < 0.55 &&
    exitToJoinT < 0.1 &&
    portalState === 'idle';

  // Freeze gallery lift cleanly during portal entry so camera glides inside corridor
  const effectiveGalleryShift = portalProgress > 0.01 ? 0 : galleryShiftT;

  // Gallery subtly arrives forward & upward during auto transition, then lifts cleanly (-76%)
  const galleryYPercent = prefersReducedMotion
    ? 0
    : (1 - beliefEnterT) * 4 - effectiveGalleryShift * 76;
  const galleryScale = prefersReducedMotion ? 1 : 0.97 + 0.03 * beliefEnterT;

  // Black Belief section rises cleanly from bottom (0.36 -> 0.50)
  const curtainYPercent = prefersReducedMotion ? 0 : (1 - galleryShiftT) * 100;

  // Distorted character assembly scrubs continuously with scroll (0.38 -> 0.51)
  const assemblyProgress = smoothstep(0.38, 0.51, scrollProgress);
  const labelAndSummaryT = smoothstep(0.45, 0.54, scrollProgress);

  // Coordinated scroll-linked entrances for BTW7N STUDIO (0.48 -> 0.66)
  const studioHeadT = prefersReducedMotion
    ? galleryShiftT > 0.2
      ? 1
      : 0
    : smoothstep(0.48, 0.57, scrollProgress);
  const studioSubT = prefersReducedMotion
    ? studioHeadT
    : smoothstep(0.52, 0.61, scrollProgress);
  const studioBodyT = prefersReducedMotion
    ? studioHeadT
    : smoothstep(0.56, 0.66, scrollProgress);

  // Coordinated scroll-linked entrances for BTW7N SPACES (0.64 -> 0.81)
  const spacesHeadT = prefersReducedMotion
    ? galleryShiftT > 0.2
      ? 1
      : 0
    : smoothstep(0.64, 0.73, scrollProgress);
  const spacesSubT = prefersReducedMotion
    ? spacesHeadT
    : smoothstep(0.68, 0.77, scrollProgress);
  const spacesBodyT = prefersReducedMotion
    ? spacesHeadT
    : smoothstep(0.71, 0.81, scrollProgress);

  const flowTranslateY = prefersReducedMotion ? 0 : -flowScrollT * maxFlowShift;

  const galleryActive =
    (transitionProgress > 0.005 && exitToJoinT < 0.96 && galleryShiftT < 0.99) ||
    portalState !== 'idle';
  const beliefActive = galleryShiftT > 0.02 && exitToJoinT < 0.95 && portalState === 'idle';

  return (
    <section
      aria-label="belief"
      className="belief-gallery-experience"
      style={{
        opacity: sectionOpacity,
        pointerEvents: isRevealingOrVisible && exitToJoinT < 0.95 ? 'auto' : 'none',
        // Keep visible while transitionProgress === 0 so WebGL preloads cleanly behind solid #000 hero
        visibility: exitToJoinT >= 0.99 ? 'hidden' : 'visible',
      }}
      aria-hidden={!isRevealingOrVisible || exitToJoinT >= 0.95}
    >
      {/* Upper 3D Architectural Gallery Corridor (Left Wall = CREATE, Right Wall = EXPERIENCES) */}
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
          interactionEnabled={wallInteractionEnabled}
          activePortalWall={activePortalWall}
          portalProgress={portalProgress}
          onSelectWall={onSelectWall}
          onReady={onGalleryReady}
        />
      </div>

      {/* Emerging Black Belief Editorial Experience */}
      <div
        ref={panelRef}
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
          pointerEvents: beliefActive ? 'auto' : 'none',
        }}
      >
        <div
          ref={flowRef}
          className="belief-editorial-flow"
          style={{
            transform: `translate3d(0, ${flowTranslateY.toFixed(2)}px, 0)`,
          }}
        >
          {/* Opening Belief Identity */}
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

          {/* SECTION 01 — BTW7N STUDIO */}
          <section
            aria-labelledby="belief-studio-heading"
            className="belief-division belief-division--studio"
          >
            <div className="belief-division__grid">
              <div className="belief-division__copy">
                <p
                  className="belief-division__index"
                  style={{
                    opacity: studioHeadT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - studioHeadT) * 14).toFixed(2)}px, 0)`,
                  }}
                >
                  01 / CREATIVE ECOSYSTEM
                </p>

                <div className="belief-division__mask">
                  <h2
                    id="belief-studio-heading"
                    className="belief-division__heading belief-division__heading--studio"
                    style={{
                      opacity: studioHeadT,
                      transform: prefersReducedMotion
                        ? 'none'
                        : `translate3d(0, ${((1 - studioHeadT) * 105).toFixed(2)}%, 0)`,
                    }}
                  >
                    BTW7N STUDIO
                  </h2>
                </div>

                <p
                  className="belief-division__statement"
                  style={{
                    opacity: studioSubT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - studioSubT) * 20).toFixed(2)}px, 0)`,
                  }}
                >
                  A multidisciplinary creative studio providing creatives with the tools,
                  resources and spaces to bring their ideas to life.
                </p>

                <p
                  className="belief-division__body"
                  style={{
                    opacity: studioBodyT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - studioBodyT) * 22).toFixed(2)}px, 0)`,
                  }}
                >
                  We discover people across disciplines, map their creative languages and
                  bring together unconventional combinations of talent. We help them work,
                  collaborate and build faster, smarter and more freely, turning ideas into
                  original projects and meaningful human experiences.
                </p>

                <ul
                  className="belief-division__disciplines"
                  style={{
                    opacity: studioBodyT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - studioBodyT) * 16).toFixed(2)}px, 0)`,
                  }}
                >
                  {STUDIO_PILLARS.map((item) => (
                    <li key={item} className="belief-division__discipline">
                      {item}
                    </li>
                  ))}
                </ul>

                <p
                  className="belief-division__mantra belief-division__mantra--studio"
                  style={{
                    opacity: studioBodyT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - studioBodyT) * 14).toFixed(2)}px, 0)`,
                  }}
                >
                  A PLACE TO MAKE THINGS HAPPEN.
                </p>
              </div>

              <div
                className="belief-division__visuals"
                style={{
                  opacity: studioSubT,
                  transform: prefersReducedMotion
                    ? 'none'
                    : `translate3d(0, ${((1 - studioSubT) * 32).toFixed(2)}px, 0)`,
                }}
              >
                <figure className="belief-division__figure belief-division__figure--primary">
                  <img
                    src="/images/create-workshop-collab.jpg"
                    alt="Artists and makers collaborating across a raw concrete studio table"
                    className="belief-division__img"
                    style={{
                      transform: prefersReducedMotion
                        ? 'none'
                        : `scale(${(1.06 - studioSubT * 0.06).toFixed(4)})`,
                    }}
                  />
                </figure>
                <figure className="belief-division__figure belief-division__figure--secondary">
                  <img
                    src="/images/create-tools-camera.jpg"
                    alt="Production camera, optics, meter, and audio microphone on studio slate"
                    className="belief-division__img"
                    style={{
                      transform: prefersReducedMotion
                        ? 'none'
                        : `scale(${(1.06 - studioBodyT * 0.06).toFixed(4)})`,
                    }}
                  />
                </figure>
              </div>
            </div>
          </section>

          {/* SECTION 02 — BTW7N SPACES */}
          <section
            aria-labelledby="belief-spaces-heading"
            className="belief-division belief-division--spaces"
          >
            <div className="belief-division__grid belief-division__grid--spaces">
              <div
                className="belief-division__visuals belief-division__visuals--spaces"
                style={{
                  opacity: spacesSubT,
                  transform: prefersReducedMotion
                    ? 'none'
                    : `translate3d(0, ${((1 - spacesSubT) * 32).toFixed(2)}px, 0)`,
                }}
              >
                <figure className="belief-division__figure belief-division__figure--primary">
                  <img
                    src="/images/exp-immersive-light.jpg"
                    alt="Visitors standing inside monumental shafts of light within a brutalist space"
                    className="belief-division__img"
                    style={{
                      transform: prefersReducedMotion
                        ? 'none'
                        : `scale(${(1.06 - spacesSubT * 0.06).toFixed(4)})`,
                    }}
                  />
                </figure>
                <figure className="belief-division__figure belief-division__figure--secondary">
                  <img
                    src="/images/exp-live-gathering.jpg"
                    alt="Intimate live audiovisual performance and cinema projection gathering"
                    className="belief-division__img"
                    style={{
                      transform: prefersReducedMotion
                        ? 'none'
                        : `scale(${(1.06 - spacesBodyT * 0.06).toFixed(4)})`,
                    }}
                  />
                </figure>
              </div>

              <div className="belief-division__copy">
                <p
                  className="belief-division__index"
                  style={{
                    opacity: spacesHeadT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - spacesHeadT) * 14).toFixed(2)}px, 0)`,
                  }}
                >
                  02 / CULTURAL EXPERIENCES
                </p>

                <div className="belief-division__mask">
                  <h2
                    id="belief-spaces-heading"
                    className="belief-division__heading belief-division__heading--spaces"
                    style={{
                      opacity: spacesHeadT,
                      transform: prefersReducedMotion
                        ? 'none'
                        : `translate3d(0, ${((1 - spacesHeadT) * 105).toFixed(2)}%, 0)`,
                    }}
                  >
                    BTW7N SPACES
                  </h2>
                </div>

                <p
                  className="belief-division__statement"
                  style={{
                    opacity: spacesSubT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - spacesSubT) * 20).toFixed(2)}px, 0)`,
                  }}
                >
                  We create spaces for extraordinary human experiences.
                </p>

                <p
                  className="belief-division__body"
                  style={{
                    opacity: spacesBodyT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - spacesBodyT) * 22).toFixed(2)}px, 0)`,
                  }}
                >
                  Places where people can discover new worlds, experience different
                  perspectives, connect with others and learn something new. Through
                  performances, adventures, exhibitions, gatherings and immersive
                  experiences, we create opportunities for people to participate, explore
                  and experience the extraordinary.
                </p>

                <ul
                  className="belief-division__disciplines"
                  style={{
                    opacity: spacesBodyT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - spacesBodyT) * 16).toFixed(2)}px, 0)`,
                  }}
                >
                  {SPACES_PILLARS.map((item) => (
                    <li key={item} className="belief-division__discipline">
                      {item}
                    </li>
                  ))}
                </ul>

                <p
                  className="belief-division__mantra belief-division__mantra--spaces"
                  style={{
                    opacity: spacesBodyT,
                    transform: prefersReducedMotion
                      ? 'none'
                      : `translate3d(0, ${((1 - spacesBodyT) * 14).toFixed(2)}px, 0)`,
                  }}
                >
                  A PLACE TO EXPERIENCE THINGS.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
