import { useEffect, useRef, useState } from 'react';
import { smoothstep } from '../utils/math';
import { GalleryScene } from './GalleryScene';
import { JoiningCta } from './JoiningSection';

interface BeliefSequenceProps {
  scrollProgress: number;
  transitionProgress: number;
  isFormOpen: boolean;
  prefersReducedMotion: boolean;
  onGalleryReady: () => void;
  onOpenForm: () => void;
}

const HEADLINE_TEXT =
  'A multidisciplinary creative studio & collective of multidimensional beings with infinite possibilities and creative potential, making cool shit that elevates the game & leaves a mark.';

export function BeliefSequence({
  scrollProgress,
  transitionProgress,
  isFormOpen,
  prefersReducedMotion,
  onGalleryReady,
  onOpenForm,
}: BeliefSequenceProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const [flowOverflowPx, setFlowOverflowPx] = useState(0);

  // Measure vertical extent only if short viewports exceed 100dvh
  useEffect(() => {
    const panelEl = panelRef.current;
    const flowEl = flowRef.current;
    if (!panelEl || !flowEl) return;

    const measure = () => {
      const availableH = panelEl.clientHeight;
      setFlowOverflowPx(Math.max(0, flowEl.offsetHeight - availableH));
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

  // Stage 1 (0.00 -> 0.30): 3D gallery overhead-to-corridor descent.
  // Stage 2-4 (0.30 -> 0.68): camera enters centered BTW7N display, expands into pure black, reveals Belief.
  const rawPortalT = Math.min(1, Math.max(0, (scrollProgress - 0.3) / 0.38));

  const panelOpacity = prefersReducedMotion
    ? smoothstep(0.3, 0.68, scrollProgress)
    : smoothstep(0.56, 0.74, rawPortalT);
  const bgTypoRevealT = prefersReducedMotion
    ? panelOpacity
    : smoothstep(0.66, 0.92, rawPortalT);
  const headlineRevealT = prefersReducedMotion
    ? panelOpacity
    : smoothstep(0.74, 1.0, rawPortalT);

  // Gentle vertical compensation on compact screens once Belief is settled
  const withinScrollT = smoothstep(0.7, 0.96, scrollProgress);
  const flowTranslatePx = -flowOverflowPx * withinScrollT;

  const isRevealingOrVisible = transitionProgress > 0.005;
  const isCanvasVisible = panelOpacity > 0.005;
  const isCtaInteractive = headlineRevealT > 0.6 && !isFormOpen;

  const galleryYPercent = prefersReducedMotion ? 0 : (1 - beliefEnterT) * 4;
  const galleryScale = prefersReducedMotion ? 1 : 0.97 + 0.03 * beliefEnterT;
  const galleryOpacity = prefersReducedMotion
    ? 1 - panelOpacity
    : 1 - smoothstep(0.72, 0.92, rawPortalT);

  const galleryActive =
    transitionProgress > 0.005 &&
    (prefersReducedMotion ? panelOpacity < 0.99 : rawPortalT < 0.92);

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
      {/* Upper 3D Architectural Gallery Corridor -> Portal Push-In */}
      <div
        className="belief-gallery-wrap"
        style={{
          opacity: galleryOpacity,
          transform: `translate3d(0, ${galleryYPercent.toFixed(2)}%, 0) scale(${galleryScale.toFixed(4)})`,
          visibility: galleryOpacity > 0.005 ? 'visible' : 'hidden',
        }}
      >
        <GalleryScene
          isActive={galleryActive}
          prefersReducedMotion={prefersReducedMotion}
          scrollProgress={scrollProgress}
          onReady={onGalleryReady}
        />
      </div>

      {/* Pure Black Belief Canvas Emerging Synchronously from the Expanded Screen */}
      <div
        ref={panelRef}
        className="belief-black-panel"
        style={{
          opacity: panelOpacity,
          visibility: isCanvasVisible ? 'visible' : 'hidden',
          pointerEvents: isCtaInteractive ? 'auto' : 'none',
        }}
      >
        <div
          ref={flowRef}
          className="belief-unified-flow"
          style={{
            transform: `translate3d(0, ${flowTranslatePx.toFixed(2)}px, 0)`,
            visibility: isCanvasVisible ? 'visible' : 'hidden',
          }}
        >
          {/* Oversized cropped background typography (ambient slow drift + gyro/pointer depth) */}
          <div
            className={`belief-typo-bg ${!isCanvasVisible || isFormOpen || prefersReducedMotion
                ? 'belief-typo-bg--paused'
                : ''
              }`}
            aria-hidden="true"
            style={{
              opacity: bgTypoRevealT,
              transform: prefersReducedMotion
                ? undefined
                : `scale(${(0.97 + 0.03 * bgTypoRevealT).toFixed(4)})`,
            }}
          >
            <span className="belief-typo-bg__band belief-typo-bg__band--top">
              Artist development
            </span>
            <span className="belief-typo-bg__band belief-typo-bg__band--hero">
              <span className="belief-typo-bg__hero-line">IRL</span>
              <span className="belief-typo-bg__hero-line">Experiences</span>
            </span>
            <span className="belief-typo-bg__band belief-typo-bg__band--bridge">
              Fractional Teams.
            </span>
            <span className="belief-typo-bg__band belief-typo-bg__band--explore">
              Unconventional
            </span>
            <span className="belief-typo-bg__band belief-typo-bg__band--bottom">
              what doesn&apos;t exist yet
            </span>
          </div>

          {/* Belief Headline + Single Minimal CTA */}
          <div
            className="belief-unified-column"
            style={{
              opacity: headlineRevealT,
              transform: prefersReducedMotion
                ? undefined
                : `translate3d(0, ${((1 - headlineRevealT) * 14).toFixed(2)}px, 0)`,
            }}
          >
            <div className="belief-statement-stage">
              <h1 className="belief-assembled-headline">{HEADLINE_TEXT}</h1>
            </div>

            <JoiningCta
              isInteractive={isCtaInteractive}
              onOpenForm={onOpenForm}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
