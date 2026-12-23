// Blued steel and worn walnut in grip space. The sights, pins and cuts in
// the steel live in the same draw as the lock. Measurements are in metres.
import { MeshBuilder, mixCol, shade, type Col } from './build';

import type { Stock, Works } from './iron-finish';

export type IronLook = 'a' | 'b' | 'c';
export function ironLook(grade = 0): IronLook {
  const look = typeof location !== 'undefined' && new URLSearchParams(location.search).get('iron');
  return look === 'a' || look === 'b' || look === 'c' ? look : grade >= 2 ? 'c' : 'b';
}

type Point = [number, number, number];
export const blue = 0x30303f, worn = 0x878597, black = 0x181521;
// About #4a2818 in the swatch. Keep the heel dark even in the sunset.
const walnut = 0x4a2818;

// Eight corners and two bevels. Leave the broad flats dark enough for
// the sky to catch on the thinner edges.
export function lock(m: MeshBuilder, x: number, y: number, z: number, w: number, h: number, d: number, c: Col, lip: Col, bevel = 0.002) {
  const r = Math.min(bevel, w * 0.22, h * 0.22, d * 0.22);
  const start = m.count;
  for (const i of [0, 1, 2, 3]) {
    const end = i === 0 || i === 3;
    const a = w / 2 - (end ? r : 0), b = d / 2 - (end ? r : 0);
    const v = y + (i < 2 ? -1 : 1) * (h / 2 - (end ? 0 : r));
    const t = Math.min(a, b, r * 1.5);
    const corners = [[a, b-t], [a-t, b], [-a+t, b], [-a, b-t], [-a, -b+t], [-a+t, -b], [a-t, -b], [a, -b+t]];
    for (const [dx, dz] of corners)
      m.vert(x + dx, v, z + dz, end ? i === 3 ? lip : shade(c, 0.55) : c, end ? 0.76 : 0.53);
  }
  for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) {
    const a = start + k * 8 + i, b = start + k * 8 + ((i + 1) % 8);
    m.tri(a, a + 8, b).tri(b, a + 8, b + 8);
  }
  for (let i = 1; i < 7; i++) {
    m.tri(start, start + i, start + i + 1);
    m.tri(start + 24, start + i + 25, start + i + 24);
  }
}

/** A turned piece along the bore. Stations are depth, radius, metal. */
export function turned(m: MeshBuilder, x: number, y: number, sides: number, profile: [number, number, Col][]) {
  m.push().translate(x, y, 0).rotate(Math.PI / 2, 0, 0);
  m.loft(profile.map(([z, r, col]) => ({ p: [0, z, 0], rx: r, rz: r, col, gloss: 0.64 })), sides, true, true, 0.5);
  m.pop();
}

// The pale heart and dark winter grain follow the taper, including around
// the rounded heel. A pair of escutcheons is let into the cheeks.
function handle(m: MeshBuilder, wood: Col, brass: Col, grain: boolean) {
  const rings = [
    [-0.084, 0.014, 0.021, 0.013], [-0.08, 0.017, 0.024, 0.012],
    [-0.076, 0.017, 0.025, 0.009], [-0.064, 0.016, 0.023, 0.004],
    [-0.043, 0.0145, 0.021, -0.001], [-0.02, 0.014, 0.02, 0], [0.006, 0.016, 0.023, 0],
  ];
  const count = grain ? 16 : 8;
  m.push().translate(0, -0.012, -0.012).rotate(0.29, 0, 0);
  const start = m.count;
  m.loft(rings.map(([y, rx, rz, z], i) => ({
    p: [0, y, z], rx, rz, col: i < 2 ? brass : wood, gloss: i < 2 ? 0.74 : 0.18,
    twist: Math.sin(y * 45) * 0.072,
  })), count);
  if (grain) {
    for (let j = 2; j < rings.length; j++) for (let i = 0; i < count; i++) {
      const tone = 0.94 + 0.57 * Math.cos(i * 2.86 + j * 0.45);
      for (let k = 0; k < 3; k++) m.col[4 * (start + j * count + i) + k] *= tone;
    }
    m.rod([-0.0165, -0.025, -0.009], [0.0165, -0.025, -0.009], 0.0048, 0.0048, 8, brass, 0.68);
  }
  m.pop();
}

// A split lozenge on the top strap, framed by two hairlines. The
// smaller cuts are broad at the outside and taper into the centre.
export function stamp(m: MeshBuilder, y: number, z: number, width: number, length: number, color: Col) {
  for (const s of [-1, 1]) {
    m.box(s * width, y, z, 0.001, 0.0006, length * 2.2, color, 0.43);
    for (const t of [-1, 1]) {
      const p: Point = [s * width * 0.75, y, z];
      m.poly([p, [0, y, z + t * length], [s * width * 0.38, y, z]], color, 0.43, 0, true);
    }
  }
  m.box(0, y, z, 0.002, 0.0008, length * 0.72, color, 0.6);
}

export function navy(m: MeshBuilder, accent: Col, look: IronLook, stock?: Stock, work: Works = {}) {
  const blue = stock?.steel ?? 0x30303f;
  const round = look !== 'a';
  const brass = round ? shade(accent, 0.67) : accent;
  const shine = mixCol(accent, 0xffe9b9, 0.29);
  const patina = shade(brass, round ? 0.31 : 0.76);
  handle(m, stock?.wood ?? walnut, brass, round);
  // Standing breech, upper strap and bottom rail.
  lock(m, 0, 0.024, -0.008, 0.035, 0.053, 0.025, blue, worn, 0.003);
  lock(m, 0, 0.054, 0.029, 0.026, 0.01, 0.109, blue, 0x656477);
  lock(m, 0, 0.001, 0.039, 0.024, 0.009, 0.092, blue, worn);
  lock(m, 0, 0.026, 0.08, 0.028, 0.05, 0.016, blue, worn);
  // Bore, blackened recess and brass front blade. The rear sight has
  // a narrow notch on purpose — keep the strip above the bore clear.
  turned(m, 0, 0.04, round ? 12 : 8, [
    [0.077, 0.014, black], [0.092, 0.013, blue], [0.269, 0.0115, 0x424055],
    [0.277, 0.0115, worn], [0.28, 0.0095, worn], [0.28, 0.0069, black], [0.275, 0.0068, black],
  ]);
  // Narrow polished ridge. It catches the sky above the bluing.
  m.poly([[-0.002, 0.0535, 0.088], [0.001, 0.0535, 0.088], [0.001, 0.0514, 0.27], [-0.001, 0.0514, 0.27]], 0xb1acb4, 0.55, 0, true);
  m.rod([0, 0.021, 0.084], [0, 0.021, 0.203], 0.007, 0.0055, 8, blue, 0.67);
  lock(m, 0, 0.058, 0.262, 0.006, 0.014, 0.015, brass, shine);
  for (const s of [-1, 1]) m.box(s * 0.008, 0.06, -0.015, 0.007, 0.006, 0.01, blue, 0.55);
  // Bow and trigger shoe. Darken the joins instead of painting the
  // whole guard bright gold.
  const bow = [[0.01, -0.003], [0.021, -0.019], [0.031, -0.023], [0.06, -0.022], [0.071, -0.015], [0.073, 0.001]];
  for (let i = 1; i < bow.length; i++) {
    const [a, b] = bow[i - 1], [c, d] = bow[i];
    m.rod([0, b, a], [0, d, c], 0.004, 0.004, 5, i === 1 || i === 5 ? patina : brass, 0.66);
  }
  m.rod([0, 0, 0.043], [0, -0.014, 0.037], 0.0036, 0.0027, 5, worn, 0.4);
  if (look === 'c') {
    stamp(m, 0.0592, 0.027, 0.009, 0.025, shine);
    stamp(m, 0.0529, 0.139, 0.0035, 0.031, brass);
    if (stock?.id !== 'rev_psalm_and_verse') for (const s of [-1, 1]) {
      m.push().translate(s * 0.0177, 0.025, -0.008).rotate(0, 0, -s * Math.PI / 2);
      stamp(m, 0, 0, 0.016, 0.008, brass);
      m.pop();
    }
  }
  if (stock?.id === 'rev_psalm_and_verse') {
    // Matched sheet-music inlay. Two notes joined by a single beam.
    for (const side of [-1, 1]) {
      m.push().translate(side * 0.018, 0.025, -0.008).rotate(0, 0, -side * Math.PI / 2);
      m.box(0.009, 0, 0, 0.0025, 0.001, 0.012, shine, 0.56);
      for (const z of [-0.005, 0.005]) {
        m.box(0.001, 0, z, 0.016, 0.001, 0.0015, shine, 0.56);
        m.rod([-0.007, 0, z], [-0.007, 0.001, z], 0.003, 0.0027, 6, shine, 0.6);
      }
      m.pop();
    }
  }
  const wheel = m.count;
  // The cylinder face and the six recessed chambers.
  turned(m, 0, 0.026, round ? 18 : 8, [
    [0.005, 0.024, black], [0.007, 0.027, brass], [0.01, 0.027, patina],
    [0.013, 0.027, 0x555163], [0.067, 0.027, 0x635d66], [0.069, 0.027, brass], [0.071, 0.024, patina],
  ]);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, x = Math.sin(a), y = Math.cos(a);
    m.push().translate(0.016 * x, 0.026 + 0.016 * y, 0).rotate(0, 0, -a);
    m.rod([0, 0, 0.004], [0, 0, 0.006], 0.0068, 0.007, 7, brass, 0.56);
    if (round) {
      m.rod([0, 0, 0.0034], [0, 0, 0.004], 0.0032, 0.0032, 6, patina, 0.32);
      m.rod([0, 0.0106, 0.021], [0, 0.0106, 0.056], 0.003, 0.002, 5, 0x343140, 0.58);
    }
    m.pop();
  }
  work.cylinder = [wheel, m.count, 0.026, 0];
  const hammer = m.count;
  m.push().translate(0, 0.044, -0.02).rotate(-0.6, 0, 0);
  lock(m, 0, 0.017, 0, 0.011, 0.037, 0.012, 0x4c495a, worn);
  lock(m, 0, 0.032, -0.004, 0.013, 0.008, 0.017, 0x555265, worn);
  if (round) for (let i = 0; i < 3; i++) m.box(0, 0.0362, -0.01 + i * 0.004, 0.01, 0.001, 0.0015, black, 0.2);
  m.pop();
  work.hammer = [hammer, m.count, 0.044, -0.02];
  return { tip: 0.28 };
}
