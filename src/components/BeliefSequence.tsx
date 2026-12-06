import { useCallback, useState } from 'react';
import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import { DistortedAssemblyText } from './DistortedAssemblyText';
import { GalleryScene } from './GalleryScene';
import type { WallDestination } from './WallPortalPage';

interface BeliefSequenceProps {
  scrollProgress: number;
  transitionProgress: number;
  pointerOffset: PointerOffset;
  isMobile: boolean;
  prefersReducedMotion: boolean;
  activePortalWall: WallDestination | null;
  portalProgress: number;
  portalState: 'idle' | 'entering' | 'open' | 'exiting';
  onSelectWall: (wall: WallDestination) => void;
  onGalleryReady: () => void;
}

const HEADLINE_TEXT =
  'A MULTIDISCIPLINARY CREATIVE STUDIO & CREATIVE INTELLIGENCE PLATFORM.';

const DEFINITION_TEXT =
  'We discover people across disciplines, map their creative languages, and assemble unconventional combinations of talent to create human experiences and original cultural projects.';

export function BeliefSequence({
  scrollProgress,
  transitionProgress,
  pointerOffset,
  isMobile,
  prefersReducedMotion,
  activePortalWall,
  portalProgress,
  portalState,
  onSelectWall,
  onGalleryReady,
}: BeliefSequenceProps) {
  const [raycastHoverWall, setRaycastHoverWall] = useState<WallDestination | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [externalHoverWall, setExternalHoverWall] = useState<WallDestination | null>(null);

  const handleHoverWallChange = useCallback(
    (wall: WallDestination | null, pos: { x: number; y: number } | null) => {
      setRaycastHoverWall(wall);
      setHoverPos(pos);
    },
    [],
  );

  // Progressive reveal synchronized with automatic intro exit (0 -> 1)
  const beliefEnterT = prefersReducedMotion
    ? transitionProgress >= 1
      ? 1
      : 0
    : smoothstep(0.04, 0.92, transitionProgress);

  // Phase 1 (0.00 -> 0.36): camera descends from overhead into symmetrical corridor.
  // Phase 2 (0.36 -> 0.62): gallery lifts to upper strip while black Belief panel rises.
  const galleryShiftT = smoothstep(0.36, 0.62, scrollProgress);
  // Final dissolve into Part Two (Join Us)
  const exitToJoinT = smoothstep(0.72, 0.80, scrollProgress);

  const sectionOpacity = beliefEnterT * (1 - exitToJoinT);
  const isRevealingOrVisible = transitionProgress > 0.005 && exitToJoinT < 0.99;

  // Allow clicking Left/Right walls once intro settles and while gallery walls remain visible
  const wallInteractionEnabled =
    transitionProgress >= 0.98 &&
    galleryShiftT < 0.55 &&
    exitToJoinT < 0.1 &&
    portalState === 'idle';

  // Freeze gallery lift cleanly during portal entry so camera glides inside corridor
  const effectiveGalleryShift = portalProgress > 0.01 ? 0 : galleryShiftT;

  // Gallery subtly arrives forward & upward during auto transition, then lifts cleanly (-76%)
  const galleryYPercent = prefersReducedMotion
    ? 0
    : (1 - beliefEnterT) * 4 - effectiveGalleryShift * 76;
  const galleryScale = prefersReducedMotion ? 1 : 0.97 + 0.03 * beliefEnterT;

  // Black Belief section rises cleanly from bottom (0.36 -> 0.62)
  const curtainYPercent = prefersReducedMotion ? 0 : (1 - galleryShiftT) * 100;

  // Distorted character assembly scrubs continuously with scroll (0.40 -> 0.62)
  // and cleanly reverses when scrolling backwards
  const assemblyProgress = smoothstep(0.40, 0.62, scrollProgress);
  // Label & supporting definition appear after main headline begins settling
  const labelAndSummaryT = smoothstep(0.52, 0.66, scrollProgress);

  const galleryActive =
    (transitionProgress > 0.005 && exitToJoinT < 0.96 && galleryShiftT < 0.99) ||
    portalState !== 'idle';
  const beliefActive = galleryShiftT > 0.02 && exitToJoinT < 0.95 && portalState === 'idle';

  const highlightedWall = wallInteractionEnabled
    ? externalHoverWall ?? raycastHoverWall
    : null;

  return (
    <section
      aria-label="belief"
      className="belief-gallery-experience"
      style={{
        opacity: sectionOpacity,
        pointerEvents: isRevealingOrVisible && exitToJoinT < 0.95 ? 'auto' : 'none',
        // Keep visible while transitionProgress === 0 so WebGL preloads cleanly behind solid #000 hero
        visibility: exitToJoinT >= 0.99 ? 'hidden' : 'visible',
      }}
      aria-hidden={!isRevealingOrVisible || exitToJoinT >= 0.95}
    >
      {/* Upper 3D Architectural Gallery Corridor */}
      {/* Upper 3D Architectural Gallery Corridor (Left Wall = CREATE, Right Wall = EXPERIENCES) */}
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
          interactionEnabled={wallInteractionEnabled}
          activePortalWall={activePortalWall}
          portalProgress={portalProgress}
          externalHoverWall={externalHoverWall}
          onHoverWallChange={handleHoverWallChange}
          onSelectWall={onSelectWall}
          onReady={onGalleryReady}
        />

        {/* Accessible & touch-friendly architectural wall labels synced with 3D raycast hover */}
        {wallInteractionEnabled && (
          <>
            <button
              type="button"
              className={`wall-edge-trigger wall-edge-trigger--left ${highlightedWall === 'experiences' ? 'wall-edge-trigger--hovered' : ''
                }`}
              onMouseEnter={() => setExternalHoverWall('experiences')}
              onMouseLeave={() => setExternalHoverWall(null)}
              onFocus={() => setExternalHoverWall('experiences')}
              onBlur={() => setExternalHoverWall(null)}
              onClick={() => onSelectWall('experiences')}
              aria-label="Enter Experiences via left gallery wall"
            >
              ← experiences
            </button>

            <button
              type="button"
              className={`wall-edge-trigger wall-edge-trigger--right ${highlightedWall === 'create' ? 'wall-edge-trigger--hovered' : ''
                }`}
              onMouseEnter={() => setExternalHoverWall('create')}
              onMouseLeave={() => setExternalHoverWall(null)}
              onFocus={() => setExternalHoverWall('create')}
              onBlur={() => setExternalHoverWall(null)}
              onClick={() => onSelectWall('create')}
              aria-label="Enter Create via right gallery wall"
            >
              create →
            </button>
          </>
        )}

        {/* Cursor-tracking hover badge along exposed 3D wall geometry on desktop */}
        {!isMobile &&
          wallInteractionEnabled &&
          raycastHoverWall &&
          hoverPos && (
            <div
              className="wall-cursor-label"
              style={{
                left: `${hoverPos.x}px`,
                top: `${hoverPos.y}px`,
              }}
              aria-hidden="true"
            >
              {raycastHoverWall === 'create' ? 'CREATE ↗' : 'EXPERIENCES ↗'}
            </div>
          )}
      </div>

      {/* Emerging Black Belief Section */}
      <div
        className="belief-black-panel"
        style={{
          transform: `translate3d(0, ${curtainYPercent.toFixed(2)}%, 0)`,
          opacity: prefersReducedMotion ? galleryShiftT : 1,
          pointerEvents: beliefActive ? 'auto' : 'none',
        }}
      >
        <div className="belief-panel-inner">
          <p
            className="belief-kicker"
            style={{
              opacity: labelAndSummaryT,
              transform: prefersReducedMotion
                ? 'none'
                : `translate3d(0, ${((1 - labelAndSummaryT) * 12).toFixed(2)}px, 0)`,
            }}
          >
            OUR BELIEF
          </p>

          <DistortedAssemblyText
            text={HEADLINE_TEXT}
            progress={assemblyProgress}
            className="belief-assembled-headline"
            prefersReducedMotion={prefersReducedMotion}
          />

          <p
            className="belief-panel-definition"
            style={{
              opacity: labelAndSummaryT,
              transform: prefersReducedMotion
                ? 'none'
                : `translate3d(0, ${((1 - labelAndSummaryT) * 18).toFixed(2)}px, 0)`,
            }}
          >
            {DEFINITION_TEXT}
          </p>
        </div>
      </div>
    </section>
  );
}
