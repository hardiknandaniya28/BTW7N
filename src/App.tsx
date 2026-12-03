import { useEffect, useRef, useState } from 'react';
import { JoiningSection } from './components/JoiningSection';
import { SpatialNode } from './components/SpatialNode';
import { INTRO_NODES, JOIN_ECHO_NODES } from './data/composition';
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

  // Let the initial sparse composition breathe before showing the quiet scroll whisper
  useEffect(() => {
    const timer = window.setTimeout(() => setCueVisible(true), 2400);
    return () => window.clearTimeout(timer);
  }, []);

  const prevProgressRef = useRef(0);

  // Close the form only when the visitor actively scrolls back up into Introduction
  useEffect(() => {
    const prev = prevProgressRef.current;
    prevProgressRef.current = scrollProgress;
    if (isFormOpen && scrollProgress < prev && scrollProgress < 0.55) {
      setIsFormOpen(false);
    }
  }, [isFormOpen, scrollProgress]);

  const scrollToPart = (part: 'intro' | 'join') => {
    const el = trackRef.current;
    if (!el) return;
    const top =
      part === 'intro' ? 0 : el.offsetTop + el.offsetHeight - window.innerHeight;
    window.scrollTo({
      top,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const showIntroCue = cueVisible && scrollProgress < 0.14;
  const showReturnCue = scrollProgress > 0.86 && !isFormOpen;
  const phaseLabel = scrollProgress < 0.5 ? '01 / belief' : '02 / open';

  return (
    <main className="canvas-track" ref={trackRef}>
      <div className={`canvas-stage ${isFormOpen ? 'canvas-stage--form-open' : ''}`}>
        {/* Minimal environment index — never a navigation bar */}
        <div
          className={`studio-mark ${isFormOpen && isMobile ? 'studio-mark--hidden' : ''}`}
        >
          <span className="studio-mark__name" aria-hidden="true">
            btw7n
          </span>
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
                tabIndex={isFormOpen && isMobile ? -1 : 0}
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
                  tabIndex={isFormOpen && isMobile ? -1 : 0}
                  aria-label="return to automatic day and night mode"
                  title="Return to automatic time-based mode"
                >
                  auto
                </button>
              )}
            </span>
          </div>
        </div>

        {/* Part One — Introduction: What we believe */}
        {INTRO_NODES.map((node) => (
          <SpatialNode
            key={node.id}
            config={node}
            scrollProgress={scrollProgress}
            pointerOffset={pointerOffset}
            isMobile={isMobile}
            prefersReducedMotion={prefersReducedMotion}
          />
        ))}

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
            if (scrollProgress < 0.92) {
              scrollToPart('join');
            }
          }}
        />

        {/* Subtle continuation cue — never competes with text */}
        {showIntroCue && (
          <button
            type="button"
            className="canvas-cue"
            onClick={() => scrollToPart('join')}
            aria-label="continue to joining"
          >
            scroll ↓
          </button>
        )}

        {showReturnCue && (
          <button
            type="button"
            className="canvas-cue"
            onClick={() => scrollToPart('intro')}
            aria-label="return to introduction"
          >
            ↑
          </button>
        )}
      </div>
    </main>
  );
}

export default App;
