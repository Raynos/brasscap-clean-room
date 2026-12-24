// The shapes of what the money buys (wants.ts stands them up). Vertex colours only, each a few hundred triangles.
import { shade, type Col, type MeshBuilder } from '../../chars/build';
import { lettered } from '../../chars/strokes';
import { baulk, face, pane, slab, turned, wire, type V3 } from '../../world/props/joinery';
import { bench } from '../../world/props/town';

/** White glass with a lamp behind it: its middle and its rim. */
const LAMP: V3 = [2.1, 1.65, 1.0], GLOW: V3 = [1.25, 0.95, 0.58];
const BRASS = 0xc9973a;

/** Blue enamel with a dark rim and one chip, coffee in it, standing at the origin with its handle to the right. */
export function cupOnBar(m: MeshBuilder): void {
  const blue = 0x2f62a8;
  turned(m, [[0.044, 0, 0x1d3f72], [0.05, 0.006, blue], [0.052, 0.06, blue], [0.053, 0.1, 0x3a74bd], [0.057, 0.106, 0x141a26], [0.05, 0.104, 0x141a26]], 14, blue, 0.75, false, 1);
  // what is in it
  m.cyl(0, 0.088, 0.09, 0, 0.05, 0.05, 14, 0x24130c, 0.6);
  const ear: V3[] = [[0.05, 0.088, 0], [0.083, 0.082, 0], [0.09, 0.055, 0], [0.08, 0.03, 0], [0.05, 0.026, 0]];
  for (let i = 1; i < ear.length; i++) wire(m, ear[i - 1]!, ear[i]!, 0.006, blue, 0.7);
  // the chip, down to the iron
  m.push().translate(-0.012, 0.094, 0.0535);
  face(m, [[-0.012, 0.006, 0], [-0.007, -0.008, 0.001], [0.006, -0.01, 0.001], [0.012, 0.003, 0], [0.004, 0.009, 0]], 0x16110f);
  m.pop();
}

/** Over the holes in the piano's front: a brass plate with its screws, a music desk, and a paper roll behind a little window. Back to the wall at z = 0, as the piano. */
export function brassPlate(m: MeshBuilder): void {
  const z = 0.402;
  slab(m, 0, 1.05, z, 1.16, 0.32, 0.014, shade(BRASS, 0.92), 'xXyYZ', 0.8);
  pane(m, -0.56, 0.56, 0.905, 1.195, z + 0.0075, shade(BRASS, 0.8), shade(BRASS, 1.18), 0.85);
  for (const x of [-0.54, 0, 0.54]) for (const y of [0.91, 1.19]) m.cyl(x, y - 0.008, y + 0.008, z + 0.011, 0.008, 0.008, 6, 0x5a3d18, 0.6);
  // the window, the roll and the holes punched in it
  slab(m, 0, 1.05, z + 0.012, 0.44, 0.22, 0.012, 0x3a2016, 'xXyYZ', 0.4);
  pane(m, -0.19, 0.19, 0.965, 1.135, z + 0.019, 0xcdb98c, 0xf0e2bd);
  for (let i = 0; i < 26; i++) {
    const x = -0.17 + 0.34 * ((i * 0.618) % 1);
    const y = 0.975 + 0.145 * ((i * 0.381 + 0.13) % 1);
    pane(m, x - 0.003, x + 0.003, y, y + 0.006 + 0.014 * ((i * 0.27) % 1), z + 0.0195, 0x2a1a12);
  }
  for (const s of [-1, 1]) {
    // a candle on an arm at each end of it, lit
    wire(m, [s * 0.5, 1.06, z], [s * 0.5, 1.03, z + 0.11], 0.007, BRASS, 0.8);
    m.push().translate(s * 0.5, 1.03, z + 0.11);
    turned(m, [[0.03, 0], [0.034, 0.008], [0.011, 0.012], [0.011, 0.1]], 8, 0xe9dcc0, 0.3);
    m.cyl(0, 0.104, 0.135, 0, 0.007, 0.001, 6, [5, 2.6, 0.8]);
    m.pop();
  }
}

/** The bell under the ring of the breast strap: hung from its top. */
export function mareBell(m: MeshBuilder): void {
  wire(m, [0, 0.03, 0], [0, 0, 0], 0.006, 0x2e2a28, 0.4);
  m.push().translate(0, -0.078, 0.012);
  turned(m, [[0.044, 0, 0x8a6424], [0.041, 0.008, BRASS], [0.031, 0.03, BRASS], [0.026, 0.055, shade(BRASS, 1.2)], [0.012, 0.072, BRASS], [0.006, 0.08, BRASS]], 12, BRASS, 0.85, false, 0);
  m.cyl(0, -0.012, 0.004, 0, 0.009, 0.011, 7, 0x3a2a18, 0.5);
  m.pop();
}

/** What the coat is shown on: a stand so high, and the pole and neck of a form over it. */
export function coatStand(m: MeshBuilder, h: number): void {
  slab(m, 0, h / 2, 0, 0.66, h, 0.56, 0x5a2c1c, 'xXYzZ', 0.25);
  slab(m, 0, h - 0.02, 0, 0.74, 0.05, 0.64, 0x7a4428, 'xXyYzZ', 0.35);
  turned(m, [[0.17, h], [0.03, h + 0.04], [0.025, h + 0.3]], 8, 0x3a2218, 0.3);
  turned(m, [[0.07, h + 1.46], [0.055, h + 1.52], [0.05, h + 1.6], [0.035, h + 1.64]], 9, 0xb8a880, 0.1);
}

/** Oxblood broadcloth on the Mercantile's dress form, buttoned, its collar up and its skirts to the boot. */
export function longCoat(m: MeshBuilder): void {
  const cloth: Col = 0x6a1f26;
  const dark = shade(cloth, 0.62);
  const lit = shade(cloth, 1.18);
  const trim = 0x2a1c1c;
  const n = 18;
  // the body: rings that go in at the waist and out over the skirt, whose folds stand in and out
  const rows: [number, number, number, number, Col][] = [
    // y, half width, half depth, fold, colour
    [0.2, 0.37, 0.34, 0.05, dark], [0.45, 0.33, 0.3, 0.042, cloth], [0.72, 0.28, 0.25, 0.028, cloth], [0.98, 0.215, 0.185, 0.008, dark],
    [1.04, 0.21, 0.18, 0, trim], [1.09, 0.212, 0.182, 0, cloth], [1.28, 0.235, 0.2, 0, lit], [1.42, 0.225, 0.175, 0, lit], [1.49, 0.15, 0.12, 0, cloth],
  ];
  for (let r = 1; r < rows.length; r++) {
    const at = (row: (typeof rows)[number], i: number): V3 => {
      const a = (i / n) * Math.PI * 2;
      const f = 1 + (row[3] / row[1]) * Math.sin(i * 2.09 + 0.4);
      return [Math.sin(a) * row[1] * f, row[0], Math.cos(a) * row[2] * f];
    };
    for (let i = 0; i < n; i++) {
      const [p, q] = [rows[r - 1]!, rows[r]!];
      // (a fold's far side is in its own shade)
      const k = 0.86 + 0.28 * (0.5 + 0.5 * Math.sin(i * 2.09 + 1.5)) * (p[3] ? 1 : 0.5);
      face(m, [at(p, i), at(p, i + 1), at(q, i + 1), at(q, i)], [shade(p[4], k), shade(p[4], k), shade(q[4], k), shade(q[4], k)]);
    }
  }
  // the sleeves, hanging
  for (const s of [-1, 1]) {
    const arm: [V3, number, Col][] = [[[s * 0.19, 1.43, 0], 0.07, lit], [[s * 0.28, 1.36, 0], 0.076, lit], [[s * 0.315, 1.18, 0.01], 0.068, cloth], [[s * 0.31, 0.98, 0.04], 0.06, dark], [[s * 0.285, 0.85, 0.075], 0.062, cloth]];
    m.loft(arm.map(([p, r, col]) => ({ p, rx: r, rz: r, col, gloss: 0 })), 9);
    m.rod([s * 0.286, 0.86, 0.072], [s * 0.277, 0.785, 0.088], 0.068, 0.07, 9, trim);
    // lapels, and the collar standing behind them
    face(m, [[s * 0.012, 1.1, 0.212], [s * 0.115, 1.36, 0.212], [s * 0.095, 1.47, 0.14], [s * 0.03, 1.42, 0.19]], trim);
  }
  turned(m, [[0.125, 1.47, trim], [0.135, 1.56, trim], [0.12, 1.565, dark]], 12, trim, 0.1, false, 0);
  // the opening, and two rows of buttons
  slab(m, 0, 0.66, 0.262, 0.014, 0.82, 0.05, dark, 'xXZ');
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.blob(s * 0.055, 1.08 - i * 0.012 + i * 0.075, 0.2, 0.012, 0.012, 0.007, 7, 4, BRASS, 0.8);
  // and its ticket
  wire(m, [0.2, 0.84, 0.11], [0.2, 0.76, 0.14], 0.002, 0xd8ccac);
  m.push().translate(0.2, 0.72, 0.15).rotate(0, 0.3, 0.1);
  pane(m, -0.05, 0.05, -0.035, 0.035, 0, 0xd8ccac, 0xf0e4c4);
  for (const y of [0.012, -0.004]) pane(m, -0.034, 0.034, y, y + 0.006, 0.001, 0x3a2a20);
  pane(m, -0.02, 0.02, -0.024, -0.014, 0.001, 0x8a2f28);
  m.pop();
}

/** A stake with a small board on it, to say what could stand here. */
export function stake(m: MeshBuilder, words: readonly string[]): void {
  baulk(m, [0, -0.2, 0], [0.02, 1.02, 0], 0.07, 0.06, 0x7a5a3a, { caps: 2, seed: 3 });
  m.push().translate(0.02, 0.86, 0.05).rotate(-0.06, 0, 0.03);
  slab(m, 0, 0, 0, 0.72, 0.36, 0.026, 0xcdb48a, 'xXyYzZ', 0.05);
  // (written on both sides: people come up the street and down it)
  for (const turn of [0, Math.PI]) {
    m.push().rotate(0, turn, 0);
    words.forEach((w, i) => lettered(m, w, 0, 0.08 - i * 0.135 - (words.length === 1 ? 0.09 : 0), 0.0145, { tall: 0.082, col: 0x3a2018, most: 0.64 }));
    m.pop();
  }
  m.pop();
}

/** The bench where Amos sat, looking out over the drop (+z), with his name on its back for whoever comes up to it. */
export function rimBench(m: MeshBuilder): void {
  bench(m, 0, 0, 0);
  // the plate is on the back rail, leaning with it, and reads from behind
  m.push().translate(0, 0.83, -0.29).rotate(0, Math.PI, 0).rotate(-0.155, 0, 0);
  slab(m, 0, 0, 0, 0.78, 0.17, 0.016, shade(BRASS, 0.9), 'xXyYzZ', 0.8);
  lettered(m, 'Amos Clay', 0, -0.012, 0.0092, { tall: 0.07, col: 0x2a1a10, most: 0.68 });
  pane(m, -0.3, 0.3, -0.05, -0.046, 0.0092, 0x2a1a10);
  m.pop();
}

/** Dandy Jim's: a mound with a bare stick at its head, or a pine board with his name. The head is at -z, the board faces +z. */
export function jimsGrave(m: MeshBuilder, marked: boolean): void {
  m.blob(0, -0.04, 0.15, 0.46, 0.24, 1.02, 11, 4, 0x8a6244, 0);
  for (const [x, z, r] of [[0.42, 0.7, 0.1], [-0.44, 0.2, 0.12], [0.45, -0.3, 0.09], [-0.36, 0.95, 0.08], [0.1, 1.15, 0.1]] as const) m.blob(x, 0.04, z, r, r * 0.7, r * 0.9, 6, 3, 0x94796a, 0);
  if (!marked) {
    m.rod([0, -0.1, -0.95], [0.05, 0.62, -0.98], 0.022, 0.014, 5, 0x6a5038);
    return;
  }
  m.push().translate(0, 0, -0.98).rotate(-0.05, 0, 0.02);
  const pine = 0xc79c62;
  slab(m, 0, 0.42, 0, 0.62, 1.1, 0.045, pine, 'xXyzZ', 0.03);
  // its head is sawn round
  const top: V3[] = Array.from({ length: 9 }, (_, i): V3 => [Math.cos((i / 8) * Math.PI) * 0.31, 0.97 + Math.sin((i / 8) * Math.PI) * 0.2, 0.0225]);
  face(m, top, shade(pine, 1.02));
  face(m, top.map(([x, y]): V3 => [-x, y, -0.0225]), shade(pine, 0.8));
  for (let i = 1; i < top.length; i++) {
    const [a, b] = [top[i - 1]!, top[i]!];
    face(m, [a, [a[0], a[1], -0.0225], [b[0], b[1], -0.0225], b], shade(pine, 1.15));
  }
  const ink = { col: 0x2a1712, most: 0.52 };
  lettered(m, 'J. Pettibone', 0, 0.9, 0.024, { ...ink, tall: 0.085 });
  lettered(m, 'Never lost', 0, 0.7, 0.024, { ...ink, tall: 0.06 });
  lettered(m, 'but once', 0, 0.6, 0.024, { ...ink, tall: 0.06 });
  m.pop();
}

/** How many points a photograph has across and down. */
export const PLATE = { w: 44, h: 56 } as const;
/** Is this a photograph (a grey, 0 to f, for each point)? */
export const isPlate = (v: unknown): v is string => typeof v === 'string' && v.length === PLATE.w * PLATE.h && /^[0-9a-f]+$/.test(v);

/** The photograph in its frame, back to the wall at z = 0. Its points are the corners of one fine net: no picture to load and no draw of its own. */
export function framed(m: MeshBuilder, plate: string): void {
  const [W, H] = [0.44, 0.56];
  const dark: V3 = [0.022, 0.012, 0.007], pale: V3 = [0.8, 0.6, 0.37];
  m.grid(Array.from({ length: PLATE.h }, (_, j) => Array.from({ length: PLATE.w }, (_, i) => {
    const k = (parseInt(plate[j * PLATE.w + i]!, 16) / 15) ** 1.9;
    return { p: [(i / (PLATE.w - 1) - 0.5) * W, (0.5 - j / (PLATE.h - 1)) * H, 0.024] as V3, col: [0, 1, 2].map((c) => dark[c]! + (pale[c]! - dark[c]!) * k) as V3, gloss: 0.15 };
  })), false, true);
  const wood = 0x4a2818;
  for (const [x, y, w, h] of [[0, H / 2 + 0.03, W + 0.12, 0.06], [0, -H / 2 - 0.03, W + 0.12, 0.06], [-W / 2 - 0.03, 0, 0.06, H], [W / 2 + 0.03, 0, 0.06, H]] as const) slab(m, x, y, 0.02, w, h, 0.04, wood, 'xXyYZ', 0.4);
  for (const [x, y, w, h] of [[0, H / 2, W, 0.01], [0, -H / 2, W, 0.01], [-W / 2, 0, 0.01, H], [W / 2, 0, 0.01, H]] as const) slab(m, x, y, 0.036, w, h, 0.012, BRASS, 'xXyYZ', 0.8);
}

/** A trough hollowed out of red sandstone with an iron pump at its end, long side along x, and a small board to say who gave it. */
export function stoneTrough(m: MeshBuilder): void {
  const rock = 0xa8755a, [L, W, H, t] = [2.3, 0.82, 0.62, 0.12];
  for (const [x, z, w, d, k] of [[0, W / 2 - t / 2, L, t, 1], [0, -W / 2 + t / 2, L, t, 0.92], [L / 2 - t / 2, 0, t, W - 2 * t, 0.96], [-L / 2 + t / 2, 0, t, W - 2 * t, 0.94]] as const) slab(m, x, H / 2 - 0.05, z, w, H + 0.1, d, shade(rock, k), 'xXYzZ', 0.03);
  // the lip is worn pale, and the inside is dark and wet down to the water
  for (const [x, z, w, d] of [[0, W / 2 - t / 2, L + 0.05, t + 0.05], [0, -W / 2 + t / 2, L + 0.05, t + 0.05], [L / 2 - t / 2, 0, t + 0.05, W], [-L / 2 + t / 2, 0, t + 0.05, W]] as const) slab(m, x, H + 0.02, z, w, 0.07, d, shade(rock, 1.22), 'xXYzZy', 0.04);
  const [a, b, y] = [L / 2 - t, W / 2 - t, H - 0.09];
  face(m, [[-a, y, b], [a, y, b], [a, y, -b], [-a, y, -b]], [0x2c4852, 0x35565f, 0x5f6f86, 0x3c5a66].map((c) => shade(c, 1)));
  // the pump: a cast column, its spout over the water, and the long handle
  const iron = 0x2f4a3c;
  m.push().translate(L / 2 + 0.22, 0, 0);
  slab(m, 0, 0.05, 0, 0.42, 0.14, 0.46, shade(rock, 0.85), 'xXYzZ', 0.03);
  turned(m, [[0.12, 0.1], [0.085, 0.16], [0.075, 0.9], [0.11, 0.93], [0.115, 1.12], [0.07, 1.2], [0.03, 1.27]], 10, iron, 0.35);
  m.rod([-0.06, 1.0, 0], [-0.34, 0.98, 0], 0.036, 0.034, 8, iron, 0.35);
  m.rod([-0.33, 0.99, 0], [-0.37, 0.87, 0], 0.036, 0.042, 8, iron, 0.35);
  m.rod([0.02, 1.2, 0], [0.3, 1.32, 0.02], 0.018, 0.016, 6, iron, 0.4);
  m.rod([0.3, 1.32, 0.02], [0.52, 0.86, 0.03], 0.016, 0.02, 6, 0x8a8478, 0.6);
  m.pop();
  // the board stands behind it, and reads from the street on both sides
  for (const s of [1, -1]) {
    m.push().rotate(0, s > 0 ? 0 : Math.PI, 0).translate(s * -0.72, 0, 0);
    if (s > 0) baulk(m, [0, H - 0.1, 0], [0, 1.42, 0], 0.06, 0.05, 0x5a3c26, { caps: 2, seed: 7 });
    m.translate(0, 1.22, 0.028);
    slab(m, 0, 0, 0, 0.8, 0.36, 0.022, 0xd6c096, 'xXyYZ', 0.05);
    lettered(m, 'Sweet water', 0, 0.03, 0.0125, { tall: 0.09, col: 0x5a1a14, most: 0.7 });
    lettered(m, 'from the drifter', 0, -0.11, 0.0125, { tall: 0.058, col: 0x2a1a12, most: 0.68 });
    m.pop();
  }
}

/** The town board: two posts, a painted board under a little shingled cap, facing +z. `souls` is how many live here. */
export function townBoard(m: MeshBuilder, souls: number): void {
  const post = 0x5a3c26, blue = 0x24404c, cream = 0xf0dfb8, red = 0xa83a24;
  for (const x of [-0.98, 0.98]) baulk(m, [x, -0.2, 0], [x, 2.28, 0], 0.13, 0.13, post, { caps: 2, seed: 4 });
  slab(m, 0, 1.52, 0, 1.86, 1.12, 0.05, blue, 'xXyYzZ', 0.12);
  for (const s of [1, -1]) {
    m.push().translate(0, 1.52, 0).rotate(0, s > 0 ? 0 : Math.PI, 0).translate(0, 0, 0.0265);
    for (const [y, h] of [[0.52, 0.03], [-0.52, 0.03]] as const) pane(m, -0.88, 0.88, y - h / 2, y + h / 2, 0, cream);
    for (const x of [-0.88, 0.85]) pane(m, x, x + 0.03, -0.505, 0.505, 0, cream);
    m.translate(0, 0, 0.001);
    lettered(m, 'Brasscap', 0, 0.2, 0, { tall: 0.25, col: cream, most: 1.6, thick: 0.085 });
    lettered(m, `${souls}`, 0, -0.17, 0, { tall: 0.3, col: 0xf2b84a, most: 0.9, thick: 0.1 });
    lettered(m, 'and everybody counts', 0, -0.41, 0, { tall: 0.105, col: cream, most: 1.6 });
    m.pop();
  }
  for (const s of [1, -1]) {
    const eave: V3[] = [[-1.2, 2.2, s * 0.3], [1.2, 2.2, s * 0.3], [1.2, 2.46, 0], [-1.2, 2.46, 0]];
    face(m, s > 0 ? eave : [...eave].reverse(), [shade(red, 0.8), shade(red, 0.8), red, red]);
    face(m, (s > 0 ? [...eave].reverse() : eave).map(([x, y, z]): V3 => [x, y - 0.02, z]), shade(post, 0.6));
  }
}

/** The town clock: an iron column on a stone foot, and a drum with a dial to the north and one to the south. `h`, `min`: what they show. */
export function townClock(m: MeshBuilder, h: number, min: number): void {
  const iron = 0x24403a, stone = 0xa8755a, ink = 0x1c1414;
  slab(m, 0, 0.14, 0, 0.72, 0.36, 0.72, stone, 'xXYzZ', 0.04);
  turned(m, [[0.24, 0.3], [0.2, 0.42], [0.12, 0.5], [0.1, 1.0], [0.125, 1.04], [0.1, 1.1], [0.085, 2.55], [0.15, 2.66], [0.2, 2.78]], 12, iron, 0.35);
  // the drum lies on its side, its axis along z
  const [y, r, d] = [3.36, 0.6, 0.2];
  const n = 28;
  const at = (i: number, rr: number, z: number): V3 => [Math.sin((i / n) * Math.PI * 2) * rr, y + Math.cos((i / n) * Math.PI * 2) * rr, z];
  for (let i = 0; i < n; i++) {
    face(m, [at(i, r, d), at(i, r, -d), at(i + 1, r, -d), at(i + 1, r, d)], shade(iron, 0.8 + 0.5 * Math.max(0, Math.cos((i / n) * Math.PI * 2))));
    for (const s of [1, -1]) {
      const rim: V3[] = [at(i, r, s * d), at(i + 1, r, s * d), at(i + 1, r - 0.07, s * (d + 0.02)), at(i, r - 0.07, s * (d + 0.02))];
      face(m, s > 0 ? rim.reverse() : rim, BRASS);
      const dial: V3[] = [[0, y, s * (d + 0.012)], at(i, r - 0.068, s * (d + 0.012)), at(i + 1, r - 0.068, s * (d + 0.012))];
      // (a lamp behind white glass, brightest in the middle)
      face(m, s > 0 ? [dial[0]!, dial[2]!, dial[1]!] : dial, s > 0 ? [LAMP, GLOW, GLOW] : [LAMP, GLOW, GLOW]);
    }
  }
  slab(m, 0, y + r + 0.05, 0, 0.3, 0.12, 0.3, iron, 'xXyYzZ', 0.3);
  turned(m, [[0.12, y + r + 0.1], [0.05, y + r + 0.2], [0.075, y + r + 0.27], [0.02, y + r + 0.36], [0.004, y + r + 0.55]], 10, BRASS, 0.8);
  for (const s of [1, -1]) {
    m.push().translate(0, y, 0).rotate(0, s > 0 ? 0 : Math.PI, 0).translate(0, 0, d + 0.02);
    const mark = (a: number, r0: number, r1: number, w: number, z: number): void => {
      const [sx, cy] = [Math.sin(a), Math.cos(a)];
      const p = (rr: number, k: number): V3 => [sx * rr + cy * k, cy * rr - sx * k, z];
      face(m, [p(r0, w), p(r1, w * 0.7), p(r1, -w * 0.7), p(r0, -w)], ink);
    };
    for (let i = 0; i < 12; i++) mark((i / 12) * Math.PI * 2, i % 3 ? 0.43 : 0.38, 0.49, i % 3 ? 0.009 : 0.018, 0);
    mark(((h % 12) + min / 60) * (Math.PI / 6), -0.07, 0.28, 0.024, 0.006);
    mark((min / 60) * Math.PI * 2, -0.09, 0.43, 0.016, 0.012);
    m.pop();
  }
}

/** The rocket crate by the board: its lid off, the sticks standing in straw. */
export function rocketCrate(m: MeshBuilder): void {
  const wood = 0xb08a58;
  for (const [x, z, w, d] of [[0, 0.27, 0.62, 0.03], [0, -0.27, 0.62, 0.03], [0.295, 0, 0.03, 0.51], [-0.295, 0, 0.03, 0.51]] as const) slab(m, x, 0.2, z, w, 0.44, d, shade(wood, x ? 0.88 : 1), 'xXyYzZ', 0.04);
  slab(m, 0, 0.31, 0, 0.56, 0.02, 0.5, 0xd0a850, 'Y');
  for (let i = 0; i < 9; i++) {
    const [x, z] = [-0.18 + (i % 3) * 0.18 + 0.02 * ((i * 5) % 3), -0.15 + Math.floor(i / 3) * 0.15];
    const [tx, tz] = [x * 1.25, z * 1.25];
    const col = [0xb0342a, 0x2f5f8a, 0xe0c27a][i % 3]!;
    m.rod([x, 0.2, z], [tx, 0.62 + (i % 2) * 0.05, tz], 0.008, 0.008, 4, 0xcdb48a);
    m.rod([tx, 0.56 + (i % 2) * 0.05, tz], [tx * 1.08, 0.78 + (i % 2) * 0.05, tz * 1.08], 0.032, 0.032, 7, col, 0.1);
    m.rod([tx * 1.08, 0.78 + (i % 2) * 0.05, tz * 1.08], [tx * 1.1, 0.86 + (i % 2) * 0.05, tz * 1.1], 0.04, 0.002, 7, shade(col, 0.7), 0.1);
  }
  lettered(m, 'Rockets', 0, 0.16, 0.2865, { tall: 0.11, col: 0x6a1a14, most: 0.54 });
}
