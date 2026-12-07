import { useCallback, useEffect, useRef, useState } from 'react';
import { BeliefSequence } from './components/BeliefSequence';
import { JoiningSection } from './components/JoiningSection';
import { LoadingIntro } from './components/LoadingIntro';
import { SpatialNode } from './components/SpatialNode';
import { JOIN_ECHO_NODES } from './data/composition';
import { usePointerParallax } from './hooks/usePointerParallax';
import { useScrollProgress } from './hooks/useScrollProgress';
import { useViewport } from './hooks/useViewport';
import { smoothstep } from './utils/math';

const AUTO_TRANSITION_MS = 1400;

const BELIEF_PRELOAD_IMAGES = [
  '/images/belief/studio-tools.jpg',
  '/images/belief/studio-collab.jpg',
  '/images/belief/spaces-immersive.jpg',
  '/images/belief/spaces-live.jpg',
  '/images/belief/spaces-connections.jpg',
] as const;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function App() {
  const trackRef = useRef<HTMLDivElement>(null);
  const headerBrandAnchorRef = useRef<HTMLSpanElement>(null);

  const { isMobile, prefersReducedMotion } = useViewport();
  const scrollProgress = useScrollProgress(trackRef, prefersReducedMotion);
  const pointerOffset = usePointerParallax(!isMobile && !prefersReducedMotion);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [introSettled, setIntroSettled] = useState(false);
  const [galleryReady, setGalleryReady] = useState(false);
  const [autoTransitionProgress, setAutoTransitionProgress] = useState(0);

  const autoStartedRef = useRef(false);

  const handleIntroSettled = useCallback(() => {
    setIntroSettled(true);
  }, []);

  const handleGalleryReady = useCallback(() => {
    setGalleryReady(true);
  }, []);

  // Preload Studio & Spaces showcase visuals once WebGL gallery initializes
  useEffect(() => {
    if (!galleryReady) return;
    for (const src of BELIEF_PRELOAD_IMAGES) {
      const img = new window.Image();
      img.src = src;
    }
  }, [galleryReady]);

  // Initiate smooth transition automatically once BOTH the opening intro finishes
  // and the 3D Belief gallery has rendered its initial WebGL frame.
  useEffect(() => {
    if (!introSettled || !galleryReady || autoStartedRef.current) return;
    autoStartedRef.current = true;

    if (prefersReducedMotion) {
      const timer = window.setTimeout(() => setAutoTransitionProgress(1), 450);
      return () => window.clearTimeout(timer);
    }

    let rafId: number | null = null;
    const startMs = performance.now();

    const step = (nowMs: number) => {
      const raw = Math.min(1, Math.max(0, (nowMs - startMs) / AUTO_TRANSITION_MS));
      const eased = easeInOutCubic(raw);
      setAutoTransitionProgress(eased);
      if (raw < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [introSettled, galleryReady, prefersReducedMotion]);

  const effectiveTransition = Math.max(
    autoTransitionProgress,
    smoothstep(0.01, 0.14, scrollProgress),
  );
  const introComplete = effectiveTransition >= 0.995;

  const prevProgressRef = useRef(0);

  // Close the form only when the visitor actively scrolls back up out of Join Us
  useEffect(() => {
    const prev = prevProgressRef.current;
    prevProgressRef.current = scrollProgress;
    if (isFormOpen && scrollProgress < prev && scrollProgress < 0.89) {
      setIsFormOpen(false);
    }
  }, [isFormOpen, scrollProgress]);

  const scrollToProgress = useCallback(
    (targetProgress: number) => {
      const el = trackRef.current;
      if (!el) return;
      const scrollable = el.offsetHeight - window.innerHeight;
      const top = el.offsetTop + scrollable * targetProgress;
      window.scrollTo({
        top,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    },
    [prefersReducedMotion],
  );

  const showGalleryCue = introComplete && scrollProgress < 0.08;
  const showReturnCue = scrollProgress > 0.94 && !isFormOpen;

  const phaseLabel =
    effectiveTransition < 0.5
      ? '00 / index'
      : scrollProgress < 0.89
        ? '01 / belief'
        : '02 / open';

  const hideHeaderMeta = effectiveTransition < 0.55 || (isFormOpen && isMobile);

  return (
    <main className="canvas-track" ref={trackRef}>
      <div
        className={`canvas-stage ${isFormOpen ? 'canvas-stage--form-open' : ''} canvas-stage--belief-dark`}
      >
        {/* Top-left layout anchor marking BTW7N's settled header position */}
        <span
          ref={headerBrandAnchorRef}
          className="header-brand-anchor"
          aria-hidden="true"
        >
          BTW7N
        </span>

        {/* Minimal top-right phase indicator */}
        <div
          className={`studio-mark ${hideHeaderMeta ? 'studio-mark--hidden' : ''}`}
        >
          <div className="studio-mark__meta">
            <span className="studio-mark__phase" aria-hidden="true">
              {phaseLabel}
            </span>
          </div>
        </div>

        {/* Intro / Loading Screen -> automatically exits into Belief upon completion */}
        <LoadingIntro
          transitionProgress={effectiveTransition}
          prefersReducedMotion={prefersReducedMotion}
          headerBrandAnchorRef={headerBrandAnchorRef}
          hideBrandOnMobileForm={isFormOpen && isMobile}
          onIntroSettled={handleIntroSettled}
        />

        {/* Part One — Preloaded Belief 3D Gallery -> Scroll Belief */}
        <BeliefSequence
          scrollProgress={scrollProgress}
          transitionProgress={effectiveTransition}
          pointerOffset={pointerOffset}
          prefersReducedMotion={prefersReducedMotion}
          onGalleryReady={handleGalleryReady}
        />

        {/* Part Two — Join Us: Who can be part of it */}
        {JOIN_ECHO_NODES.map((node) => (
          <SpatialNode
            key={node.id}
            config={node}
            scrollProgress={scrollProgress}
            pointerOffset={pointerOffset}
            isMobile={isMobile}
            prefersReducedMotion={prefersReducedMotion}
            opacityMultiplier={isFormOpen ? (isMobile ? 0 : 0.2) : 1}
          />
        ))}

        <JoiningSection
          scrollProgress={scrollProgress}
          pointerOffset={pointerOffset}
          isMobile={isMobile}
          prefersReducedMotion={prefersReducedMotion}
          isFormOpen={isFormOpen}
          onOpenForm={() => setIsFormOpen(true)}
          onCloseForm={() => setIsFormOpen(false)}
          onEnsureScrolledToJoin={() => {
            if (scrollProgress < 0.96) {
              scrollToProgress(1);
            }
          }}
        />

        {/* Subtle continuation cue once on Belief gallery */}
        {showGalleryCue && (
          <button
            type="button"
            className="canvas-cue canvas-cue--hero"
            onClick={() => scrollToProgress(0.36)}
            aria-label="scroll to explore gallery"
          >
            scroll ↓
          </button>
        )}

        {showReturnCue && (
          <button
            type="button"
            className="canvas-cue"
            onClick={() => scrollToProgress(0)}
            aria-label="return to top"
          >
            ↑
          </button>
        )}
      </div>
    </main>
  );
}

export default App;
