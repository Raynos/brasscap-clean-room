// What a shot comes back from. The ground is felt out from where the drifter stands, in eight directions; every rock
// face found is an echo, as late as sound is slow (343 m a second, there and back), as loud as it is near and tall,
// and from its own side. On the open rim there is next to nothing; between two walls it claps; from the river it rolls.

export const DIRS = 8;
/** Steps out along each direction, m. */
const OUT = [5, 9, 14, 20, 28, 38, 50, 65, 85, 110, 140, 180, 230, 290] as const;
export const SOUND = 343;

export interface Wall {
  /** Metres to it. */
  d: number;
  /** World bearing of it: x = sin, z = cos. */
  a: number;
  /** 0..1: how much of a face it is. */
  k: number;
}
export interface Tap {
  time: number;
  gain: number;
  a: number;
}
export interface Space {
  taps: Tap[];
  /** How long the canyon goes on answering, 0..1. */
  tail: number;
}

/**
 * The rock round about. `height` is the top of the ground, `y` the drifter's feet. A face counts when it stands over
 * the head, or, on a rim, when the far side of a drop comes up again to near the drifter's own height.
 */
export function feel(height: (x: number, z: number) => number, x: number, y: number, z: number): Wall[] {
  const out: Wall[] = [];
  for (let i = 0; i < DIRS; i++) {
    const a = (i / DIRS) * Math.PI * 2;
    const [dx, dz] = [Math.sin(a), Math.cos(a)];
    let low = 0;
    let was = y;
    for (const d of OUT) {
      const h = height(x + dx * d, z + dz * d);
      if (!Number.isFinite(h)) continue;
      const over = h - y;
      const steep = h - was;
      if (over > 4 + d * 0.04 && steep > 3) {
        out.push({ d, a, k: Math.min(1, over / 30 + 0.25) });
        break;
      }
      // across a drop: the opposite wall, from its foot to our height
      if (low < -25 && steep > 14 && over > -40) {
        out.push({ d, a, k: Math.min(1, -low / 90) });
        break;
      }
      low = Math.min(low, over);
      was = h;
    }
  }
  return out;
}

/** The echoes those walls give: at most six, the strongest, never two on top of each other. */
export function echoes(walls: readonly Wall[], o: { street?: number; under?: number } = {}): Space {
  const taps: Tap[] = [];
  for (const w of walls) {
    // a shot is a great deal louder than its echo, but the ear is still ringing from it: near and far are drawn together
    taps.push({ time: (2 * w.d) / SOUND, gain: w.k * 0.75 * Math.sqrt(12 / (12 + w.d)), a: w.a });
    // the same face again, by way of the one behind the back
    const back = walls.find((v) => Math.abs(Math.cos(v.a - w.a) + 1) < 0.1);
    if (back) taps.push({ time: (2 * (w.d + back.d)) / SOUND, gain: w.k * back.k * 0.4 * Math.sqrt(12 / (12 + w.d + back.d)), a: w.a });
  }
  const street = o.street ?? 0;
  if (street > 0.05) {
    // Main Street: board fronts, a slap from each side
    taps.push({ time: 0.062, gain: 0.3 * street, a: Math.PI / 2 }, { time: 0.094, gain: 0.24 * street, a: -Math.PI / 2 });
  }
  const dry = 1 - 0.9 * (o.under ?? 0);
  taps.sort((p, q) => q.gain - p.gain);
  const keep: Tap[] = [];
  for (const t of taps) {
    if (keep.length >= 6) break;
    if (t.gain * dry < 0.03 || keep.some((u) => Math.abs(u.time - t.time) < 0.045)) continue;
    keep.push({ time: Math.min(2.9, Math.max(0.03, t.time)), gain: t.gain * dry, a: t.a });
  }
  const far = walls.filter((w) => w.d > 25).reduce((n, w) => n + w.k, 0) / DIRS;
  return { taps: keep, tail: Math.min(1, far * 1.6) * dry };
}
