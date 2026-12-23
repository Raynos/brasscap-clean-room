// What is under the thumbs on a phone: the logic half. Which buttons show,
// what each one does now, and where each stands, all as data
// (docs/V3-MASTER-PLAN.md section 4, docs/v3/art/screens/). Four at rest:
// attack, dodge, the wheel, and a prompt when there is one. Seven in a fight
// or with the guns out: fire, aim, dodge, two skills, tonic, the wheel. A
// prompt takes the second skill's place, never a place of its own. No DOM.
import type { Action } from '../input';

export type ThumbId = 'attack' | 'aim' | 'dodge' | 'skill1' | 'skill2' | 'heal' | 'wheel' | 'prompt';
export const THUMBS: readonly ThumbId[] = ['attack', 'aim', 'dodge', 'skill1', 'skill2', 'heal', 'wheel', 'prompt'];

/** A button's middle, from the left (`l`) or right (`r`) edge and the bottom, and its size, CSS px. */
export interface Place {
  l?: number;
  r?: number;
  b: number;
  w: number;
  h?: number;
}

export interface Side {
  at: Record<Exclude<ThumbId, 'prompt'>, Place>;
  /** The middle of the open wheel's ring, and how far out its things stand. */
  ring: Place;
  /** The prompt's words: their nearer edge, from the right edge and the bottom. */
  words: { r: number; b: number; w: number };
}

export interface ThumbLayout {
  name: string;
  /** hud.css / phone.css shape: round discs, dark squares, or plates. */
  look: 'disc' | 'square' | 'plate';
  tall: Side;
  wide: Side;
}

/** `?hud=1`, `2`, `3`: the three painted screens. The first is the one in use. */
export const LAYOUTS: Record<1 | 2 | 3, ThumbLayout> = {
  1: {
    name: 'Brass rims',
    look: 'disc',
    tall: {
      at: {
        // Leave the resting thumb above this pair on the stick even
        // when taking damage brings out the tonic mid-stride.
        heal: { l: 75, b: 62, w: 48 },
        wheel: { l: 45, b: 124, w: 48 },
        dodge: { l: 105, b: 124, w: 48 },
        attack: { r: 53, b: 157, w: 62 },
        aim: { r: 151, b: 158, w: 48 },
        skill1: { r: 105, b: 193, w: 48 },
        skill2: { r: 105, b: 122, w: 48 },
      },
      ring: { l: 132, b: 236, w: 82 },
      words: { r: 14, b: 230, w: 250 },
    },
    wide: {
      at: {
        heal: { l: 75, b: 112, w: 48 },
        wheel: { l: 45, b: 62, w: 48 },
        dodge: { l: 105, b: 62, w: 48 },
        attack: { r: 53, b: 95, w: 62 },
        aim: { r: 151, b: 96, w: 48 },
        skill1: { r: 105, b: 131, w: 48 },
        skill2: { r: 105, b: 60, w: 48 },
      },
      ring: { l: 138, b: 172, w: 82 },
      words: { r: 14, b: 168, w: 260 },
    },
  },
  2: {
    name: 'Split rails',
    look: 'square',
    tall: {
      at: {
        aim: { l: 40, b: 238, w: 52 },
        dodge: { l: 40, b: 172, w: 52 },
        heal: { l: 40, b: 106, w: 52 },
        skill1: { r: 42, b: 285, w: 50 },
        skill2: { r: 42, b: 228, w: 50 },
        attack: { r: 42, b: 168, w: 58 },
        wheel: { r: 42, b: 105, w: 50 },
      },
      ring: { r: 160, b: 210, w: 82 },
      words: { r: 78, b: 206, w: 230 },
    },
    wide: {
      at: {
        aim: { l: 40, b: 176, w: 52 },
        dodge: { l: 40, b: 112, w: 52 },
        heal: { l: 40, b: 48, w: 52 },
        skill1: { r: 42, b: 220, w: 50 },
        skill2: { r: 42, b: 163, w: 50 },
        attack: { r: 42, b: 103, w: 58 },
        wheel: { r: 42, b: 42, w: 50 },
      },
      ring: { r: 170, b: 150, w: 82 },
      words: { r: 78, b: 141, w: 240 },
    },
  },
  3: {
    name: 'Quick draw',
    look: 'plate',
    tall: {
      at: {
        aim: { l: 100, b: 169, w: 166, h: 62 },
        attack: { r: 100, b: 169, w: 166, h: 62 },
        dodge: { l: 46, b: 103, w: 58, h: 56 },
        heal: { l: 114, b: 103, w: 58, h: 56 },
        // (the middle of the narrowest phone: the two halves keep to their own edges)
        wheel: { l: 188, b: 103, w: 58, h: 56 },
        skill1: { r: 114, b: 103, w: 58, h: 56 },
        skill2: { r: 46, b: 103, w: 58, h: 56 },
      },
      ring: { l: 201, b: 262, w: 82 },
      words: { r: 18, b: 212, w: 250 },
    },
    wide: {
      at: {
        aim: { l: 104, b: 104, w: 150, h: 54 },
        attack: { r: 104, b: 104, w: 150, h: 54 },
        dodge: { l: 60, b: 44, w: 62, h: 50 },
        heal: { l: 132, b: 44, w: 62, h: 50 },
        wheel: { l: 204, b: 44, w: 62, h: 50 },
        skill1: { r: 132, b: 44, w: 62, h: 50 },
        skill2: { r: 60, b: 44, w: 62, h: 50 },
      },
      ring: { l: 214, b: 184, w: 82 },
      words: { r: 18, b: 142, w: 260 },
    },
  },
};

export function pickLayout(search: string): 1 | 2 | 3 {
  const n = Number(new URLSearchParams(search).get('hud'));
  return n === 2 || n === 3 ? n : 1;
}

/** Where `id` stands: a prompt takes the second skill's place. */
export function placeOf(side: Side, id: ThumbId): Place {
  return side.at[id === 'prompt' ? 'skill2' : id];
}

export type Ride = 'none' | 'horse' | 'line' | 'cab' | 'wire' | 'ladder';

export interface ThumbFacts {
  /** The gun is out. */
  gun: boolean;
  /** Foes are after them. */
  fight: boolean;
  /** Something to press: "Talk to ...". */
  prompt: boolean;
  /** At the edge of a drop, or against something only a jump clears. */
  gap: boolean;
  /** Something low enough to jump stands ahead of the stick (gap.ts `lowAhead`). */
  low?: boolean;
  /** What the words up on the screen tell them to press, when that is this button. */
  hint?: 'jump' | 'dodge' | null;
  /** A marked blow is coming down on them. */
  marked?: boolean;
  /** Hurt, with a tonic to drink. */
  hurt: boolean;
  tonics: number;
  /** They own a gun. */
  hasGun: boolean;
  skill1: boolean;
  skill2: boolean;
  ride: Ride;
}

/** The buttons on the glass now. */
export function thumbsShown(f: ThumbFacts): Set<ThumbId> {
  const s = new Set<ThumbId>(['attack', 'dodge', 'wheel']);
  if (f.gun || f.fight) {
    if (f.gun || f.hasGun) s.add('aim');
    if (f.skill1) s.add('skill1');
    if (f.skill2 && !f.prompt) s.add('skill2');
    s.add('heal');
  } else if (f.hurt && f.tonics > 0) s.add('heal');
  if (f.prompt) s.add('prompt');
  return s;
}

/**
 * What dodge does now. Up on anything that jumps or is jumped off, it jumps. Then the words on the screen are
 * obeyed, so that a hint is always true. Then it jumps with something low ahead, foes or not, and at the edge of a
 * gap; but an edge never takes the roll away with a marked blow coming: on the roof of a train there is always one.
 */
export function dodgeDoes(f: Pick<ThumbFacts, 'gap' | 'low' | 'hint' | 'ride' | 'marked'>): Action {
  if (f.ride === 'horse' || f.ride === 'wire' || f.ride === 'ladder' || f.ride === 'cab') return 'jump';
  if (f.hint) return f.hint;
  return f.low || (f.gap && !f.marked) ? 'jump' : 'dodge';
}

/** With the blade in hand the aim button draws the gun. */
export function aimDoes(gun: boolean): Action {
  return gun ? 'aim' : 'holster';
}

// ---- the wheel

export type WheelId = 'lariat' | 'dynamite' | 'mount' | 'holster' | 'reload' | 'swap';
/** Each thing's own place round the ring, so the thumb learns it: angle from up, clockwise, radians. */
export const WHEEL: readonly { id: WheelId; act: Action; at: number; label: string }[] = [
  { id: 'holster', act: 'holster', at: 0, label: 'Gun' },
  { id: 'lariat', act: 'lariat', at: Math.PI / 3, label: 'Rope' },
  { id: 'dynamite', act: 'dynamite', at: (2 * Math.PI) / 3, label: 'Dynamite' },
  { id: 'mount', act: 'mount', at: Math.PI, label: 'Mount' },
  { id: 'reload', act: 'reload', at: (4 * Math.PI) / 3, label: 'Reload' },
  // (only for whoever carries two guns)
  { id: 'swap', act: 'ranged', at: (5 * Math.PI) / 3, label: 'Other gun' },
];
export const WHEEL_AT = {
  /** Things on the ring, px across. */
  item: 52,
  /** A thumb that slid this far has chosen; less, and the wheel stays open for a tap, px. */
  slide: 26,
  /** It shuts by itself after this long, seconds; and the world goes this slowly meanwhile. */
  shut: 5,
  slow: 0.3,
} as const;

/** Picture centres relative to this finger's starting point, in CSS pixels. */
export type WheelTarget = { id: WheelId; x: number; y: number };

export function wheelPick(dx: number, dy: number, usable: (id: WheelId) => boolean, targets: readonly WheelTarget[] = []): WheelId | null {
  // The ring is inset from the edge. Sliding onto a picture beats a flick
  // direction, even when that picture is disabled (never take its neighbour).
  let hit: WheelId | null = null;
  let near = WHEEL_AT.item / 2;
  for (const t of targets) {
    const dist = Math.hypot(t.x - dx, t.y - dy);
    if (dist <= near) { hit = t.id; near = dist; }
  }
  if (hit) return usable(hit) ? hit : null;
  if (Math.hypot(dx, dy) < WHEEL_AT.slide) return null;
  const a = Math.atan2(dx, -dy);
  for (const w of WHEEL) {
    const off = Math.atan2(Math.sin(a - w.at), Math.cos(a - w.at));
    if (Math.abs(off) <= Math.PI / 6) return usable(w.id) ? w.id : null;
  }
  return null;
}

// ---- boxes, for the page and for the tests

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A place as a box on a `W` x `H` screen with nothing cut off its edges. */
export function boxOf(p: Place, W: number, H: number): Box {
  const h = p.h ?? p.w;
  const cx = p.l !== undefined ? p.l : W - (p.r ?? 0);
  return { x: cx - p.w / 2, y: H - p.b - h / 2, w: p.w, h };
}

/** Clear glass between two buttons, px (discs by their round edge); under 0 they lie over each other. */
export function gapBetween(a: Box, b: Box, round: boolean): number {
  if (round) return Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) - a.w / 2 - b.w / 2;
  const dx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w);
  const dy = Math.max(a.y - b.y - b.h, b.y - a.y - a.h);
  return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);
}
