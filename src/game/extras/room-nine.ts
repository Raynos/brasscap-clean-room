// Room nine, upstairs in the Mesa House, over the door and to the right (`hotel:mine` in world/places/held-rooms.ts): two
// boarded walls and a doorway put up on the landing when it is paid for; then a bed and a trunk; then a wall for what was
// taken off whoever was brought in. All in the house's own frame: x to the right of who comes in, z into the street.
import { shade, type Col, type MeshBuilder } from '../../chars/build';
import { lettered } from '../../chars/strokes';
import { boots, brassBed, chair, coat, hat, oilLamp, roundTable, rug, trunk } from '../../world/props/furnishings';
import { face, slab, turned, wire, type V3 } from '../../world/props/joinery';
import type { Solid } from '../data/want-spots';

/** The upper floor over the ground, the two walls (the left one, with the door in it, and the back one), and how high they go. */
export const UP = 3.75;
const [LEFT, RIGHT, BACK, FRONT] = [1.9, 5.34, -3.2, -0.2];
const HIGH = 2.5;
/** The doorway in the left wall, behind the rocking chair of the landing. */
const DOOR = { from: -1.92, to: -3.08, high: 2.05 };
const BRASS = 0xc9973a;
const PAPER = 0x8fa394, STRIPE = 0x7d9384, DADO = 0x6a3a28, BOARD = 0x8f6848;
/** Where one stands to use the trunk and the bed. */
export const TRUNK = { x: 2.24, z: -0.75 };
export const PILLOW = { x: 3.9, z: -1.9 };

const mid = (a: number, b: number): number => (a + b) / 2;

export function roomSolids(bed: boolean): Solid[] {
  const y = UP + HIGH / 2, h = HIGH / 2;
  const out: Solid[] = [
    [mid(LEFT, RIGHT), y, BACK, (RIGHT - LEFT) / 2, h, 0.05],
    [LEFT, y, mid(DOOR.to, BACK), 0.05, h, (DOOR.to - BACK) / 2],
    [LEFT, y, mid(FRONT, DOOR.from), 0.05, h, (FRONT - DOOR.from) / 2],
    [4.98, UP + 0.39, -1.18, 0.22, 0.39, 0.22],
  ];
  if (bed) out.push([4.31, UP + 0.36, -2.5, 1.0, 0.36, 0.64], [TRUNK.x, UP + 0.31, TRUNK.z, 0.27, 0.31, 0.47]);
  return out;
}

/** A card on a chair on the bare landing: what could be there. */
export function toLet(m: MeshBuilder): void {
  m.push().translate(3.6, UP, -1.9);
  chair(m);
  m.translate(0, 0.72, 0.02).rotate(-0.16, 0, 0);
  slab(m, 0, 0, 0, 0.56, 0.36, 0.014, 0xe6d6ae, 'xXyYzZ', 0.05);
  lettered(m, 'Room nine', 0, 0.02, 0.0085, { tall: 0.085, col: 0x5a1a14, most: 0.5 });
  lettered(m, 'to let for good', 0, -0.1, 0.0085, { tall: 0.05, col: 0x2a1a12, most: 0.48 });
  m.pop();
}

/** One wall: boards outside, paper over a dado inside. `a` to `b` along it, `at` its line; `way` is which side is in. */
function wall(m: MeshBuilder, along: 'x' | 'z', at: number, a: number, b: number, y0: number, y1: number, way: 1 | -1): void {
  const n = Math.max(1, Math.round((b - a) / 0.24));
  const put = (u: number, y: number, off: number): V3 => (along === 'x' ? [u, UP + y, at + off * way] : [at + off * way, UP + y, u]);
  const side = (u0: number, u1: number, v0: number, v1: number, off: number, col: Col, inward: boolean): void => {
    const q: V3[] = [put(u0, v0, off), put(u1, v0, off), put(u1, v1, off), put(u0, v1, off)];
    // (counted round so that it faces the side it is seen from)
    face(m, inward === ((along === 'x') === (way > 0)) ? q : q.reverse(), col);
  };
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n];
    side(u0 + 0.003, u1 - 0.003, y0, y1, -0.045, shade(BOARD, 0.84 + 0.22 * ((i * 0.618) % 1)), false);
    const low = Math.max(y0, 0), dado = Math.min(0.86, y1);
    if (low < dado) side(u0 + 0.003, u1 - 0.003, low, dado, 0.045, shade(DADO, 0.92 + 0.14 * ((i * 0.382) % 1)), true);
    if (y1 > 0.86) side(u0, u1, Math.max(0.86, y0), y1, 0.045, i % 2 ? PAPER : STRIPE, true);
  }
  // a rail along the dado and one along the top
  const len = b - a, c = mid(a, b);
  for (const [y, h, d] of [[0.88, 0.05, 0.13], [y1 + 0.03, 0.06, 0.15]] as const) {
    if (y < y0) continue;
    if (along === 'x') slab(m, c, UP + y, at, len, h, d, 0x5a3020, 'xXyYzZ', 0.15);
    else slab(m, at, UP + y, c, d, h, len, 0x5a3020, 'xXyYzZ', 0.15);
  }
}

/** What was taken off each of the twelve, 30 cm of it, its middle at the hook. */
const TAKEN: Record<string, { name: string; draw(m: MeshBuilder): void }> = {
  dandy_jim: { name: 'D. Jim', draw: (m) => (m.push().translate(0, 0, 0.03).rotate(1.3, 0, 0.12), hat(m, 0x6a2a3a), m.pop()) },
  three_finger_hale: { name: 'Hale', draw: (m) => {
    // a glove, two of its fingers sewn shut
    m.blob(0, -0.03, 0.03, 0.05, 0.075, 0.022, 9, 5, 0xa8743c, 0.05);
    m.rod([0, -0.08, 0.03], [0, -0.15, 0.03], 0.042, 0.052, 9, 0x8a5a2c, 0.05);
    for (const [x, l] of [[-0.036, 0.11], [-0.012, 0.125], [0.013, 0.03], [0.037, 0.026]] as const) m.rod([x, 0.02, 0.03], [x * 1.25, 0.03 + l, 0.034], 0.0135, 0.0115, 7, 0xa8743c, 0.05);
    m.rod([0.045, -0.04, 0.03], [0.095, 0.02, 0.036], 0.015, 0.012, 7, 0xa8743c, 0.05);
  } },
  coyote_kate: { name: 'Kate', draw: (m) => {
    m.loft([[0.12, 0.012, 0x8a6a48], [0.05, 0.04, 0xa8845a], [-0.05, 0.052, 0xb8946a], [-0.13, 0.036, 0x8a6a48], [-0.19, 0.006, 0x2a201c]].map(([y, r, col]) => ({ p: [0.012 * Math.sin(y! * 20), y!, 0.045] as V3, rx: r!, rz: r! * 0.8, col: col!, gloss: 0 })), 9);
  } },
  deacon: { name: 'Deacon', draw: (m) => {
    slab(m, 0, 0, 0.032, 0.17, 0.23, 0.05, 0x1c1618, 'xXyYzZ', 0.3);
    slab(m, 0.004, 0, 0.032, 0.166, 0.218, 0.036, 0xd8c8a0, 'Xy');
    slab(m, 0, 0.02, 0.059, 0.018, 0.12, 0.004, BRASS, 'xXyYZ', 0.8);
    slab(m, 0, 0.04, 0.059, 0.07, 0.018, 0.004, BRASS, 'xXyYZ', 0.8);
  } },
  one_eyed_ezra: { name: 'Ezra', draw: (m) => {
    m.blob(0, -0.01, 0.02, 0.055, 0.05, 0.014, 11, 4, 0x1a1416, 0.35);
    wire(m, [-0.05, 0.01, 0.02], [-0.02, 0.13, 0.03], 0.005, 0x2a2022);
    wire(m, [0.05, 0.01, 0.02], [0.0, 0.13, 0.03], 0.005, 0x2a2022);
  } },
  whitlock_twins: { name: 'Whitlock', draw: (m) => {
    // two guns, crossed
    for (const s of [-1, 1]) {
      m.push().translate(0, 0, 0.025 + (s > 0 ? 0.018 : 0)).rotate(0, 0, s * 0.75);
      slab(m, 0, 0.07, 0, 0.02, 0.16, 0.018, 0x5a6068, 'xXyYzZ', 0.7);
      m.cyl(0, -0.03, 0.02, 0, 0.022, 0.022, 9, 0x4a5058, 0.7);
      m.push().translate(s * 0.02, -0.06, 0).rotate(0, 0, s * 0.5);
      slab(m, 0, -0.03, 0, 0.034, 0.1, 0.022, 0xd8c8a4, 'xXyYzZ', 0.4);
      m.pop();
      m.pop();
    }
  } },
  bess: { name: 'Bess', draw: (m) => {
    // the gauge off her boiler, its needle past the red
    m.push().translate(0, 0, 0.01).rotate(Math.PI / 2, 0, 0);
    turned(m, [[0.1, 0], [0.105, 0.02], [0.095, 0.035], [0.082, 0.034]], 18, BRASS, 0.85);
    m.pop();
    m.push().translate(0, 0, 0.044);
    face(m, Array.from({ length: 16 }, (_, i): V3 => [Math.cos((i / 16) * 6.283) * 0.084, Math.sin((i / 16) * 6.283) * 0.084, 0]), 0xf0e6cc);
    slab(m, 0.03, -0.02, 0.002, 0.07, 0.007, 0.002, 0xb0281c, 'Z');
    m.pop();
  } },
  ma_hobb: { name: 'Ma Hobb', draw: (m) => {
    // a powder horn on its strap
    m.loft([[-0.1, 0.05, 0.036, 0xd8c098], [-0.05, -0.02, 0.032, 0xe0cca4], [0.02, -0.05, 0.024, 0xb89a70], [0.08, -0.03, 0.014, 0x5a4030], [0.11, 0.005, 0.006, 0x2a1c18]].map(([x, y, r, col]) => ({ p: [x!, y!, 0.04] as V3, rx: r!, rz: r!, col: col!, gloss: 0.3 })), 9);
    wire(m, [-0.1, 0.07, 0.04], [0, 0.14, 0.02], 0.006, 0x4a2c1c);
    wire(m, [0.09, 0, 0.04], [0, 0.14, 0.02], 0.006, 0x4a2c1c);
  } },
  lariat_lou: { name: 'Lou', draw: (m) => {
    for (let k = 0; k < 4; k++) for (let i = 0; i < 16; i++) {
      const p = (j: number): V3 => [Math.sin((j / 16) * 6.283) * (0.1 - k * 0.006), -0.02 + Math.cos((j / 16) * 6.283) * (0.125 - k * 0.005), 0.02 + k * 0.012];
      wire(m, p(i), p(i + 1), 0.0075, k % 2 ? 0xc8a468 : 0xb08c50, 0.1);
    }
  } },
  sawbones_mccready: { name: 'Sawbones', draw: (m) => {
    m.push().rotate(0, 0, 0.5);
    slab(m, 0.02, 0, 0.02, 0.2, 0.05, 0.005, 0xaab0b4, 'xXyYzZ', 0.8);
    for (let i = 0; i < 12; i++) face(m, [[-0.075 + i * 0.016, -0.025, 0.0225], [-0.067 + i * 0.016, -0.034, 0.0225], [-0.059 + i * 0.016, -0.025, 0.0225]], 0xaab0b4);
    m.rod([-0.08, 0.02, 0.02], [-0.15, -0.035, 0.02], 0.018, 0.02, 7, 0x4a2a1c, 0.35);
    m.pop();
  } },
  crowe: { name: 'Crowe', draw: (m) => {
    // a plate of his tin, three holes in it
    m.blob(0, 0, 0.0, 0.11, 0.13, 0.05, 12, 5, 0x9aa0a2, 0.75);
    for (const [x, y] of [[-0.03, 0.03], [0.04, 0.0], [-0.01, -0.06]] as const) m.blob(x, y, 0.045, 0.012, 0.012, 0.006, 7, 3, 0x141012);
  } },
  gentleman_ash: { name: 'Ash', draw: (m) => {
    m.push().rotate(0, 0, -0.35);
    m.rod([0, -0.15, 0.03], [0, 0.11, 0.03], 0.009, 0.011, 7, 0x1c1416, 0.4);
    m.blob(0, 0.13, 0.03, 0.024, 0.026, 0.024, 9, 5, 0xd8dcdc, 0.9);
    m.pop();
  } },
};
/** In the order they hang, two rows of six. */
export const HOOKS = Object.keys(TAKEN);

/** The room as it is now. `taken`: whose things are on the wall. */
export function roomNine(m: MeshBuilder, has: { bed: boolean; wall: boolean; taken: readonly string[] }): void {
  wall(m, 'x', BACK, LEFT, RIGHT, 0, HIGH, 1);
  wall(m, 'z', LEFT, BACK, DOOR.to, 0, HIGH, 1);
  wall(m, 'z', LEFT, DOOR.from, FRONT, 0, HIGH, 1);
  wall(m, 'z', LEFT, DOOR.to, DOOR.from, DOOR.high, HIGH, 1);
  // the post the two walls meet at
  slab(m, LEFT - 0.005, UP + HIGH / 2, BACK - 0.005, 0.12, HIGH, 0.12, 0x5a3020, 'xXzZ', 0.15);
  // the doorway's frame, and the door itself, stood open against the wall outside, with its number
  for (const z of [DOOR.from, DOOR.to]) slab(m, LEFT, UP + DOOR.high / 2, z, 0.15, DOOR.high, 0.07, 0x5a3020, 'xXzZ', 0.15);
  slab(m, LEFT, UP + DOOR.high + 0.03, mid(DOOR.from, DOOR.to), 0.16, 0.08, DOOR.from - DOOR.to + 0.1, 0x5a3020, 'xXyYzZ', 0.15);
  m.push().translate(LEFT - 0.1, UP, DOOR.from + 0.02).rotate(0, -Math.PI / 2 - 0.05, 0);
  const wide = DOOR.from - DOOR.to - 0.06;
  slab(m, wide / 2, DOOR.high / 2 + 0.01, 0.02, wide, DOOR.high - 0.04, 0.04, 0x7a4630, 'xXyYzZ', 0.2);
  for (const y of [0.5, 1.45]) slab(m, wide / 2, y, 0.042, wide * 0.62, 0.6, 0.008, 0x8a5438, 'xXyYZ', 0.2);
  m.blob(wide - 0.07, 1.0, 0.07, 0.028, 0.028, 0.028, 8, 5, BRASS, 0.85);
  m.translate(wide / 2, 1.62, 0.052);
  slab(m, 0, 0, 0, 0.15, 0.19, 0.012, BRASS, 'xXyYzZ', 0.85);
  lettered(m, '9', 0, -0.06, 0.0075, { tall: 0.12, col: 0x1c1210, thick: 0.09 });
  m.pop();

  rug(m, 3.55, UP, -1.05, 1.7, 0.95, 0x7a2f2a, 0xd0b070);
  // by the window: a small table, a lamp that is lit, a book open on its face
  m.push().translate(4.98, UP, -1.18);
  roundTable(m, 0.22);
  oilLamp(m, 0.02, 0.768, -0.04, 1.1);
  slab(m, -0.08, 0.782, 0.11, 0.13, 0.02, 0.1, 0x2f4a6a, 'xXyYzZ', 0.15);
  m.pop();
  // on pegs inside, by the door
  m.push().translate(LEFT + 0.055, UP + 1.72, -0.8).rotate(0, Math.PI / 2, 0);
  slab(m, 0, 0, 0.012, 0.6, 0.09, 0.024, 0x4a2a1c, 'xXyYZ', 0.2);
  for (const x of [-0.18, 0.18]) wire(m, [x, 0, 0.02], [x, 0.03, 0.1], 0.012, BRASS, 0.7);
  m.push().translate(0.18, 0.01, 0.03);
  coat(m, 0x8a744c, 5);
  m.pop();
  m.pop();

  if (has.bed) {
    m.push().translate(4.31, UP, -2.5).rotate(0, Math.PI, 0);
    brassBed(m, 1.95, 1.2, true, 0x34506a);
    m.pop();
    trunk(m, TRUNK.x, UP, TRUNK.z, Math.PI / 2, 0x6a3a2c);
  } else {
    // a roll of blankets on the boards till then
    m.push().translate(4.3, UP, -2.6);
    m.rod([-0.42, 0.13, 0], [0.42, 0.13, 0], 0.13, 0.13, 12, 0x34506a);
    for (const x of [-0.24, 0.24]) m.rod([x - 0.02, 0.13, 0], [x + 0.02, 0.13, 0], 0.134, 0.134, 12, 0x5a3420);
    m.pop();
  }
  boots(m, 2.16, UP, -1.5, 1.4, 4);

  if (!has.wall) return;
  // over the bed: a board of walnut for each row, a hook and a plate for each, and what is owed to it
  m.push().translate(mid(LEFT, RIGHT) + 0.06, UP, BACK + 0.05);
  HOOKS.forEach((id, i) => {
    const [x, y] = [-1.36 + (i % 6) * 0.545, i < 6 ? 2.08 : 1.57];
    if (i % 6 === 0) slab(m, 0, y - 0.02, 0.012, 3.28, 0.46, 0.024, 0x4a2818, 'xXyYZ', 0.3);
    m.push().translate(x, y, 0.026);
    slab(m, 0, -0.19, 0.004, 0.36, 0.062, 0.006, shade(BRASS, 0.95), 'xXyYZ', 0.8);
    lettered(m, TAKEN[id]!.name, 0, -0.208, 0.0085, { tall: 0.037, col: 0x1c1210, most: 0.32, thick: 0.08 });
    if (has.taken.includes(id)) TAKEN[id]!.draw(m);
    else wire(m, [0, 0.05, 0], [0, 0.07, 0.05], 0.007, BRASS, 0.8);
    m.pop();
  });
  m.pop();
}

/**
 * The bank's front windows say who has a tenth of it: gilt on a band of black, as a sign painter does it, for a lamplit room
 * behind gold letters ate them. In the lower sash, clear of the blind and of the rail. From the middle of the pane, over the floor.
 */
export function onTheGlass(m: MeshBuilder): void {
  slab(m, 0, 1.22, 0, 1.28, 0.44, 0.006, 0x0d1512, 'xXyYZ', 0.5);
  for (const y of [1.025, 1.415]) slab(m, 0, y, 0.005, 1.2, 0.012, 0.002, 0xf2c24a, 'Z', 0.7);
  for (const [w, y, tall] of [['The Drifter', 1.205, 0.17], ['one tenth', 1.06, 0.095]] as const) lettered(m, w, 0, y, 0.007, { tall, col: 0xf2c24a, most: 1.16 });
}
