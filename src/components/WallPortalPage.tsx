import { useEffect, useRef } from 'react';
import { smoothstep } from '../utils/math';
import { CreatePage } from './CreatePage';
import { ExperiencesPage } from './ExperiencesPage';
import './WallPages.css';

export type WallDestination = 'create' | 'experiences';

interface WallPortalPageProps {
  destination: WallDestination;
  portalProgress: number;
  portalState: 'idle' | 'entering' | 'open' | 'exiting';
  prefersReducedMotion: boolean;
  onCloseToGallery: () => void;
  onSwitchDestination: (next: WallDestination) => void;
  onGoToJoin: () => void;
}

/**
 * Full-page destination container coordinated directly with the 3D wall entrance.
 * Expands open from the clicked wall edge (right -> left for Create, left -> right
 * for Experiences) so the wall transforms continuously into its full-page canvas.
 */
export function WallPortalPage({
  destination,
  portalProgress,
  portalState,
  prefersReducedMotion,
  onCloseToGallery,
  onSwitchDestination,
  onGoToJoin,
}: WallPortalPageProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Reset internal scroll smoothly when switching destination inside open portal
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [destination]);

  // Allow Escape key to glide cleanly back into the 3D gallery
  useEffect(() => {
    if (portalState === 'idle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && portalState === 'open') {
        e.preventDefault();
        onCloseToGallery();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [portalState, onCloseToGallery]);

  // Wait until camera has turned into the wall surface (0.36 -> 0.94) to sweep open cleanly
  const expandT = prefersReducedMotion
    ? portalProgress > 0.2
      ? 1
      : 0
    : smoothstep(0.36, 0.94, portalProgress);

  const contentRevealT = prefersReducedMotion
    ? expandT
    : smoothstep(0.62, 1, portalProgress);

  const hiddenEdge = (1 - expandT) * 100;
  // Left wall (Create) expands from left -> right; Right wall (Experiences) from right -> left
  const clipPath =
    destination === 'create'
      ? `inset(0% ${hiddenEdge.toFixed(2)}% 0% 0%)`
      : `inset(0% 0% 0% ${hiddenEdge.toFixed(2)}%)`;

  const isInteractive = portalState === 'open';
  const shiftDirection = destination === 'create' ? -1 : 1;
  const contentTranslateX = prefersReducedMotion ? 0 : (1 - contentRevealT) * 28 * shiftDirection;

  return (
    <div
      ref={scrollContainerRef}
      className={`wall-portal-overlay ${
        isInteractive ? 'wall-portal-overlay--open' : ''
      }`}
      style={{
        clipPath: prefersReducedMotion ? 'none' : clipPath,
        opacity: prefersReducedMotion ? expandT : Math.min(1, expandT * 1.45),
        pointerEvents: isInteractive ? 'auto' : 'none',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={destination === 'create' ? 'Create Studio Page' : 'Experiences Page'}
    >
      {/* Shared Persistent Top Navigation */}
      <nav className="wall-topbar" aria-label="Studio page navigation">
        <button
          type="button"
          className="wall-topbar__brand"
          onClick={onCloseToGallery}
          title="Return to 3D Gallery"
        >
          BTW7N
        </button>

        <div className="wall-topbar__links">
          <button
            type="button"
            className={`wall-topbar__tab ${
              destination === 'create' ? 'wall-topbar__tab--active' : ''
            }`}
            onClick={() => onSwitchDestination('create')}
          >
            CREATE
          </button>
          <span className="wall-topbar__dot" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            className={`wall-topbar__tab ${
              destination === 'experiences' ? 'wall-topbar__tab--active' : ''
            }`}
            onClick={() => onSwitchDestination('experiences')}
          >
            EXPERIENCES
          </button>
          <button
            type="button"
            className="wall-topbar__back"
            onClick={onCloseToGallery}
          >
            ← gallery
          </button>
        </div>
      </nav>

      {/* Coordinated Destination Content Reveal */}
      <div
        key={destination}
        className="wall-portal-content"
        style={{
          opacity: contentRevealT,
          transform: `translate3d(${contentTranslateX.toFixed(2)}px, 0, 0)`,
        }}
      >
        {destination === 'create' ? (
          <CreatePage
            onNavigateExperiences={() => onSwitchDestination('experiences')}
            onGoToJoin={onGoToJoin}
            prefersReducedMotion={prefersReducedMotion}
          />
        ) : (
          <ExperiencesPage
            onNavigateCreate={() => onSwitchDestination('create')}
            onGoToJoin={onGoToJoin}
            prefersReducedMotion={prefersReducedMotion}
          />
        )}
      </div>
    </div>
  );
}

