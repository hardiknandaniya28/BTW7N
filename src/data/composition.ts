export type TextTone = 'primary' | 'secondary' | 'whisper';

export interface Coordinates {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  width?: string;
  maxWidth?: string;
}

export interface NodeBeat {
  lines: string[];
  /** Quiet second thought revealed on hover — discovery without necessity. */
  hoverWhisper?: string;
  /** Optional subtle shift in position for this specific beat. */
  desktopOffset?: { x: number; y: number };
  mobileOffset?: { x: number; y: number };
  /** Visible duration for this beat in ms (defaults to node's base interval). */
  durationMs?: number;
}

export interface SpatialNodeConfig {
  id: string;
  part: 'intro' | 'join';
  tone: TextTone;
  sizeTier: 'focal' | 'anchor' | 'whisper';
  /** Centers the node horizontally and vertically at its anchor coordinates. */
  centered?: boolean;
  desktop: Coordinates;
  mobile: Coordinates;
  /** Scroll progress window [start, end] where this node enters or exits. */
  scrollRange: {
    enterStart: number;
    enterEnd: number;
    exitStart: number;
    exitEnd: number;
    /** Subtle drift applied during the scroll transition between Part 1 and Part 2. */
    scrollDrift: { x: number; y: number };
  };
  /** Damped cursor parallax multiplier (px at full edge). */
  pointerDepth: { x: number; y: number };
  /** Initial delay before first cycle advance (ms) so nodes never move in lockstep. */
  initialDelayMs: number;
  /** Base cycle interval (ms). */
  intervalMs: number;
  beats: NodeBeat[];
}

export const JOIN_ECHO_NODES: SpatialNodeConfig[] = [
  {
    id: 'join-upper-left',
    part: 'join',
    tone: 'secondary',
    sizeTier: 'anchor',
    desktop: {
      left: '8%',
      top: '15%',
      maxWidth: '25vw',
    },
    mobile: {
      left: '7%',
      top: '8.5%',
      maxWidth: '74vw',
    },
    scrollRange: {
      enterStart: 0.695,
      enterEnd: 0.795,
      exitStart: 1,
      exitEnd: 1,
      scrollDrift: { x: -18, y: 24 },
    },
    pointerDepth: { x: -5, y: -4 },
    initialDelayMs: 2400,
    intervalMs: 4400,
    beats: [
      {
        lines: ['artists.', 'technologists.'],
        durationMs: 4400,
      },
      {
        lines: ['athletes.', 'researchers.'],
        desktopOffset: { x: 16, y: 10 },
        mobileOffset: { x: 0, y: 0 },
        durationMs: 4400,
      },
      {
        lines: ['filmmakers.', 'scientists.'],
        durationMs: 4400,
      },
      {
        lines: ['people with', 'unusual knowledge.'],
        desktopOffset: { x: 8, y: -6 },
        mobileOffset: { x: 0, y: 0 },
        durationMs: 4800,
      },
    ],
  },
  {
    id: 'join-lower-left',
    part: 'join',
    tone: 'secondary',
    sizeTier: 'anchor',
    desktop: {
      left: '8%',
      bottom: '13%',
      maxWidth: '25vw',
    },
    mobile: {
      left: '7%',
      bottom: '18.5%',
      maxWidth: '72vw',
    },
    scrollRange: {
      enterStart: 0.71,
      enterEnd: 0.81,
      exitStart: 1,
      exitEnd: 1,
      scrollDrift: { x: -20, y: 30 },
    },
    pointerDepth: { x: 5, y: 5 },
    initialDelayMs: 3700,
    intervalMs: 5200,
    beats: [
      {
        lines: ['designers.', 'musicians.'],
        durationMs: 5000,
      },
      {
        lines: ['writers.', 'experimenters.'],
        durationMs: 5000,
      },
      {
        lines: ['makers. thinkers.', 'people with an idea to test.'],
        durationMs: 5200,
      },
    ],
  },
  {
    id: 'join-lower-right',
    part: 'join',
    tone: 'whisper',
    sizeTier: 'whisper',
    desktop: {
      right: '7.5%',
      bottom: '11%',
      width: 'clamp(210px, 18vw, 270px)',
      maxWidth: '25vw',
    },
    mobile: {
      right: '7%',
      bottom: '7%',
      width: '58vw',
      maxWidth: '64vw',
    },
    scrollRange: {
      enterStart: 0.725,
      enterEnd: 0.825,
      exitStart: 1,
      exitEnd: 1,
      scrollDrift: { x: 16, y: 26 },
    },
    pointerDepth: { x: -4, y: 4 },
    initialDelayMs: 5100,
    intervalMs: 7400,
    beats: [
      {
        lines: ['no fixed roles.', 'no narrow titles.'],
        hoverWhisper: '[bring your craft, not a resume.]',
        durationMs: 7400,
      },
      {
        lines: ['an open invitation', 'to explore what comes next.'],
        durationMs: 7200,
      },
    ],
  },
];
