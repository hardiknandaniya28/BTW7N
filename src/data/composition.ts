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

export const INTRO_NODES: SpatialNodeConfig[] = [
  {
    id: 'intro-focal',
    part: 'intro',
    tone: 'primary',
    sizeTier: 'focal',
    desktop: {
      left: '41%',
      top: '41%',
      maxWidth: '38vw',
    },
    mobile: {
      left: '7%',
      top: '32%',
      maxWidth: '86vw',
    },
    scrollRange: {
      enterStart: 0,
      enterEnd: 0,
      exitStart: 0.12,
      exitEnd: 0.48,
      scrollDrift: { x: 0, y: -44 },
    },
    pointerDepth: { x: 7, y: 5 },
    initialDelayMs: 2800,
    intervalMs: 4900,
    beats: [
      {
        lines: ['a multidisciplinary creative studio', 'and creative intelligence platform.',],
        hoverWhisper: '[a multidisciplinary studio and creative intelligence platform.]',
        durationMs: 4600,
      },
      {
        lines: ['every discipline speaks', 'its own language.'],
        hoverWhisper: '[we map how people think, create, and express.]',
        durationMs: 4800,
      },
      {
        lines: ['every individual has a different', 'way of seeing the world.'],
        hoverWhisper: '[different minds. different disciplines.]',
        desktopOffset: { x: 26, y: -22 },
        mobileOffset: { x: 0, y: -10 },
        durationMs: 5200,
      },
      {
        lines: ['unexpected connections', 'create new possibilities.'],
        hoverWhisper: '[perspectives that wouldn’t usually meet.]',
        desktopOffset: { x: 26, y: -22 },
        mobileOffset: { x: 0, y: -10 },
        durationMs: 5300,
      },
      {
        lines: ['creating what hasn’t', 'existed before.'],
        hoverWhisper: '[original cultural projects and commercial work.]',
        desktopOffset: { x: -22, y: 18 },
        mobileOffset: { x: 0, y: 8 },
        durationMs: 4900,
      },
    ],
  },
  {
    id: 'intro-left-lower',
    part: 'intro',
    tone: 'primary',
    sizeTier: 'anchor',
    desktop: {
      left: '7.5%',
      bottom: '13%',
      maxWidth: '27vw',
    },
    mobile: {
      left: '7%',
      bottom: '22%',
      maxWidth: '74vw',
    },
    scrollRange: {
      enterStart: 0,
      enterEnd: 0,
      exitStart: 0.16,
      exitEnd: 0.52,
      scrollDrift: { x: -24, y: -28 },
    },
    pointerDepth: { x: -5, y: 4 },
    initialDelayMs: 4100,
    intervalMs: 6100,
    beats: [
      {
        lines: ['we discover people and decode', 'their creative languages.'],
        hoverWhisper: '[mapping how people think, create, and express.]',
        durationMs: 5600,
      },
      {
        lines: ['connecting perspectives that', 'wouldn’t usually meet.'],
        hoverWhisper: '[unconventional combinations of talent.]',
        durationMs: 5900,
      },
      {
        lines: ['different minds.', 'different disciplines.'],
        hoverWhisper: '[unconventional combinations.]',
        durationMs: 5700,
      },
      {
        lines: ['cultural projects', 'and commercial work.'],
        hoverWhisper: '[built from unexpected connections.]',
        durationMs: 5400,
      },
    ],
  },
  {
    id: 'intro-right-anchor',
    part: 'intro',
    tone: 'primary',
    sizeTier: 'anchor',
    desktop: {
      right: '7.5%',
      bottom: '11%',
      width: 'clamp(210px, 18vw, 270px)',
      maxWidth: '25vw',
    },
    mobile: {
      right: '7%',
      bottom: '8.5%',
      width: '56vw',
      maxWidth: '58vw',
    },
    scrollRange: {
      enterStart: 0,
      enterEnd: 0,
      exitStart: 0.22,
      exitEnd: 0.58,
      scrollDrift: { x: 20, y: -24 },
    },
    pointerDepth: { x: 4, y: -4 },
    initialDelayMs: 5700,
    intervalMs: 7800,
    beats: [
      {
        lines: ['creative intelligence.', '[multidisciplinary studio]'],
        hoverWhisper: '[discovering people across disciplines.]',
        durationMs: 7800,
      },
      {
        lines: ['unconventional', '[combinations of talent]'],
        hoverWhisper: '[mapping how minds create and express.]',
        durationMs: 7600,
      },
      {
        lines: ['cultural & commercial', '[built together]'],
        durationMs: 7600,
      },
    ],
  },
  {
    id: 'intro-upper-whisper',
    part: 'intro',
    tone: 'whisper',
    sizeTier: 'whisper',
    desktop: {
      left: '9.5%',
      top: '15%',
      maxWidth: '25vw',
    },
    mobile: {
      left: '7%',
      top: '9%',
      maxWidth: '72vw',
    },
    scrollRange: {
      enterStart: 0,
      enterEnd: 0,
      exitStart: 0.08,
      exitEnd: 0.42,
      scrollDrift: { x: -16, y: -36 },
    },
    pointerDepth: { x: -4, y: -5 },
    initialDelayMs: 3400,
    intervalMs: 5500,
    beats: [
      {
        lines: ['we map the ways people', 'think, create, and express.'],
        durationMs: 5500,
      },
      {
        lines: ['human capability has', 'no fixed boundaries.'],
        hoverWhisper: '[bringing unusual talent combinations together.]',
        desktopOffset: { x: 28, y: 18 },
        mobileOffset: { x: 0, y: 6 },
        durationMs: 5800,
      },
      {
        lines: ['original cultural projects.', 'original commercial work.'],
        desktopOffset: { x: 12, y: -6 },
        mobileOffset: { x: 0, y: 0 },
        durationMs: 5200,
      },
    ],
  },
];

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
      enterStart: 0.44,
      enterEnd: 0.84,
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
      enterStart: 0.5,
      enterEnd: 0.88,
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
      enterStart: 0.54,
      enterEnd: 0.92,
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
