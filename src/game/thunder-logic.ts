// Old Thunder's set piece in numbers: the ring of stone teeth he throws up,
// and riding him by the rope that hangs on his horn. No three.js, no DOM.

/** Shares of his health: the teeth come up; his head comes down to be roped; where each stone he is ridden into leaves him; the last blow. */
export const THUNDER_AT = { teeth: 0.6, draws: [0.5, 0.4], bows: 0.3, crash: [0.21, 0.12, 0.04], last: 0.04 } as const;

export const TEETH = {
  /** Middle of the level of his meadow, how far out they stand and how many, how tall and how thick (m). */
  x: 346, z: 411, out: 14, n: 8, tall: 8.6, thick: 2.1,
  /** This many he may break by himself, coming at the drifter under the ground: three more are for the ride. */
  own: 3,
} as const;

/** Where tooth `i` stands: not quite in step, as nothing out of the ground is. */
export function toothAt(i: number): { x: number; z: number; turn: number; size: number } {
  const a = (i / TEETH.n) * Math.PI * 2 + 0.16 * Math.sin(i * 7.3);
  const r = TEETH.out + 1.1 * Math.sin(i * 4.1);
  return { x: TEETH.x + Math.sin(a) * r, z: TEETH.z + Math.cos(a) * r, turn: a + 0.4 * Math.sin(i * 2.9), size: 0.74 + 0.4 * Math.abs(Math.sin(i * 5.7)) };
}

/** Seconds into the turn at which tooth `i` breaks the ground, and how far out it is (0..1, over by a little and back) `t` seconds in. */
export const cameUp = (i: number): number => 1.6 + (i % TEETH.n) * 0.17;
export function risen(i: number, t: number): number {
  const u = Math.max(0, Math.min(1, (t - cameUp(i)) / 0.34));
  return u >= 1 ? 1 : 1.09 * (1 - (1 - u) ** 3) - 0.09 * u;
}

export const RIDE = {
  /** Seconds his head is down, the seconds before it is again if nobody took it, and how near the rope reaches. */
  bow: 7, again: 6, reach: 30,
  /** How fast he runs, turns by the reins and turns by himself towards a stone (rad/s); seconds till he throws a rider who finds none. */
  speed: 11.5, turn: 1.75, help: 1.1, long: 15,
  /** He is turned back this far from the middle, m, and strikes a tooth this near. */
  edge: 18, hits: 3.6,
  /** Seconds he is stunned on a stone before he runs on. */
  stun: 0.85,
} as const;

/** He opens his mouth and the meadow goes into it: seconds before it pulls, and in all; how fast it pulls (m/s), how near is in it, and how many balls down his throat stop it. */
export const DRAW = { warns: 1.4, long: 5.4, pull: 4.6, bites: 3.8, balls: 3, again: 6 } as const;

/** The drifter without a gun. */
export const HUNT = {
  /** Seconds before his first pass and between two; of those, how many the line of it is seen; and lying dazed at a stone. */
  first: 2.4, waits: 2.1, warns: 1.25, dazed: 3.2,
  /** How fast he comes and how wide he is; how many stones he leaves standing. */
  speed: 15, wide: 2.3, leaves: 4,
  /** How near the gun they are when he throws it on, and when they have it; and the most seconds they are left without. */
  snatch: 4.5, takes: 1.7, most: 40,
} as const;

/** Is one of the stones between them and his mouth, near enough to them to hold on to? */
export function sheltered(p: { x: number; z: number }, maw: { x: number; z: number }, teeth: readonly { x: number; z: number; size: number; up: boolean }[]): boolean {
  const [dx, dz] = [maw.x - p.x, maw.z - p.z];
  const long = Math.hypot(dx, dz) || 1;
  return teeth.some((k) => {
    if (!k.up) return false;
    const on = ((k.x - p.x) * dx + (k.z - p.z) * dz) / long;
    const off = Math.abs((k.x - p.x) * dz - (k.z - p.z) * dx) / long;
    return on > 0 && on < Math.min(long, 9) && off < TEETH.thick * k.size + 0.4;
  });
}

/** Where the gun comes down: across the ring from them, in the open, `n` a different side each time. */
export function gunSpot(x: number, z: number, teeth: readonly { x: number; z: number; up: boolean }[], n: number): { x: number; z: number } {
  const a = Math.atan2(TEETH.x - x, TEETH.z - z) + (n ? 0.55 : -0.35);
  let best: { x: number; z: number } = { x: TEETH.x, z: TEETH.z };
  let clear = -1;
  for (let i = 0; i < 7; i++) {
    const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.24;
    const at = { x: TEETH.x + Math.sin(b) * 9.4, z: TEETH.z + Math.cos(b) * 9.4 };
    const room = Math.min(4, ...teeth.filter((k) => k.up).map((k) => Math.hypot(k.x - at.x, k.z - at.z)));
    if (room > clear + 0.2) [best, clear] = [at, room];
  }
  return best;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** How much of the reins the rider has, by the seconds since the last stone: nearly all, and then less and less, till he finds one by himself. */
export const holds = (t: number): number => Math.max(0.1, Math.min(1, 1.6 - t / 8));

/**
 * His heading a moment on. `stick` -1..1 is to the player's left or right; the nearest stone in front draws him a
 * little (somebody new on a phone hits one in a few seconds; steering hits it sooner); past the edge he comes round.
 */
export function rein(o: { x: number; z: number; yaw: number; stick: number; dt: number; teeth: readonly { x: number; z: number }[] }): number {
  let turn = -o.stick * RIDE.turn;
  const out = Math.hypot(o.x - TEETH.x, o.z - TEETH.z);
  if (out > RIDE.edge) {
    const home = wrap(Math.atan2(TEETH.x - o.x, TEETH.z - o.z) - o.yaw);
    return wrap(o.yaw + Math.sign(home || 1) * Math.min(Math.abs(home), RIDE.turn * 1.6 * o.dt));
  }
  let best = Infinity;
  let toward = 0;
  for (const t of o.teeth) {
    const off = wrap(Math.atan2(t.x - o.x, t.z - o.z) - o.yaw);
    const d = Math.hypot(t.x - o.x, t.z - o.z);
    if (Math.abs(off) < 1 && d + Math.abs(off) * 8 < best) {
      best = d + Math.abs(off) * 8;
      toward = off;
    }
  }
  if (best < Infinity) turn += Math.sign(toward) * Math.min(Math.abs(toward) * 3, RIDE.help);
  return wrap(o.yaw + turn * o.dt);
}

/** The tooth he has run into, or -1. */
export function struck(x: number, z: number, teeth: readonly { x: number; z: number; up: boolean }[]): number {
  return teeth.findIndex((t) => t.up && Math.hypot(t.x - x, t.z - z) < RIDE.hits);
}
