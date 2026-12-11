import { useEffect, useRef, useState } from 'react';
import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { GalleryScene } from './GalleryScene';
import { JoiningCta } from './JoiningSection';

interface BeliefSequenceProps {
  scrollProgress: number;
  transitionProgress: number;
  pointerOffset: PointerOffset;
  isMobile: boolean;
  isFormOpen: boolean;
  prefersReducedMotion: boolean;
  onGalleryReady: () => void;
  onOpenForm: () => void;
}

const HEADLINE_TEXT =
  'A multidisciplinary creative studio & collective of broke ass ambitious people making cool shit that elevates the game & leaves a mark.';

export function BeliefSequence({
  scrollProgress,
  transitionProgress,
  pointerOffset,
  isMobile,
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

  // Phase 1 (0.00 -> 0.36): 3D gallery overhead-to-corridor camera descent.
  // Phase 2 (0.36 -> 0.45): gallery lifts while the pure black Belief canvas rises smoothly.
  const galleryShiftT = smoothstep(0.36, 0.45, scrollProgress);

  // Gentle vertical compensation on compact screens
  const withinScrollT = smoothstep(0.48, 0.92, scrollProgress);
  const flowTranslatePx = -flowOverflowPx * withinScrollT;

  const bgShiftX =
    isMobile || prefersReducedMotion ? 0 : pointerOffset.x * 11;
  const bgShiftY =
    isMobile || prefersReducedMotion ? 0 : pointerOffset.y * 6;

  const isRevealingOrVisible = transitionProgress > 0.005;
  const isCanvasVisible = galleryShiftT > 0.01;
  const isCtaInteractive = galleryShiftT > 0.5 && !isFormOpen;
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

      {/* Pure Black Belief Canvas */}
      <div
        ref={panelRef}
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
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
          {/* Oversized cropped background typography */}
          <div
            className="belief-typo-bg"
            aria-hidden="true"
            style={{
              transform: `translate3d(${bgShiftX.toFixed(2)}px, ${bgShiftY.toFixed(2)}px, 0)`,
            }}
          >
            <span className="belief-typo-bg__band belief-typo-bg__band--top">
              multidisciplinary creative
            </span>
            <span className="belief-typo-bg__band belief-typo-bg__band--hero">
              <span className="belief-typo-bg__hero-line">making </span>
              <span className="belief-typo-bg__hero-line">cool shit</span>
            </span>
            <span className="belief-typo-bg__band belief-typo-bg__band--bridge">
              elevates the game &amp; leaves a mark.
            </span>
            <span className="belief-typo-bg__band belief-typo-bg__band--explore">
              more to explore
            </span>
            <span className="belief-typo-bg__band belief-typo-bg__band--bottom">
              what doesn&apos;t exist yet
            </span>
          </div>

          {/* Belief Headline + Single Minimal CTA */}
          <div className="belief-unified-column">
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
