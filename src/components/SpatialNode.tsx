import { CSSProperties, useEffect, useRef, useState } from 'react';
import { NodeBeat, SpatialNodeConfig } from '../data/composition';
import { PointerOffset } from '../hooks/usePointerParallax';
import { computeScrollMotion } from '../utils/math';

interface SpatialNodeProps {
  config: SpatialNodeConfig;
  scrollProgress: number;
  pointerOffset: PointerOffset;
  isMobile: boolean;
  prefersReducedMotion: boolean;
  /** Optional opacity multiplier (e.g. dimming peripheral echoes while form is open). */
  opacityMultiplier?: number;
}

interface OutgoingState {
  beat: NodeBeat;
  key: number;
  offsetX: number;
  offsetY: number;
}

const OUTGOING_CLEANUP_MS = 520;

export function SpatialNode({
  config,
  scrollProgress,
  pointerOffset,
  isMobile,
  prefersReducedMotion,
  opacityMultiplier = 1,
}: SpatialNodeProps) {
  const [beatIndex, setBeatIndex] = useState(0);
  const [transitionSeq, setTransitionSeq] = useState(0);
  const [outgoing, setOutgoing] = useState<OutgoingState | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  const hasRunInitialRef = useRef(false);
  const seqRef = useRef(0);
  const cleanupTimerRef = useRef<number | undefined>(undefined);

  const { opacity: scrollOpacity, driftX, driftY } = computeScrollMotion(
    config.part,
    scrollProgress,
    config.scrollRange,
  );

  const effectiveOpacity = scrollOpacity * opacityMultiplier;
  const isActiveOnCanvas = effectiveOpacity > 0.04;

  // Clear any outgoing overlay immediately if this node leaves the active viewport
  useEffect(() => {
    if (!isActiveOnCanvas && outgoing !== null) {
      if (cleanupTimerRef.current !== undefined) {
        window.clearTimeout(cleanupTimerRef.current);
        cleanupTimerRef.current = undefined;
      }
      setOutgoing(null);
    }
  }, [isActiveOnCanvas, outgoing]);

  // Clean up outgoing cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current !== undefined) {
        window.clearTimeout(cleanupTimerRef.current);
      }
    };
  }, []);

  // Schedule continuous overlapping transitions: outgoing fades while incoming begins immediately
  useEffect(() => {
    if (config.beats.length <= 1 || isHovered || !isActiveOnCanvas) {
      return;
    }

    const currentBeat = config.beats[beatIndex];
    const waitTime = hasRunInitialRef.current
      ? (currentBeat.durationMs ?? config.intervalMs)
      : config.initialDelayMs;

    const advanceTimer = window.setTimeout(() => {
      hasRunInitialRef.current = true;
      const nextIndex = (beatIndex + 1) % config.beats.length;
      const prevOffset = isMobile ? currentBeat.mobileOffset : currentBeat.desktopOffset;

      if (cleanupTimerRef.current !== undefined) {
        window.clearTimeout(cleanupTimerRef.current);
      }

      seqRef.current += 1;
      const nextSeq = seqRef.current;

      setTransitionSeq(nextSeq);
      setOutgoing({
        beat: currentBeat,
        key: nextSeq,
        offsetX: prevOffset?.x ?? 0,
        offsetY: prevOffset?.y ?? 0,
      });
      setBeatIndex(nextIndex);

      const cleanupDelay = prefersReducedMotion ? 200 : OUTGOING_CLEANUP_MS;
      cleanupTimerRef.current = window.setTimeout(() => {
        setOutgoing(null);
        cleanupTimerRef.current = undefined;
      }, cleanupDelay);
    }, waitTime);

    return () => {
      window.clearTimeout(advanceTimer);
    };
  }, [
    beatIndex,
    config.beats,
    config.initialDelayMs,
    config.intervalMs,
    isHovered,
    isActiveOnCanvas,
    isMobile,
    prefersReducedMotion,
  ]);

  const currentBeat = config.beats[beatIndex];
  const coords = isMobile ? config.mobile : config.desktop;
  const beatOffset = isMobile ? currentBeat.mobileOffset : currentBeat.desktopOffset;

  const baseDriftX = prefersReducedMotion ? 0 : driftX;
  const baseDriftY = prefersReducedMotion ? 0 : driftY;
  const pointerX = isMobile || prefersReducedMotion ? 0 : pointerOffset.x * config.pointerDepth.x;
  const pointerY = isMobile || prefersReducedMotion ? 0 : pointerOffset.y * config.pointerDepth.y;

  const stageX = baseDriftX + pointerX;
  const stageY = baseDriftY + pointerY;

  const incomingX = beatOffset?.x ?? 0;
  const incomingY = beatOffset?.y ?? 0;

  const showWhisper =
    !isMobile && Boolean(currentBeat.hoverWhisper) && isHovered;

  const isBottomAnchored = Boolean(coords.bottom);

  const isCentered = Boolean(config.centered);
  const centerTransformPrefix = isCentered ? 'translate(-50%, -50%) ' : '';

  const nodeStyle: CSSProperties & { '--node-max-width'?: string } = {
    top: coords.top,
    bottom: coords.bottom,
    left: coords.left,
    right: coords.right,
    width: coords.width,
    maxWidth: coords.maxWidth,
    '--node-max-width': coords.width ?? coords.maxWidth ?? 'none',
    opacity: effectiveOpacity,
    transform: `${centerTransformPrefix}translate3d(${stageX.toFixed(2)}px, ${stageY.toFixed(2)}px, 0)`,
    pointerEvents: effectiveOpacity > 0.25 ? 'auto' : 'none',
  };

  return (
    <div
      className={`spatial-node ${isCentered ? 'spatial-node--centered' : ''} node-size--${config.sizeTier} node-tone--${config.tone}`}
      style={nodeStyle}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-hidden={effectiveOpacity < 0.1}
    >
      <div className="spatial-node__stack">
        {outgoing && (
          <div
            key={`out-${outgoing.key}`}
            className={`spatial-node__layer spatial-node__layer--outgoing ${
              isBottomAnchored
                ? 'spatial-node__layer--anchor-bottom'
                : 'spatial-node__layer--anchor-top'
            }`}
            style={{
              transform: `translate3d(${outgoing.offsetX}px, ${outgoing.offsetY}px, 0)`,
            }}
            aria-hidden="true"
          >
            <div className="spatial-node__anim-out">
              {outgoing.beat.lines.map((line, idx) => (
                <span className="spatial-node__line" key={`out-${outgoing.key}-${idx}`}>
                  {line}
                </span>
              ))}
            </div>
          </div>
        )}

        <div
          key={`in-${transitionSeq}`}
          className="spatial-node__layer spatial-node__layer--incoming"
          style={{
            transform: `translate3d(${incomingX}px, ${incomingY}px, 0)`,
          }}
        >
          <div className={transitionSeq > 0 ? 'spatial-node__anim-in' : undefined}>
            {currentBeat.lines.map((line, idx) => (
              <span className="spatial-node__line" key={`in-${transitionSeq}-${idx}`}>
                {line}
              </span>
            ))}
            {currentBeat.hoverWhisper && (
              <span
                className={`spatial-node__whisper ${
                  showWhisper ? 'spatial-node__whisper--visible' : ''
                }`}
                aria-hidden={!showWhisper}
              >
                {currentBeat.hoverWhisper}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
