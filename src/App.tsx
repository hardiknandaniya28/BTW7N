import { useRef, useState, useEffect } from 'react';
import { BeliefSequence } from './components/BeliefSequence';
import { JoiningSection } from './components/JoiningSection';
import { SpatialNode } from './components/SpatialNode';
import { JOIN_ECHO_NODES } from './data/composition';
import { usePointerParallax } from './hooks/usePointerParallax';
import { useScrollProgress } from './hooks/useScrollProgress';
import { useThemeMode } from './hooks/useThemeMode';
import { useViewport } from './hooks/useViewport';

export function App() {
  const trackRef = useRef<HTMLDivElement>(null);

  const { isMobile, prefersReducedMotion } = useViewport();
  const { activeTheme, isManual, toggleTheme, resetToAuto } = useThemeMode();
  const scrollProgress = useScrollProgress(trackRef, prefersReducedMotion);
  const pointerOffset = usePointerParallax(!isMobile && !prefersReducedMotion);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [cueVisible, setCueVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setCueVisible(true), 2400);
    return () => window.clearTimeout(timer);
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

  const showGalleryCue = cueVisible && scrollProgress < 0.08;
  const showReturnCue = scrollProgress > 0.88 && !isFormOpen;

  const phaseLabel = scrollProgress < 0.68 ? '01 / belief' : '02 / open';
  const isDarkBelief = scrollProgress < 0.68;
  const hideMobileFormHeader = isFormOpen && isMobile;

  return (
    <main className="canvas-track" ref={trackRef}>
      <div
        className={`canvas-stage ${isFormOpen ? 'canvas-stage--form-open' : ''} ${
          isDarkBelief ? 'canvas-stage--belief-dark' : ''
        }`}
      >
        {/* Minimal top-left studio mark */}
        <span
          className={`header-brand ${hideMobileFormHeader ? 'header-brand--hidden' : ''}`}
          aria-hidden={hideMobileFormHeader}
        >
          BTW7N
        </span>

        {/* Minimal top-right phase & Day/Night control */}
        <div
          className={`studio-mark ${hideMobileFormHeader ? 'studio-mark--hidden' : ''}`}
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
                tabIndex={hideMobileFormHeader ? -1 : 0}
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
                  tabIndex={hideMobileFormHeader ? -1 : 0}
                  aria-label="return to automatic day and night mode"
                  title="Return to automatic time-based mode"
                >
                  auto
                </button>
              )}
            </span>
          </div>
        </div>

        {/* Part One — 3D Gallery Corridor -> Scroll-Driven Black Belief Reveal */}
        <BeliefSequence
          scrollProgress={scrollProgress}
          pointerOffset={pointerOffset}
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
        {showGalleryCue && (
          <button
            type="button"
            className="canvas-cue canvas-cue--hero"
            onClick={() => scrollToProgress(0.5)}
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
