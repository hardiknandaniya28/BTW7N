import { useCallback, useEffect, useRef, useState } from 'react';
import { BeliefSequence } from './components/BeliefSequence';
import { JoiningSection } from './components/JoiningSection';
import { LoadingIntro } from './components/LoadingIntro';
import { SpatialNode } from './components/SpatialNode';
import { JOIN_ECHO_NODES } from './data/composition';
import { usePointerParallax } from './hooks/usePointerParallax';
import { useScrollProgress } from './hooks/useScrollProgress';
import { useThemeMode } from './hooks/useThemeMode';
import { useViewport } from './hooks/useViewport';
import { smoothstep } from './utils/math';

const AUTO_TRANSITION_MS = 1400;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function App() {
  const trackRef = useRef<HTMLDivElement>(null);
  const headerBrandAnchorRef = useRef<HTMLSpanElement>(null);

  const { isMobile, prefersReducedMotion } = useViewport();
  const { activeTheme, isManual, toggleTheme, resetToAuto } = useThemeMode();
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
    if (isFormOpen && scrollProgress < prev && scrollProgress < 0.72) {
      setIsFormOpen(false);
    }
  }, [isFormOpen, scrollProgress]);

  const scrollToProgress = (targetProgress: number) => {
    const el = trackRef.current;
    if (!el) return;
    const scrollable = el.offsetHeight - window.innerHeight;
    const top = el.offsetTop + scrollable * targetProgress;
    window.scrollTo({
      top,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const showGalleryCue = introComplete && scrollProgress < 0.08;
  const showReturnCue = scrollProgress > 0.88 && !isFormOpen;

  const phaseLabel =
    effectiveTransition < 0.5
      ? '00 / index'
      : scrollProgress < 0.68
        ? '01 / belief'
        : '02 / open';

  // Keep dark canvas across Intro + Belief gallery, then restore Day/Night for Join Us
  const isDarkHeroOrBelief = scrollProgress < 0.68;
  const hideHeaderMeta = effectiveTransition < 0.55 || (isFormOpen && isMobile);

  return (
    <main className="canvas-track" ref={trackRef}>
      <div
        className={`canvas-stage ${isFormOpen ? 'canvas-stage--form-open' : ''} ${
          isDarkHeroOrBelief ? 'canvas-stage--belief-dark' : ''
        }`}
      >
        {/* Top-left layout anchor marking BTW7N's settled header position */}
        <span
          ref={headerBrandAnchorRef}
          className="header-brand-anchor"
          aria-hidden="true"
        >
          BTW7N
        </span>

        {/* Minimal top-right phase & Day/Night control */}
        <div
          className={`studio-mark ${hideHeaderMeta ? 'studio-mark--hidden' : ''}`}
        >
          <div className="studio-mark__meta">
            <span className="studio-mark__phase" aria-hidden="true">
              {phaseLabel}
            </span>
            <span className="studio-mark__sep" aria-hidden="true">
              ·
            </span>
            <span className="theme-control">
              <button
                type="button"
                className="theme-toggle"
                onClick={toggleTheme}
                tabIndex={hideHeaderMeta ? -1 : 0}
                aria-label={`switch to ${activeTheme === 'day' ? 'night' : 'day'} mode (currently ${activeTheme}${isManual ? ', manual' : ', automatic'})`}
                title={
                  isManual
                    ? `Switch to ${activeTheme === 'day' ? 'night' : 'day'} mode`
                    : `Auto (${activeTheme}) — click to switch manually`
                }
              >
                {activeTheme}
                {!isManual && ' · auto'}
              </button>
              {isManual && (
                <button
                  type="button"
                  className="theme-reset"
                  onClick={resetToAuto}
                  tabIndex={hideHeaderMeta ? -1 : 0}
                  aria-label="return to automatic day and night mode"
                  title="Return to automatic time-based mode"
                >
                  auto
                </button>
              )}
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

        {/* Part One — Preloaded Belief 3D Gallery -> Scroll-Driven Black Editorial Reveal */}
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
            if (scrollProgress < 0.94) {
              scrollToProgress(1);
            }
          }}
        />

        {/* Subtle continuation cue once on Belief gallery */}
        {showGalleryCue && (
          <button
            type="button"
            className="canvas-cue canvas-cue--hero"
            onClick={() => scrollToProgress(0.45)}
            aria-label="scroll to belief"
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
