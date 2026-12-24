// One thing of their own for each of the fifteen who answer, out of their line in
// the book (roster.ts): what their hands and eyes do from before they are called
// until they have said it. Everybody else, and they after it, only stand.
import * as THREE from 'three';
import { MOODS } from '../../chars/folk/face';
import { clearHands } from '../../chars/folk/hands';
import { B } from '../../chars/skeleton';
import type { Actor } from '../actors';
import { fromChest, handTo, lastWord } from './pose';

type P3 = readonly [number, number, number];

export interface Manner {
  /** Where a hand is, from the chest: + is to their left, up, and before them. */
  l?: P3;
  r?: P3;
  /** What it does there: round and round, along the fingers, a wipe across. */
  move?: 'rub' | 'count' | 'fiddle' | 'wipe' | 'pat';
  /** The head: to their left, and up; until they lift it to answer. */
  look?: readonly [number, number];
  mood?: Record<string, number>;
  /** The hat comes off (chars/countActing.ts). */
  hat?: 'hat_off' | 'hat_off_slow' | 'hat_off_heart' | 'hat_off_side';
  /** It stays there after they have answered. */
  keeps?: boolean;
  /** Where a hand is when it has nothing to do, for who has a neighbour so close that at the side it would be in them. */
  idle?: Partial<Record<'L' | 'R', P3>>;
}

const sad = { ...MOODS.sad! };
/** What is in a face when it says it, eyes open to the lens; and it stays there a while. */
const SAYS = {
  proud: { wide: 0.12, browOutL: 0.25, browOutR: 0.25, press: 0.1, smileL: 0.1, smileR: 0.1 },
  tired: { wide: 0.06, browUp: 0.35, frown: 0.12 },
  tears: { wide: 0.12, browUp: 0.75, frown: 0.3, press: 0.22 },
  glad: { wide: 0.08, browUp: 0.25, smileL: 0.45, smileR: 0.4 },
} as const satisfies Record<string, Record<string, number>>;
/** Whose is which. */
const FACE: Readonly<Record<string, keyof typeof SAYS>> = {
  'Nettie Boone': 'proud', 'Lupe Arriaga': 'tears', 'Josiah Pell': 'proud', 'Ruth Ann Tully': 'tired', 'Mateo Vega': 'glad', 'Wen Li': 'proud', 'Patrick Shea': 'tired',
  'Clara Voss': 'tears', 'Annie Mackay': 'glad', 'Big Otto Kranz': 'glad', 'Kit Yarrow': 'tears', 'Wilhelmina Fry': 'proud', 'Old Pete Lasker': 'tired', 'Bridget Noonan': 'glad', 'Will Sorley': 'tears',
};
/** What is in somebody's face `said` seconds after their answer. */
export function faceOf(name: string, said: number): Record<string, number> {
  if (said < -0.55) return MANNERS[name]?.mood ?? {};
  const f = SAYS[FACE[name] ?? 'tired'];
  if (said > 0.75) return f;
  return { ...f, jaw: 0.24 * Math.max(0, 1 - Math.abs(said - 0.32) / 0.3) };
}
export const MANNERS: Readonly<Record<string, Manner>> = {
  // (the lye is still on them)
  'Nettie Boone': { l: [0.05, -0.3, 0.27], r: [-0.04, -0.28, 0.3], move: 'rub', look: [0, -0.32], mood: MOODS.hard, idle: { L: [0.045, -0.37, 0.24], R: [-0.03, -0.355, 0.27] } },
  // (there are forty-one names in that hem)
  'Lupe Arriaga': { r: [-0.23, -0.5, 0.17], move: 'count', look: [-0.35, -0.42], mood: sad, keeps: true, idle: { L: [0.03, -0.33, 0.2] } },
  'Josiah Pell': { hat: 'hat_off_heart', idle: { R: [-0.045, -0.37, 0.25] } },
  // (a look for whoever stands next to her; as close as they stand, a hand held out to them was in them)
  'Ruth Ann Tully': { l: [0.05, -0.3, 0.27], move: 'pat', look: [0.5, 0.05], mood: MOODS.warm, keeps: true, idle: { L: [0.05, -0.33, 0.25] } },
  'Mateo Vega': { hat: 'hat_off_slow', mood: MOODS.wry, idle: { R: [-0.045, -0.37, 0.27] } },
  // (hands behind the back: folded before them, their arms went through Mateo's)
  'Wen Li': { l: [0.16, -0.42, -0.12], r: [-0.16, -0.42, -0.12], look: [0, 0.03], keeps: true },
  // (four digs, and this was the worst)
  'Patrick Shea': { r: [-0.02, 0.4, 0.17], move: 'wipe', look: [0, -0.15], mood: MOODS.hard },
  'Clara Voss': { l: [0.03, -0.36, 0.23], r: [-0.03, -0.36, 0.24], look: [0.15, -0.5], mood: { ...sad, press: 0.4 }, keeps: true },
  // (they took the fiddle)
  'Annie Mackay': { l: [0.27, 0.12, 0.31], r: [-0.12, 0.0, 0.33], move: 'fiddle', look: [0.45, -0.1], mood: { lidsDown: 0.8, smileL: 0.2, smileR: 0.2 }, idle: { L: [0.05, -0.31, 0.29] } },
  'Big Otto Kranz': { r: [-0.03, -0.26, 0.3], l: [0.12, -0.3, 0.27], move: 'pat', look: [-0.25, 0], mood: MOODS.warm, keeps: true },
  // (it was somebody else that ran off with the saddle)
  'Kit Yarrow': { l: [0.19, -0.42, -0.1], r: [-0.19, -0.42, -0.1], look: [-0.6, 0.02], mood: MOODS.wry, keeps: true },
  'Wilhelmina Fry': { l: [0.06, -0.12, 0.3], r: [-0.03, -0.08, 0.32], move: 'count', look: [0.1, -0.35], mood: { press: 0.4 } },
  // (he heard it breathing, thirty years back)
  'Old Pete Lasker': { r: [-0.16, 0.27, 0.05], look: [0.3, -0.05], mood: { squint: 0.6, browUp: 0.3 }, idle: { R: [-0.02, -0.33, 0.2] } },
  'Bridget Noonan': { l: [0.05, -0.3, 0.27], r: [-0.24, -0.33, 0.06], look: [0, 0.05], mood: MOODS.hard, keeps: true },
  // (he did not know he was for sale)
  'Will Sorley': { r: [-0.03, 0.33, 0.16], move: 'wipe', look: [-0.05, -0.4], mood: { ...sad, lidsDown: 0.45, press: 0.5 } },
};

const _to = new THREE.Vector3();
const _is = new THREE.Vector3();
const _pole = { L: new THREE.Vector3(0.9, -0.3, -0.7), R: new THREE.Vector3(-0.9, -0.3, -0.7) };
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
/** At their sides, near the body: nobody stands with their arms held out. */
const REST: Readonly<Record<'L' | 'R', P3>> = { L: [0.205, -0.545, 0.045], R: [-0.205, -0.545, 0.045] };

/** What `move` adds to a place, `t` seconds on. */
export function moved(m: Manner, side: 'L' | 'R', t: number): P3 {
  const s = side === 'L' ? 1 : -1;
  switch (m.move) {
    case 'rub': return [0.022 * Math.sin(t * 5.2) * s, 0.018 * Math.cos(t * 5.2) * s, 0.008 * s];
    case 'count': return side === 'R' ? [0.016 * Math.sin(t * 4.1), 0.01 * Math.abs(Math.sin(t * 4.1)), 0] : [0, 0, 0];
    case 'fiddle': return side === 'R' ? [0.075 * Math.sin(t * 3.3), 0.02 * Math.sin(t * 3.3), 0] : [0, 0.008 * Math.sin(t * 9), 0];
    case 'wipe': return side === 'R' ? [0.06 * Math.sin(t * 3.6), -0.012 * Math.cos(t * 3.6), 0] : [0, 0, 0];
    case 'pat': return [0, 0.02 * Math.max(0, Math.sin(t * 4.4)), 0];
    default: return [0, 0, 0];
  }
}

/** When a hat comes off, of the seconds before their "Here.". */
const DOFF = 3.4;

/** How far through taking it off somebody is, `said` seconds after their answer (before it: less than 0). The head goes down with it, and comes up to say it (`stands`). */
export function doffed(said: number): number {
  return 0.92 * Math.max(0, Math.min(1, (said + DOFF) / (DOFF - 0.7)));
}

/** How much of their manner there is, `said` seconds after their answer: all of it until they lift their head, and none after unless it is one to keep. */
export const manner = (m: Manner | undefined, said: number): number => (!m ? 0 : m.keeps ? 1 : 1 - THREE.MathUtils.smoothstep(said, -0.75, 0.05));
/** And of their look. */
export const looks = (said: number): number => 1 - THREE.MathUtils.smoothstep(said, -0.6, 0);

/**
 * Give somebody of the row their hands. `k`: how much of their manner there is just now (0 to 1); `t`: the scene's clock;
 * `off`: how far their hat is off, if they take one off (0 to 1).
 * Returns what to call every frame before they are drawn.
 */
export function stands(a: Actor, m: Manner | undefined, seed: number): (k: number, t: number, off?: number) => void {
  let k = 0;
  let hat = 0;
  let t = 0;
  let human: unknown = null;
  const word = () => {
    const h = a.human;
    if (!m?.hat) for (const side of ['L', 'R'] as const) {
      const own = side === 'L' ? m?.l : m?.r;
      const at = own ?? m?.idle?.[side] ?? REST[side];
      const u = own ? k : 0;
      const by = u > 0 ? moved(m!, side, t + seed) : [0, 0, 0];
      const r = m?.idle?.[side] ?? REST[side];
      // (up in an arc before the body, not through it)
      const out = 4 * u * (1 - u) * 0.12;
      fromChest(h, r[0] + (at[0] + by[0]! - r[0]) * u, r[1] + (at[1] + by[1]! - r[1]) * u, r[2] + (at[2] + by[2]! - r[2]) * u + out, _to);
      handTo(h, side, _to, _pole[side], 0.94);
    }
    else {
      // (the hat is off and stays at the breast; the face comes up out of the bow to answer)
      const up = 1 - k;
      // (until they reach for it, a hand that would hang in a neighbour is before them)
      const wait = 1 - THREE.MathUtils.smoothstep(hat, 0.1, 0.32);
      if (wait > 0) for (const side of ['L', 'R'] as const) {
        const r = m.idle?.[side];
        if (!r) continue;
        h.rig.bones[side === 'L' ? B.handL : B.handR]!.getWorldPosition(_is);
        handTo(h, side, fromChest(h, r[0], r[1], r[2], _to).lerp(_is, 1 - wait), _pole[side], 0.94);
      }
      h.rig.bones[B.neck]!.quaternion.multiply(_q.setFromEuler(_e.set(-0.26 * up, 0, 0)));
      h.rig.bones[B.head]!.quaternion.multiply(_q.setFromEuler(_e.set(-0.5 * up, 0, 0)));
    }
    // a breath, and the weight from one foot to the other
    const chest = h.rig.bones[B.chest]!;
    chest.quaternion.multiply(_q.setFromEuler(_e.set(0.013 * Math.sin(t * 1.5 + seed), 0, 0.008 * Math.sin(t * 0.43 + seed * 2))));
    clearHands(h);
  };
  return (now, at, off = 0) => {
    k = now;
    t = at;
    hat = off;
    if (human !== a.human) {
      // (their own head comes with a body of its own, a little later)
      human = a.human;
      lastWord(a, word);
    }
  };
}

/** Whoever waits behind them: what their hands do, by the seed. Close as they stand, a hand at the side is in a neighbour's hip: most hold them before them. */
const BEFORE: readonly (readonly [l: P3, r: P3])[] = [
  [[0.045, -0.37, 0.2], [-0.03, -0.355, 0.23]],
  [[0.03, -0.31, 0.24], [-0.045, -0.33, 0.215]],
  [[0.06, -0.4, 0.19], [-0.055, -0.4, 0.2]],
];
/** Their elbows are near the body: there is somebody on both sides. */
const _near = { L: new THREE.Vector3(0.35, -0.6, -0.7), R: new THREE.Vector3(-0.35, -0.6, -0.7) };
const set = new WeakSet<object>();
/** Give somebody of the back rows their hands, once for each body they are in. */
export function waits(a: Actor, seed: number): void {
  const h = a.human;
  if (set.has(h)) return;
  set.add(h);
  const at = BEFORE[seed % BEFORE.length]!;
  lastWord(a, () => {
    (['L', 'R'] as const).forEach((side, i) => {
      const [x, y, z] = at[i]!;
      handTo(h, side, fromChest(h, x, y, z + 0.06, _to), _near[side], 0.94);
    });
    clearHands(h);
  });
}
