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
  /** And from an arm shorter than a metre. */
  turnHurry: 4.5,
} as const;

/**
 * In a fight: an arm shorter than this share of what it wants goes through what is built, for at least this long,
 * seconds. And on a walk, when back, up and to the sides leave it less than `walk` metres, with a thumb on the
 * glass that the view may not turn against: his back to a house on a strip a metre wide, the lens sat on his hat
 * for as long as he stood there.
 */
export const THROUGH = { at: 0.7, hold: 1.2, walk: 1.8 } as const;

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

/**
 * Which shoulder the arm rises over: the one it is on, unless the other has
 * clearly more room straight back (a well or a doorpost at his elbow: the eye
 * over that shoulder starts against it and has no arm at all). `room` is the
 * straight arm's room over each shoulder, `want` its full length.
 */
export const SHOULDER = {
  /** The other shoulder must give this much more, metres, to be crossed to. */
  buy: 0.8,
  /** How fast the eye crosses, per second of the way left (three times that from a short arm). */
  rate: 5,
  /** Metres kept between the arm's root and a wall at that shoulder. */
  wall: 0.14,
  /** From a straight arm shorter than this, metres, the eye crosses at once. */
  snap: 1.2,
} as const;
export function pickShoulder(cur: -1 | 1, here: number, there: number, want: number): -1 | 1 {
  const a = Math.min(here, want);
  const b = Math.min(there, want);
  return a < Math.min(want, ARM.craneAt) && b > a + SHOULDER.buy ? (-cur as -1 | 1) : cur;
}

/**
 * Upright posts the arm meets: a porch post, a lamp post, a cactus trunk. Held
 * against every one of them the arm pumped in and out down a street; passed
 * through every one, the eye stood a hand behind a post and the post filled
 * the picture. The arm passes one that stays at least `clear` in front of the
 * lens, and stops short of a nearer one; so it is pulled in by no more than
 * `clear`, and a post in the picture is never nearer the eye than that.
 */
export const POST = {
  /** Metres between the lens and a thin thing it looks past (more on a tall screen, whose picture is narrow). */
  clear: 2.0,
  clearTall: 2.6,
  /** Added to the lens's ball when looking for thin things: one beside the line fills the picture too. */
  pad: 0.22,
} as const;
/** The arm's length given its length `arm` and where it first meets a thin thing (`at`, from the root), passing one `clear` in front of the lens. */
export function postHold(arm: number, at: number, clear: number = POST.clear): number {
  if (at >= arm) return arm;
  return arm - at >= clear ? arm : at;
}

/**
 * People near the lens or between it and the drifter: how see-through, 0..1
 * (1 whole). `lens` is how far the lens is from their body's surface, metres;
 * `across` whether the line from the lens to the drifter passes through them.
 * Half is as far as anyone goes (at less, somebody standing about by the lens
 * was a man of glass), but for one right against it, where he would be all there is.
 */
export const BODY = { gone: 0.2, half: 0.5, whole: 1.3, faint: 0.5 } as const;
export function bodyAlpha(lens: number, across: boolean): number {
  const ease = (from: number, to: number) => {
    const t = Math.min(1, Math.max(0, (lens - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  const a = BODY.faint * ease(BODY.gone, BODY.half) + (1 - BODY.faint) * ease(BODY.half, BODY.whole);
  return across ? Math.min(a, BODY.faint) : a;
}

/**
 * And in first person, with the guns out: a man at arm's length filled half
 * the picture, and one who leaned into his blow had his hat brim nearer the
 * eye than the gun in hand, a black slab up to the aim mark. Whoever is inside
 * `whole` of the eye is seen through, but not lost: he is what is being shot
 * at. Only what is against the eye itself goes altogether.
 */
export const EYE = { gone: 0.1, least: 0.5, whole: 1.1, faint: 0.42 } as const;
export function eyeAlpha(near: number): number {
  const s = (a: number, b: number): number => {
    const t = Math.min(1, Math.max(0, (near - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return near < EYE.least ? EYE.faint * s(EYE.gone, EYE.least) : EYE.faint + (1 - EYE.faint) * s(EYE.least, EYE.whole);
}

/**
 * `?aim=third`, to be picked or not: with the guns out the lens stays outside,
 * close over his right shoulder, he left of the middle and his hands above
 * the buttons. (The other way, and the one the game has without it, is through
 * his own eyes.) `side` and `arm` are metres, `lift` over his hat brim.
 */
export const OVER = { arm: 2.3, armWide: 2.5, armAim: 1.7, side: 0.4, sideWide: 0.62, lift: 0.12, rate: 9 } as const;
/** The query's `aim`: 'third', or the eyes. */
export const aimThird = (search: string): boolean => new URLSearchParams(search).get('aim') === 'third';

/**
 * How long the walking arm is on a tall phone, as a share of what is asked for:
 * he is a quarter of the picture's height (24.7%), boots 72% down. `?walk=far`,
 * to be picked or not, has him at 16% with more of the street round him,
 * the lens `farUp` metres higher so his boots are as far down.
 */
export const TALL_ARM = { near: 1.08, far: 1.71, farUp: 0.9 } as const;
export const walkFar = (search: string): boolean => new URLSearchParams(search).get('walk') === 'far';

/**
 * On a tall phone a short arm has him big and low, his hands behind the thumbs. From an arm of `from` metres down,
 * and all of it `over` metres shorter, his middle sits no lower than `below` of half the picture under its middle.
 */
export const TALL_TIGHT = { below: 0.02, from: 4.4, over: 1 } as const;
export const tallShort = (boom: number): number => Math.min(1, Math.max(0, (TALL_TIGHT.from - boom) / TALL_TIGHT.over));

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

/**
 * The nearest two segments come, metres: p0-p1 and q0-q1, each as six numbers
 * (x, y, z of one end, then the other). The line from the lens to the
 * drifter against a body's upright axis.
 */
export function segSegDist(p: readonly number[], q: readonly number[]): number {
  const ux = p[3]! - p[0]!, uy = p[4]! - p[1]!, uz = p[5]! - p[2]!;
  const vx = q[3]! - q[0]!, vy = q[4]! - q[1]!, vz = q[5]! - q[2]!;
  const wx = p[0]! - q[0]!, wy = p[1]! - q[1]!, wz = p[2]! - q[2]!;
  const a = ux * ux + uy * uy + uz * uz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vx * wx + vy * wy + vz * wz;
  const den = a * c - b * b;
  let s = den > 1e-9 ? Math.min(1, Math.max(0, (b * e - c * d) / den)) : 0;
  let t = c > 1e-9 ? (b * s + e) / c : 0;
  if (t < 0) {
    t = 0;
    s = a > 1e-9 ? Math.min(1, Math.max(0, -d / a)) : 0;
  } else if (t > 1) {
    t = 1;
    s = a > 1e-9 ? Math.min(1, Math.max(0, (b - d) / a)) : 0;
  }
  return Math.hypot(wx + ux * s - vx * t, wy + uy * s - vy * t, wz + uz * s - vz * t);
}
