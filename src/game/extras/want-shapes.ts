// The shapes of what the money buys (wants.ts stands them up). Vertex colours only, each a few hundred triangles.
import { shade, type Col, type MeshBuilder } from '../../chars/build';
import { face, pane, slab, turned, wire, type V3 } from '../../world/props/joinery';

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
