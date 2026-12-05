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

export function App() {
  const trackRef = useRef<HTMLDivElement>(null);
  const headerBrandAnchorRef = useRef<HTMLSpanElement>(null);

  const { isMobile, prefersReducedMotion } = useViewport();
  const { activeTheme, isManual, toggleTheme, resetToAuto } = useThemeMode();
  const scrollProgress = useScrollProgress(trackRef, prefersReducedMotion);
  const pointerOffset = usePointerParallax(!isMobile && !prefersReducedMotion);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [heroSettled, setHeroSettled] = useState(false);

  const handleIntroSettled = useCallback(() => {
    setHeroSettled(true);
  }, []);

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

  const showHeroCue = heroSettled && scrollProgress < 0.08;
  const showReturnCue = scrollProgress > 0.88 && !isFormOpen;

  const phaseLabel =
    scrollProgress < 0.14
      ? '00 / index'
      : scrollProgress < 0.68
        ? '01 / belief'
        : '02 / open';

  // Keep canvas dark through Hero + Belief, then restore Day/Night theme for Join Us
  const isDarkHeroOrBelief = scrollProgress < 0.68;
  const hideHeaderMeta = scrollProgress < 0.12 || (isFormOpen && isMobile);

  return (
    <main className="canvas-track" ref={trackRef}>
      <div
        className={`canvas-stage ${isFormOpen ? 'canvas-stage--form-open' : ''} ${
          isDarkHeroOrBelief ? 'canvas-stage--belief-dark' : ''
        }`}
      >
        {/* Top-left layout anchor marking BTW7N's target header position */}
        <span
          ref={headerBrandAnchorRef}
          className="header-brand-anchor"
          aria-hidden="true"
        >
          BTW7N
        </span>

        {/* Top-right environment phase & theme control */}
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

        {/* Stage 1 & 3 — Opening Homepage Hero + Persistent BTW7N Brand */}
        <LoadingIntro
          scrollProgress={scrollProgress}
          prefersReducedMotion={prefersReducedMotion}
          headerBrandAnchorRef={headerBrandAnchorRef}
          hideBrandOnMobileForm={isFormOpen && isMobile}
          onIntroSettled={handleIntroSettled}
        />

        {/* Stage 2 & 4 — Scroll-Driven Black Belief Section Reveal */}
        <BeliefSequence
          scrollProgress={scrollProgress}
          pointerOffset={pointerOffset}
          isMobile={isMobile}
          prefersReducedMotion={prefersReducedMotion}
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

        {/* Subtle continuation cue */}
        {showHeroCue && (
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
