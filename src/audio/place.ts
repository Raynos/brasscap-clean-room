// What a place sounds like: from where the drifter stands and what the weather does, how much of each bed is heard.
// Pure, so that it can be tested for every named place on the map.
import type { Ambience } from './types';

export interface Where {
  /** Height of the feet, m. The canyon floor is near 20, the mesa top 250, the high rim 370 to 500. */
  y: number;
  /** Rock over the head: height of the ground above, less the feet. */
  overhead: number;
  /** Was it a mine a moment ago (so that a low roof does not flicker)? */
  under: boolean;
  /** Metres to the middle of Main Street, on its own level; Infinity elsewhere. */
  town: number;
  /** Metres to the nearest water, straight through the air. */
  river: number;
  /** Metres to the mission's yard, on its own level; Infinity elsewhere. */
  mission: number;
  /** 0..1 */
  dust: number;
  rain: number;
  /** On the train, how fast, m/s; 0 when not. */
  train: number;
  /** 0..1: something is about that birds do not like. */
  hush: number;
}

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** 0 at `a`, 1 at `b`, either way round. */
export const ramp = (v: number, a: number, b: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function isUnder(overhead: number, was: boolean): boolean {
  return overhead > 12 || (was && overhead > 6);
}

export function soundscape(w: Where): Ambience {
  const in_ = w.under ? 1 : 0;
  const out = 1 - in_;
  const storm = clamp(w.dust) * (in_ ? 0.25 : 1);
  const rain = clamp(w.rain) * (in_ ? 0.15 : 1);
  const calm = 1 - Math.max(storm, rain);
  // a train makes its own wind (train.ts)
  const still = 1 - 0.7 * ramp(w.train, 3, 10);
  const town = ramp(w.town, 95, 38) * out;
  return {
    // more of it the higher, most on the bare rim over the mesa
    wind: in_ ? 0.03 : clamp(0.14 + 0.34 * ramp(w.y, 60, 255) + 0.4 * ramp(w.y, 262, 400)) * (1 - 0.35 * town) * still,
    // (this and the water a little under the canyon's recorded tune: tools/audio/even.ts)
    canyon: 0.84 * ramp(w.y, 225, 90) * out * still,
    // (under the mine's own music, not over it: tools/audio/even.ts)
    cave: in_ ? 0.72 * clamp((w.overhead - 4) / 12, 0.5, 1) : 0,
    storm,
    rain,
    town: town * (1 - 0.6 * storm),
    // the water, before it is near enough to be a sound with a place of its own
    river: 0.84 * ramp(w.river, 270, 70) * ramp(w.river, 22, 60) * out * still,
    mission: ramp(w.mission, 60, 22) * out,
    birds: out * calm * (1 - 0.8 * town) * (0.45 + 0.55 * ramp(w.y, 120, 235)) * (1 - ramp(w.y, 330, 460) * 0.7) * still * (1 - clamp(w.hush)),
    insects: out * calm * (1 - 0.6 * town) * (1 - ramp(w.y, 300, 400)) * still * (1 - clamp(w.hush)),
  };
}

/** Something hostile, and how far off. `aware`: it has seen you (then it is a fight, and the birds have long gone). */
export interface Threat {
  d: number;
  aware: boolean;
}

/** How quiet the birds have gone: they know before you do. Wide of any enemy's eyes, narrow of the next field. */
export function hushOf(threats: readonly Threat[], sinceShot: number): number {
  let h = ramp(sinceShot, 14, 5);
  for (const t of threats) h = Math.max(h, t.aware ? 1 : ramp(t.d, 72, 50));
  return h;
}
