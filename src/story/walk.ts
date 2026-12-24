// Somebody walks with you (quest 2: Amos, home by the rim). They keep a step or
// two ahead on a way laid out for them, at the pace you keep, and wait facing
// you if you stray. Where they are follows from where you are, so nothing about
// it is saved: opened again half way, they are beside you.
/** A place on the ground. */
export interface P2 {
  x: number;
  z: number;
}

/** From Hester's yard, out by the end of her fence and along the edge to the rim above the Long Drop (checked against the baked ground: walk.test.ts). */
export const HOME_BY_THE_RIM: readonly P2[] = [
  { x: 147.5, z: 73.5 }, { x: 148, z: 81 }, { x: 145, z: 84 }, { x: 138, z: 88 }, { x: 136, z: 90 }, { x: 139, z: 93 }, { x: 184, z: 135 }, { x: 196, z: 138 }, { x: 244, z: 153 },
];
/** How far along each of his lines is said (m), as `script:home:<n>`. */
export const SAID_AT = [26, 70, 112] as const;

/** Metres ahead of you, at your pace. */
const AHEAD = 2.5;
/** And as far as this at a stroll of their own while you stand: they lead. (They stopped at 2.5 m and faced you, and whoever followed them stopped as well: there you both stood. And so you did at the end of Hester's fence, where the way doubles back and seven metres on along it is four off: so it is seven as the crow flies, too.) */
export const LEAD = 7;
/** Further off than this from them, you have strayed: they stand and wait. */
export const STRAY = 16;
/** Lost to sight, they catch up where nobody sees it. */
const LOST = 45;
export const TOP = 6.2;
const STROLL = 1.9;

export interface Walk {
  way: readonly P2[];
  /** Metres along it. */
  s: number;
  speed: number;
  waited: boolean;
}

export function length(way: readonly P2[]): number {
  let n = 0;
  for (let i = 1; i < way.length; i++) n += Math.hypot(way[i]!.x - way[i - 1]!.x, way[i]!.z - way[i - 1]!.z);
  return n;
}

export function pointAt(way: readonly P2[], s: number): { x: number; z: number; yaw: number } {
  let left = Math.max(0, s);
  for (let i = 1; ; i++) {
    const [a, b] = [way[i - 1]!, way[i]!];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= L || i === way.length - 1) {
      const u = Math.min(1, left / L);
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    left -= L;
  }
}

/** Whether somebody stands where the way ends: what the walk was for may begin (not where it set out from). */
export function atEnd(way: readonly P2[], p: P2): boolean {
  const e = way.at(-1)!;
  return Math.hypot(p.x - e.x, p.z - e.z) < 5;
}

/** The nearest place on the way to somebody: how far along, and how far off it. */
export function nearestOn(way: readonly P2[], p: P2): { s: number; off: number } {
  let best = { s: 0, off: Infinity };
  let from = 0;
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1]!, way[i]!];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const L = Math.hypot(dx, dz);
    const u = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (L * L)));
    const off = Math.hypot(p.x - a.x - dx * u, p.z - a.z - dz * u);
    if (off < best.off) best = { s: from + u * L, off };
    from += L;
  }
  return best;
}

export function startWalk(way: readonly P2[], you: P2): Walk {
  const n = nearestOn(way, you);
  // (a save opened on the way, or at the end of it)
  return { way, s: n.off < 25 && n.s > 15 ? Math.max(0, n.s - 2) : 0, speed: 0, waited: false };
}

export interface Step {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  /** They have just stopped to wait for you. */
  waits: boolean;
}

/** One frame of it. `unseen`: they are out of your sight. */
export function stepWalk(w: Walk, you: P2, dt: number, unseen: boolean): Step {
  const end = length(w.way);
  const n = nearestOn(w.way, you);
  let at = pointAt(w.way, w.s);
  let gap = Math.hypot(you.x - at.x, you.z - at.z);
  if (gap > LOST && unseen && n.s > w.s) {
    w.s = Math.max(w.s, n.s - 12);
    at = pointAt(w.way, w.s);
    gap = Math.hypot(you.x - at.x, you.z - at.z);
  }
  const ahead = n.s - w.s;
  // you are behind them, or well off the way: they wait (what is left of the way is never walked alone)
  const stray = gap > STRAY && ahead < 4;
  const go = stray || w.s >= end ? 0 : Math.min(TOP, Math.max(0, (ahead + AHEAD) * 1.4));
  const want = go > 0.5 || (!stray && w.s < end && (ahead > -LEAD || gap < LEAD)) ? Math.max(STROLL, go) : 0;
  w.speed += (want - w.speed) * Math.min(1, dt * 4);
  // (only as he comes to a stand: setting off, one frame's worth of a stroll is less than this at 60 frames a second, and he never did)
  if (want === 0 && w.speed < 0.15) w.speed = 0;
  w.s = Math.min(end, w.s + w.speed * dt);
  const waits = stray && !w.waited;
  if (stray) w.waited = true;
  const p = pointAt(w.way, w.s);
  const yaw = w.speed > 0 ? p.yaw : Math.atan2(you.x - p.x, you.z - p.z);
  return { x: p.x, z: p.z, yaw, speed: w.s >= end ? 0 : w.speed, waits };
}
