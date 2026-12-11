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
}: BeliefSequenceProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [innerOverflowPx, setInnerOverflowPx] = useState(0);

  // Measure vertical overflow only on extra-short viewports so complete statement stays readable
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

  // Smooth vertical compensation on shorter viewports
  const withinScrollT = smoothstep(0.47, 0.58, scrollProgress);
  const overflowShiftPx = prefersReducedMotion ? 0 : -innerOverflowPx * withinScrollT;

  // Clean transition into Invitation (0.58 -> 0.68)
  const recedStart = isMobile ? 0.57 : 0.58;
  const recedEnd = isMobile ? 0.65 : 0.68;
  const partARecedeT = smoothstep(recedStart, recedEnd, scrollProgress);

  const partAOpacity = isFormOpen ? 0 : galleryShiftT * (1 - partARecedeT);
  const partAYShiftPx =
    overflowShiftPx - (prefersReducedMotion ? 0 : partARecedeT * 36);

  const bgShiftX =
    isMobile || prefersReducedMotion ? 0 : pointerOffset.x * 12;
  const bgShiftY =
    isMobile || prefersReducedMotion
      ? 0
      : pointerOffset.y * 6 - partARecedeT * 18;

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

      {/* Unified Pure Black Canvas hosting Typographic Belief (Top) -> Invitation (Bottom) */}
      <div
        ref={panelRef}
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
          pointerEvents: 'none',
        }}
      >
        {/* Oversized cropped background typography built strictly from headline phrases */}
        <div
          className="belief-typo-bg"
          aria-hidden="true"
          style={{
            opacity: partAOpacity,
            transform: `translate3d(${bgShiftX.toFixed(2)}px, ${bgShiftY.toFixed(2)}px, 0)`,
            visibility: partAOpacity > 0.004 ? 'visible' : 'hidden',
          }}
        >
          <span className="belief-typo-bg__band belief-typo-bg__band--top">
            multidisciplinary creative
          </span>
          <span className="belief-typo-bg__band belief-typo-bg__band--hero">
            <span className="belief-typo-bg__hero-line">making </span>
            <span className="belief-typo-bg__hero-line">cool shit</span>
          </span>
          <span className="belief-typo-bg__band belief-typo-bg__band--bottom">
            elevates the game &amp; leaves a mark.
          </span>
        </div>

        {/* Crisp readable foreground statement intersecting the monumental layer */}
        <div
          ref={innerRef}
          className="belief-panel-inner belief-panel-inner--stage belief-statement-stage"
          style={{
            opacity: partAOpacity,
            transform: `translate3d(0, ${partAYShiftPx.toFixed(2)}px, 0)`,
            visibility: partAOpacity > 0.004 ? 'visible' : 'hidden',
          }}
        >
          <h1 className="belief-assembled-headline">{HEADLINE_TEXT}</h1>
        </div>
      </div>
    </section>
  );
}
