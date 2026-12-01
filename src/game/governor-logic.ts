// The frame-rate governor, as rules. A phone that cannot hold the frame rate
// at full sharpness gets a slightly softer picture rather than a slow one:
// the render scale steps down when frames run long for a while, and climbs
// back, more carefully, when there is room. No three.js, no DOM.

export const GOV = {
  /** Seconds of frames judged at a time. */
  window: 1.5,
  /** Mean frame, ms: over this is too slow (under ~46 fps), under that is room to spare. */
  slow: 21.5,
  fast: 12.5,
  /** Windows in a row before acting: quick to protect the frame rate, slow to spend it again. */
  slowRuns: 2,
  fastRuns: 8,
  step: 0.1,
  min: 0.6,
  max: 1,
} as const;

export interface GovState {
  scale: number;
  slow: number;
  fast: number;
}

export const govStart = (): GovState => ({ scale: GOV.max, slow: 0, fast: 0 });

/** One window's mean frame time in; the state after it. The scale changes only when a run completes. */
export function govern(s: GovState, meanMs: number): GovState {
  let { scale, slow, fast } = s;
  if (meanMs > GOV.slow) {
    slow++;
    fast = 0;
  } else if (meanMs < GOV.fast) {
    fast++;
    slow = 0;
  } else {
    slow = 0;
    fast = 0;
  }
  if (slow >= GOV.slowRuns && scale > GOV.min) {
    scale = Math.max(GOV.min, Math.round((scale - GOV.step) * 100) / 100);
    slow = 0;
  } else if (fast >= GOV.fastRuns && scale < GOV.max) {
    scale = Math.min(GOV.max, Math.round((scale + GOV.step) * 100) / 100);
    fast = 0;
  }
  return { scale, slow, fast };
}
