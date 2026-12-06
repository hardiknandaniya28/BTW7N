import { useCallback, useEffect, useRef, useState } from 'react';
import { BeliefSequence } from './components/BeliefSequence';
import { JoiningSection } from './components/JoiningSection';
import { LoadingIntro } from './components/LoadingIntro';
import { SpatialNode } from './components/SpatialNode';
import { type WallDestination, WallPortalPage } from './components/WallPortalPage';
import { JOIN_ECHO_NODES } from './data/composition';
import { usePointerParallax } from './hooks/usePointerParallax';
import { useScrollProgress } from './hooks/useScrollProgress';
import { useViewport } from './hooks/useViewport';
import { smoothstep } from './utils/math';

const AUTO_TRANSITION_MS = 1400;
const WALL_ENTER_MS = 1150;
const WALL_EXIT_MS = 900;

const PRELOAD_WALL_IMAGES = [
  '/images/create-workshop-collab.jpg',
  '/images/create-tools-camera.jpg',
  '/images/create-spaces-stage.jpg',
  '/images/exp-immersive-light.jpg',
  '/images/exp-live-gathering.jpg',
  '/images/exp-cultural-connection.jpg',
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

  // Interactive Wall Portal state (Right wall = Create, Left wall = Experiences)
  const [portalDestination, setPortalDestination] = useState<WallDestination | null>(null);
  const [portalState, setPortalState] = useState<'idle' | 'entering' | 'open' | 'exiting'>('idle');
  const [portalProgress, setPortalProgress] = useState(0);

  const autoStartedRef = useRef(false);
  const portalRafRef = useRef<number | null>(null);
  const portalStateRef = useRef(portalState);
  portalStateRef.current = portalState;

  const handleIntroSettled = useCallback(() => {
    setIntroSettled(true);
  }, []);

  const handleGalleryReady = useCallback(() => {
    setGalleryReady(true);
  }, []);

  // Preload Create & Experiences imagery right once WebGL gallery is ready
  useEffect(() => {
    if (!galleryReady) return;
    for (const src of PRELOAD_WALL_IMAGES) {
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

  // Lock background track scrolling while a wall page is open/transitioning
  useEffect(() => {
    if (portalDestination === null) {
      document.body.style.overflow = '';
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [portalDestination]);

  useEffect(() => {
    return () => {
      if (portalRafRef.current !== null) {
        window.cancelAnimationFrame(portalRafRef.current);
      }
    };
  }, []);

  const cancelPortalAnim = () => {
    if (portalRafRef.current !== null) {
      window.cancelAnimationFrame(portalRafRef.current);
      portalRafRef.current = null;
    }
  };

  const handleSelectWall = useCallback(
    (wall: WallDestination) => {
      if (portalStateRef.current !== 'idle') return;
      cancelPortalAnim();
      setPortalDestination(wall);

      if (prefersReducedMotion) {
        setPortalProgress(1);
        setPortalState('open');
        return;
      }

      setPortalState('entering');
      setPortalProgress(0);
      const startMs = performance.now();

      const tick = (nowMs: number) => {
        const raw = Math.min(1, Math.max(0, (nowMs - startMs) / WALL_ENTER_MS));
        setPortalProgress(easeInOutCubic(raw));
        if (raw < 1) {
          portalRafRef.current = window.requestAnimationFrame(tick);
        } else {
          portalRafRef.current = null;
          setPortalState('open');
        }
      };

      portalRafRef.current = window.requestAnimationFrame(tick);
    },
    [prefersReducedMotion],
  );

  const handleCloseWall = useCallback(
    (onDone?: () => void) => {
      if (portalStateRef.current === 'exiting' || portalStateRef.current === 'idle') return;
      cancelPortalAnim();

      if (prefersReducedMotion) {
        setPortalProgress(0);
        setPortalDestination(null);
        setPortalState('idle');
        onDone?.();
        return;
      }

      setPortalState('exiting');
      const startMs = performance.now();

      const tick = (nowMs: number) => {
        const raw = Math.min(1, Math.max(0, (nowMs - startMs) / WALL_EXIT_MS));
        setPortalProgress(1 - easeInOutCubic(raw));
        if (raw < 1) {
          portalRafRef.current = window.requestAnimationFrame(tick);
        } else {
          portalRafRef.current = null;
          setPortalDestination(null);
          setPortalState('idle');
          onDone?.();
        }
      };

      portalRafRef.current = window.requestAnimationFrame(tick);
    },
    [prefersReducedMotion],
  );

  const handleSwitchWall = useCallback((nextWall: WallDestination) => {
    if (portalStateRef.current !== 'open') return;
    setPortalDestination(nextWall);
  }, []);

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
    if (isFormOpen && scrollProgress < prev && scrollProgress < 0.78) {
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

  const handleGoToJoinFromWall = useCallback(() => {
    handleCloseWall(() => {
      window.requestAnimationFrame(() => scrollToProgress(1));
    });
  }, [handleCloseWall, scrollToProgress]);

  const isWallOverlayActive = portalDestination !== null;
  const showGalleryCue = introComplete && scrollProgress < 0.08 && !isWallOverlayActive;
  const showReturnCue = scrollProgress > 0.9 && !isFormOpen && !isWallOverlayActive;

  const phaseLabel =
    effectiveTransition < 0.5
      ? '00 / index'
      : scrollProgress < 0.78
        ? '01 / belief'
        : '02 / open';

  const hideHeaderMeta =
    effectiveTransition < 0.55 || isWallOverlayActive || (isFormOpen && isMobile);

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
          hideBrandOnMobileForm={(isFormOpen && isMobile) || isWallOverlayActive}
          onIntroSettled={handleIntroSettled}
        />

        {/* Part One — Preloaded Belief 3D Gallery (with Interactive Walls) -> Scroll Belief */}
        <BeliefSequence
          scrollProgress={scrollProgress}
          transitionProgress={effectiveTransition}
          pointerOffset={pointerOffset}
          isMobile={isMobile}
          prefersReducedMotion={prefersReducedMotion}
          activePortalWall={portalDestination}
          portalProgress={portalProgress}
          portalState={portalState}
          onSelectWall={handleSelectWall}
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

      {/* Physical Wall Destination Pages — Create (Right Wall) & Experiences (Left Wall) */}
      {portalDestination !== null && (
        <WallPortalPage
          destination={portalDestination}
          portalProgress={portalProgress}
          portalState={portalState}
          prefersReducedMotion={prefersReducedMotion}
          onCloseToGallery={() => handleCloseWall()}
          onSwitchDestination={handleSwitchWall}
          onGoToJoin={handleGoToJoinFromWall}
        />
      )}
    </main>
  );
}

export default App;
