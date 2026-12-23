// Quick-draw duels, the rules: who stands where, how long the stand-off
// lasts, how the gun comes up, and who shot first. Free of the renderer.

export interface DuelDef {
  id: string;
  /** Enemy def the opponent is (looks, and the real mob the draw is settled on). */
  enemy: string;
  name: string;
  /** Under the name on the title card. */
  sub: string;
  /** Where he stands, and where the challenger toes the line. */
  foe: { x: number; z: number };
  mark: { x: number; z: number };
  /** Seconds from the bell to his shot. */
  draw: number;
  /** Half-height of the kill zone on his chest, metres. */
  zone: number;
  /** False twitches before the bell. */
  feints: number;
  /** Said while the camera is on his face. */
  line: string;
  /** Said if the challenger loses. */
  gloat: string;
  /** A boss does not die of one bullet: the draw decides who starts the fight bleeding. */
  boss: boolean;
}

export const DUELS: readonly DuelDef[] = [
  {
    id: 'act_duel_dandy_jim',
    enemy: 'elite_dandy_jim',
    name: 'Dandy Jim Pettibone',
    sub: 'Sundown on Main Street',
    foe: { x: 228, z: 59 },
    mark: { x: 228, z: 72 },
    draw: 1.3,
    zone: 0.5,
    feints: 0,
    line: 'Stand where the sun can find you, friend.',
    gloat: 'Somebody sweep that up.',
    boss: false,
  },
  {
    id: 'act_duel_hanged_judge',
    enemy: 'boss_hanged_judge',
    name: 'The Hanged Judge',
    sub: 'Ten paces, the bell, the draw',
    foe: { x: 174.2, z: 279.4 },
    mark: { x: 187.2, z: 280.1 },
    draw: 1.02,
    zone: 0.42,
    feints: 1,
    line: 'The accused will rise.',
    gloat: 'Guilty.',
    boss: true,
  },
  {
    id: 'act_duel_gentleman_ash',
    enemy: 'boss_gentleman_ash',
    name: 'Gentleman Ash',
    sub: 'He has never drawn second',
    foe: { x: 228, z: 59 },
    mark: { x: 228, z: 72 },
    draw: 0.86,
    zone: 0.36,
    feints: 2,
    line: 'Shall we? After you. I insist.',
    gloat: 'A pity. You were nearly interesting.',
    boss: true,
  },
];

export const getDuel = (id: string): DuelDef | undefined => DUELS.find((d) => d.id === id);

/** Head zone: this far above the chest centre, give or take. */
export const HEAD_UP = 0.62;
export const HEAD_ZONE = 0.14;
/** The gun may wander this far sideways and still be on him. */
export const SIDE_ZONE = 0.3;

/**
 * Where the muzzle points `t` seconds after the challenger starts their draw,
 * in metres off the opponent's chest (x right, y up). It comes up from the
 * holster fast, swings past his hat, and settles: shoot as it crosses for the
 * quickest time, or wait for it to steady and hope he is slow.
 */
export function muzzleOffset(t: number, seed = 0): { x: number; y: number } {
  const w = 7.6;
  const y = -1.9 * Math.exp(-2.6 * t) * Math.cos(w * t);
  const x = 0.42 * Math.exp(-2.2 * t) * Math.sin(w * 0.63 * t + seed * 6.283);
  return { x, y };
}

/** The first duel anybody fights says how it is done, a tap at a time, and gives them this much longer to read it, s. */
export const LEARNING = 0.8;
export type Moment = 'steady' | 'draw' | 'aim';
export function lesson(at: Moment, touch: boolean): string {
  const tap = touch ? 'Tap' : 'Click';
  return at === 'steady' ? 'Wait for the bell' : at === 'draw' ? `${tap} to draw` : `${tap} again!`;
}

/**
 * The first duel anybody fights waits for each of its two taps, once: the bell has gone and nobody has drawn, or
 * the ring is on him and red. (Neither tap can be learnt from a man who shoots while it is being read.)
 */
export const WAITS = { draw: 0.55, middle: 0.6 } as const;
export function waitsForTap(t: number, drew: number, off: { x: number; y: number }, zone: number): boolean {
  if (drew < 0) return t >= WAITS.draw;
  return Math.abs(off.x) <= SIDE_ZONE && Math.abs(off.y) <= zone * WAITS.middle;
}

type Spot = { x: number; z: number };
/**
 * The street a duel needs empty, metres: this far to either side of the line of fire, and past him whatever the
 * lens sees of it on a tall phone (`spread` a metre), as far as `beyond`; and behind whoever is toeing the line.
 */
export const LINE = { side: 3, spread: 0.17, lens: 1.7, beyond: 30, behind: 5, step: 1 } as const;
/** Where somebody standing in the way of a duel goes: straight out to the side they are on. Null: they are in nobody's way. */
export function stepAside(p: Spot, def: Pick<DuelDef, 'foe' | 'mark'>, side = 0): Spot | null {
  const dx = def.foe.x - def.mark.x;
  const dz = def.foe.z - def.mark.z;
  const len = Math.hypot(dx, dz);
  const ux = dx / len;
  const uz = dz / len;
  const along = (p.x - def.mark.x) * ux + (p.z - def.mark.z) * uz;
  const lat = (p.z - def.mark.z) * ux - (p.x - def.mark.x) * uz;
  if (along < -LINE.behind || along > len + LINE.beyond) return null;
  const half = Math.max(LINE.side, (along + LINE.lens) * LINE.spread + 0.5);
  if (Math.abs(lat) >= half) return null;
  const to = (side || (lat < 0 ? -1 : 1)) * (half + LINE.step);
  return { x: p.x - uz * (to - lat), z: p.z + ux * (to - lat) };
}

/** The mare is kept this far from where the lens and the drifter are when it is over, metres (her head was a third of the picture). */
export const MARE = { clear: 8, lens: 5 } as const;
/** The street's side of the hitching rails on Main Street (world/places/brasscap.ts). */
const RAILS: readonly (Spot & { yaw: number })[] = [
  ...[56, 79, 107].map((z) => ({ x: 222.9, z, yaw: Math.PI })),
  ...[72, 78.5, 97].map((z) => ({ x: 233.1, z, yaw: Math.PI })),
];
/** Is she in the way where she is? */
export function mareInWay(p: Spot, def: Pick<DuelDef, 'foe' | 'mark'>): boolean {
  const dx = def.foe.x - def.mark.x;
  const dz = def.foe.z - def.mark.z;
  const len = Math.hypot(dx, dz);
  const back = Math.max(0, Math.min(MARE.lens, -((p.x - def.mark.x) * dx + (p.z - def.mark.z) * dz) / len));
  return Math.hypot(p.x - def.mark.x + (dx / len) * back, p.z - def.mark.z + (dz / len) * back) < MARE.clear || !!stepAside(p, def);
}
/** Where she may wait for a duel, nearest first: at a rail if there is one, else off to the side. */
export function mareWaits(def: Pick<DuelDef, 'foe' | 'mark'>): (Spot & { yaw: number })[] {
  const m = def.mark;
  const yaw = Math.atan2(def.foe.x - m.x, def.foe.z - m.z);
  const near = (s: Spot) => Math.hypot(s.x - m.x, s.z - m.z);
  const out = RAILS.filter((s) => near(s) < 40);
  for (const r of [9.5, 12, 15]) for (const a of [1.75, -1.75, 2.2, -2.2, 1.3, -1.3]) out.push({ x: m.x + Math.sin(yaw + a) * r, z: m.z + Math.cos(yaw + a) * r, yaw });
  const rail = (s: Spot) => (RAILS.includes(s as (typeof RAILS)[number]) ? 0 : 100);
  return out.filter((s) => !mareInWay(s, def)).sort((a, b) => near(a) + rail(a) - near(b) - rail(b));
}

export type Shot = 'miss' | 'body' | 'head';

export function judgeShot(off: { x: number; y: number }, zone: number): Shot {
  if (Math.abs(off.x) > SIDE_ZONE) return 'miss';
  if (Math.abs(off.y - HEAD_UP) <= HEAD_ZONE) return 'head';
  return Math.abs(off.y) <= zone ? 'body' : 'miss';
}

/** When the bell goes, seconds into the stand-off; and when he twitches before it. */
export function standoff(def: DuelDef, rand: () => number): { bell: number; feints: number[] } {
  const bell = 2.2 + rand() * 2.6 + def.feints * 0.9;
  const feints: number[] = [];
  for (let i = 0; i < def.feints; i++) feints.push(0.9 + ((i + 0.3 + rand() * 0.5) / (def.feints + 0.4)) * (bell - 1.6));
  return { bell, feints };
}

/** Seconds after the bell at which the muzzle first crosses into the kill zone for an instant draw. */
export function firstCrossing(zone: number): number {
  for (let t = 0; t < 2; t += 0.002) if (judgeShot({ x: 0, y: muzzleOffset(t).y }, zone) !== 'miss') return t;
  return Infinity;
}
