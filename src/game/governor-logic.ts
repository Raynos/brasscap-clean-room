// The frame-rate governor, as rules. A machine that cannot hold the frame rate
// at full sharpness gets a slightly softer picture rather than a slow one: the
// render scale steps down when frames run long for a while, and climbs back,
// more carefully. It wants the screen's own rate, or 75 a second where the screen
// is faster: past that, sharpness is worth more. A softer picture only helps where
// the graphics chip is behind, so it steps down only then, and takes a step back
// that turned out to gain nothing. No three.js, no DOM.

/** What a kind of machine may give up. */
export interface Room {
  /** Shares of the full size, sharpest first. */
  scales: readonly number[];
  /** The softest (which of `scales`) for a frame rate that is not good enough but not poor. */
  mild: number;
}
/** A phone's whole picture is drawn smaller. */
export const PHONE: Room = { scales: [1, 0.9, 0.8, 0.7, 0.6], mild: 2 };
/** At a desk only the scene is, and rebuilt at the window's size (base/upscale.ts). */
export const DESK: Room = { scales: [1, 0.85, 0.72], mild: 1 };

export const GOV = {
  /** Seconds of frames judged at a time. */
  window: 1.5,
  /**
   * The longest frame that is still good enough, ms, however fast the screen: 75 a second. Sharp at 90
   * is worth more than soft at 120, so a fast screen's own rate is not chased.
   */
  fine: 1000 / 75,
  /** Typical frame, in frames of the screen, over which it is too slow. */
  over: 1.1,
  /** Typical frame, ms, over which every step is worth it (under some 54 a second). */
  poor: 18.5,
  /** The page's own work, as a share of the frame, over which the script is what is behind. */
  script: 0.7,
  /** Windows in a row before stepping down. */
  slowRuns: 2,
  /** A step down must take this share off the frame to have been worth it. */
  gain: 0.05,
  /** Windows without a step after steps that did nothing (a minute); twice as many after each such. */
  barred: 40,
  barredMost: 640,
  /**
   * Good windows before a try sharper. A screen's frames come no faster than it shows them, so they
   * never say there is room to spare: it has to be tried. Twice as many after each try that failed.
   */
  wait: 12,
  waitMost: 320,
  /** Slow within this many windows of a try: the try did it. */
  trial: 6,
} as const;

export interface GovState {
  /** Which of the room's scales. */
  at: number;
  slow: number;
  good: number;
  wait: number;
  barred: number;
  /** How long the next such rest is. */
  bar: number;
  /** Windows since a step sharper that is still on trial; -1: none. */
  tried: number;
  /** Where a run of steps down that has shown no gain yet began, and its frame then. */
  from: { at: number; ms: number } | null;
}

/** `scale`: what the page starts at (less after the graphics chip was taken away). */
export const govStart = (room: Room, scale = 1): GovState => {
  const i = room.scales.findIndex((s) => s <= scale + 1e-6);
  return { at: i < 0 ? room.scales.length - 1 : i, slow: 0, good: 0, wait: GOV.wait, barred: 0, bar: GOV.barred, tried: -1, from: null };
};

/** One window: its typical frame and the page's own work in one, and the screen's own frame, ms. */
export interface Window {
  ms: number;
  script: number;
  screen: number;
}

/** One window in; the state after it. */
export function govern(s: GovState, { ms, script, screen }: Window, room: Room): GovState {
  const enough = Math.max(GOV.fine, screen * GOV.over);
  const n: GovState = { ...s, barred: Math.max(0, s.barred - 1), tried: s.tried < 0 || s.tried >= GOV.trial ? -1 : s.tried + 1 };
  if (ms <= enough) {
    n.from = null;
    n.slow = 0;
    n.good++;
    return n.at > 0 && n.good >= n.wait ? { ...n, at: n.at - 1, good: 0, tried: 0 } : n;
  }
  n.good = 0;
  if (n.from && ms <= n.from.ms * (1 - GOV.gain)) {
    n.from = null; // (it helped)
    n.bar = GOV.barred;
  }
  if (script >= ms * GOV.script) {
    // the script is behind: nothing given up here would come back as speed, nor is any of it needed
    n.slow = 0;
    if (n.from) return { ...n, at: n.from.at, from: null, barred: n.bar, bar: Math.min(GOV.barredMost, n.bar * 2) };
    return n;
  }
  if (n.barred || ++n.slow < GOV.slowRuns) return n;
  n.slow = 0;
  if (n.tried >= 0) return { ...n, at: n.at + 1, tried: -1, wait: Math.min(GOV.waitMost, n.wait * 2) };
  if (n.at < (ms > GOV.poor ? room.scales.length - 1 : room.mild)) return { ...n, at: n.at + 1, from: n.from ?? { at: n.at, ms } };
  return n.from ? { ...n, at: n.from.at, from: null, barred: n.bar, bar: Math.min(GOV.barredMost, n.bar * 2) } : n;
}

/** The typical one of a window: the mean without the longest tenth, so a hitch does not count as slowness. */
export function typical(all: readonly number[]): number {
  const s = [...all].sort((a, b) => a - b);
  const n = Math.max(1, Math.floor(s.length * 0.9));
  return s.slice(0, n).reduce((a, b) => a + b, 0) / n;
}

/**
 * The screen's own frame, ms, from the gaps between its frames' times: they are
 * whole numbers of it, so it is the shortest that comes more than once in a while.
 */
export function screenFrame(gaps: readonly number[]): number {
  const s = gaps.filter((g) => g > 3).sort((a, b) => a - b);
  return s[Math.floor(s.length * 0.05)] ?? 1000 / 60;
}

const PLAYERS = ['ride', 'drifter', 'back', 'touch'];
/**
 * Whether an address is a player's (or, with `gov`, a test of the governor's): a tool's pictures must
 * not depend on how busy the machine taking them is.
 */
export const isPlayers = (search: string): boolean => {
  const keys = [...new URLSearchParams(search).keys()];
  return keys.includes('gov') || keys.every((k) => PLAYERS.includes(k));
};
