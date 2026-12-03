// The third-person camera's rules for tight places, as numbers. The arm from
// the drifter's shoulder to the lens never ends in him: shut in by a wall, a
// wagon's canvas or a plant, it cranes up and looks down over his shoulder,
// or, with no room up either, turns along the wall to a side that has room.
// Whatever is left, he fades by how near the lens is to him, smoothly, and is
// whole or gone in a set shot (a talk). A fallen drifter is held in the middle
// of the picture from further back and above. No three.js, no DOM.

export const ARM = {
  /** The shortest arm the rig settles for when anything gives more, metres. */
  min: 2.2,
  /** A straight arm shorter than this tries craning up over the hat. */
  craneAt: 2.4,
  /** A steeper arm must buy this much more room to be worth the climb. */
  buy: 0.35,
  /** A side must give this much more than the best up or back to be turned to. */
  sideBuy: 0.5,
  /** How far round the drifter the sides are tried, radians (each way), nearer first. */
  sides: [0.75, 1.5] as readonly number[],
  /** Cranes steeper than this look nearly straight down: a side with room is better. */
  steep: 0.8,
  /** How fast the view turns toward the side with room, radians a second. */
  turnRate: 1.6,
} as const;

export interface ArmIn {
  /** The arm's full length, metres. */
  want: number;
  /** Room straight back. */
  straight: number;
  /** Room on each craned arm (a: radians up from straight). */
  cranes: readonly { a: number; free: number }[];
  /** Room on the arm with the view turned round him (`turn` -1 left, 1 right; the first crane up), nearer turns first. */
  sides: readonly { turn: -1 | 1; free: number }[];
}

export interface ArmOut {
  /** Radians up from straight back. */
  crane: number;
  /** Turn the view: -1 to the left (yaw up), 1 to the right, 0 not. */
  turn: -1 | 0 | 1;
}

/**
 * Where the arm goes. Straight back while that leaves a comfortable arm;
 * else the crane that buys real room, while it is not steep; else a turn of
 * the view along the wall toward a side that has room (a wagon or a tree at
 * his back); else a steep crane that has room. When nothing gives a
 * comfortable arm (under `ARM.min`), the highest crane that loses nothing:
 * the eye up over his shoulder looking down sees him whole, where one level
 * with his hat sees the back of it.
 */
export function armPlan(i: ArmIn): ArmOut {
  const reach = (f: number) => Math.min(f, i.want);
  const straight = reach(i.straight);
  if (straight >= Math.min(i.want, ARM.craneAt)) return { crane: 0, turn: 0 };
  let best = straight;
  let crane = 0;
  /** The best of the cranes that are not steep. */
  let low = 0;
  for (const c of i.cranes) {
    if (reach(c.free) > best + ARM.buy) {
      best = reach(c.free);
      crane = c.a;
      if (c.a <= ARM.steep) low = c.a;
    }
  }
  if (best >= ARM.min && crane <= ARM.steep) return { crane, turn: 0 };
  for (const sd of i.sides) if (reach(sd.free) >= ARM.min && reach(sd.free) > straight + ARM.sideBuy) return { crane: low, turn: sd.turn };
  if (best >= ARM.min) return { crane, turn: 0 };
  // short whatever way: up over the shoulder as far as costs nothing
  for (const c of i.cranes) if (c.a > crane && reach(c.free) >= best - 0.05) crane = c.a;
  return { crane, turn: 0 };
}

/** How tight the shot is, 0..1: 1 with the arm craned or a short arm, 0 at a comfortable length. */
export function tightness(crane: number, boom: number): number {
  const c = Math.min(1, crane / 0.45);
  const b = Math.min(1, Math.max(0, (2.6 - boom) / 1.0));
  return Math.max(c, b);
}

/**
 * The look's pitch with the drifter kept in the picture: `elev` is how far
 * above level his middle is seen from the lens (radians), `halfV` half the
 * vertical field of view. He may sit at most `below` of half the frame under
 * its middle (the hotbar and the thumbs have the bottom of the screen) and
 * `above` over it.
 */
export function keepPitch(pitch: number, elev: number, halfV: number, below = 0.4, above = 0.55): number {
  return Math.min(Math.max(pitch, elev - above * halfV), elev + below * halfV);
}

/** The drifter's opacity by how far the lens is from his body's surface, metres. */
export const FADE = { gone: 0.35, whole: 0.65 } as const;
export function heroAlpha(dist: number, shot = false): number {
  // in a set shot he is whole or gone: never a ghost in a talk
  if (shot) return dist < FADE.whole ? 0 : 1;
  const t = Math.min(1, Math.max(0, (dist - FADE.gone) / (FADE.whole - FADE.gone)));
  return t * t * (3 - 2 * t);
}

/** Distance from a point to a segment (a body's axis), metres. */
export function segDist(px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const l2 = dx * dx + dy * dy + dz * dz;
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t, pz - az - dz * t);
}

/**
 * The fallen drifter's shot: from up and back, looking down on the body in
 * the middle of the picture. Its weight over the live camera's, 0..1, by
 * seconds since he fell (eased in over `DEATH.ease`).
 */
export const DEATH = {
  /** The arm's length, metres (a tall screen backs off further). */
  len: 5.4,
  lenPortrait: 6.6,
  /** Radians the arm rises above level, tried in turn while one has room. */
  els: [0.62, 0.95, 1.25] as readonly number[],
  ease: 1.1,
} as const;

export function deathWeight(t: number): number {
  const u = Math.min(1, Math.max(0, t / DEATH.ease));
  return u * u * (3 - 2 * u);
}

/**
 * Which way a drifter who falls on a slope faces as he goes down (he falls
 * on his back): along the slope's contour, the way nearer his own heading,
 * so he lies on the ground and not into the hill (lying back up a steep
 * slope, as off the canyon rim, buried him to the hat). `gx`, `gz` the
 * ground's rise per metre east and south; on ground flatter than `flat`
 * he keeps his heading.
 */
export function lieYaw(yaw: number, gx: number, gz: number, flat = 0.25): number {
  if (Math.hypot(gx, gz) < flat) return yaw;
  const a = Math.atan2(gz, -gx);
  const d = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw));
  return Math.abs(d) <= Math.PI / 2 ? a : Math.atan2(-gz, gx);
}

/** The death arm's rise: the lowest that has room for most of its length, else the one with most room. */
export function deathEl(free: readonly number[], len: number): number {
  let best = 0;
  for (let k = 0; k < free.length; k++) {
    if (free[k]! >= len * 0.8) return DEATH.els[k]!;
    if (free[k]! > free[best]!) best = k;
  }
  return DEATH.els[best]!;
}
