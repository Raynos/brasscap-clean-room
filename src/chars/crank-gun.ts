// A gun you grind like coffee: a cluster of short barrels in a brass housing,
// a drum lying flat on top, and a crank on the left cheek for the off hand.
// Grip space, as the other guns: the bore down +z, sights up, metres.
import { MeshBuilder, mixCol, shade, type Col } from './build';
import { black, lock, stamp, turned, worn } from './iron';
import { timber } from './long-guns';
import type { Stock, Works } from './iron-finish';
import { collar, CRANK, DRUM, MUZZLE, RING, SHAFT, SIGHT } from './crank-parts';

/** What a named one is painted: the drum, the plate the crank stands on, the handle. */
const PAINT: Record<string, { drum?: Col; plate?: Col; handle?: Col }> = {
  crank_organ: { drum: 0x7a2a20, plate: 0x274437, handle: 0xb98a4e },
  crank_undertaker: { drum: 0x2b2731, plate: 0x1d1a22, handle: 0x17131a },
  crank_twelve: { drum: 0x3a1f2a, plate: 0x2a1720 },
};

export function crankGun(m: MeshBuilder, stock: Stock, work: Works) {
  const { wood, steel, trim, grade, id } = stock;
  const paint = PAINT[id] ?? {};
  const brass = shade(trim, 0.63), edge = mixCol(brass, 0xf8edd4, 0.34), groove = shade(brass, 0.3);
  // the stock is the coach gun's, a hand shorter in the neck: the same hands hold it
  timber(m, wood, [
    [-0.3, -0.075, 0.021, 0.06], [-0.287, -0.075, 0.024, 0.063], [-0.177, -0.049, 0.022, 0.051],
    [-0.14, -0.029, 0.021, 0.047], [-0.092, -0.029, 0.019, 0.03], [-0.058, -0.018, 0.018, 0.03], [0.029, 0, 0.018, 0.026],
  ]);
  lock(m, 0, -0.075, -0.304, 0.041, 0.122, 0.012, trim, edge);
  // ---- the housing, and the frame it lies in
  turned(m, 0, SHAFT, 12, [
    [0.006, 0.02, groove], [0.012, 0.034, brass], [0.024, 0.042, edge], [0.04, 0.042, groove], [0.044, 0.042, brass],
    [0.158, 0.042, brass], [0.16, 0.0455, edge], [0.174, 0.0455, edge], [0.176, 0.042, brass], [0.19, 0.0395, black],
  ]);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3, x = Math.sin(a) * 0.033, y = SHAFT + Math.cos(a) * 0.033;
    m.rod([x, y, 0.004], [x, y, 0.016], 0.004, 0.004, 4, worn, 0.6);
  }
  lock(m, 0, -0.005, 0.09, 0.03, 0.02, 0.165, steel, worn);
  // (Bess's has a glass there)
  if (grade && id !== 'crank_safety_valve') stamp(m, SHAFT + 0.0424, 0.143, 0.012, 0.009, grade > 1 ? trim : steel);
  m.rod([0, -0.006, 0.087], [0, -0.025, 0.079], 0.004, 0.003, 4, steel, 0.6);
  const bow = [[0.122, -0.01], [0.107, -0.028], [0.064, -0.034], [0.039, -0.025], [0.031, -0.01]];
  for (let i = 1; i < bow.length; i++) {
    const [z0, y0] = bow[i - 1]!, [z1, y1] = bow[i]!;
    m.rod([0, y0!, z0!], [0, y1!, z1!], 0.0048, 0.0048, 5, trim, 0.63);
  }
  // a rail under the barrels carries the front band, and the band their far end
  m.box(0, -0.013, 0.31, 0.013, 0.012, 0.3, steel, 0.6);
  collar(m, 0.43, 0.452, 0.0405, 0.0465, 12, brass, edge);
  // a leaf and a blade, both out to the left
  m.box(SIGHT.x, SIGHT.y - 0.017, 0.178, 0.0055, 0.02, 0.005, steel, 0.6);
  for (const s of [-1, 1]) m.box(SIGHT.x + s * 0.0045, SIGHT.y - 0.003, 0.178, 0.003, 0.012, 0.004, worn, 0.6);
  m.rod([SIGHT.x * 0.78, SIGHT.y - 0.017, SIGHT.z], [SIGHT.x, SIGHT.y, SIGHT.z], 0.004, 0.0024, 5, trim, 0.66);
  // ---- what turns with the shots
  const n = id === 'crank_twelve' ? 12 : 6;
  const r = n > 6 ? 0.0066 : 0.0098;
  const first = m.count;
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n;
    turned(m, Math.sin(a) * RING, SHAFT + Math.cos(a) * RING, n > 6 ? 5 : 7, [
      [0.188, r, black], [0.2, r, steel], [MUZZLE, r * 0.94, worn], ...(n > 6 ? [] : [[MUZZLE, r * 0.62, black] as [number, number, Col]]), [MUZZLE - 0.004, r * 0.58, black],
    ]);
  }
  m.rod([0, SHAFT, 0.186], [0, SHAFT, MUZZLE - 0.018], 0.0085, 0.0085, 6, worn, 0.6);
  for (const [z, R] of [[0.3, 0.0385], [0.496, 0.0398]] as const) collar(m, z, z + 0.009, R - 0.01, R, 10, brass, edge);
  work.barrels = [first, m.count, SHAFT, 0];
  work.count = n;
  // ---- the crank
  const plate = paint.plate ?? steel;
  lock(m, 0.043, CRANK.y, CRANK.z, 0.02, 0.052, 0.062, plate, paint.plate ? trim : worn, 0.003);
  m.rod([0.052, CRANK.y, CRANK.z], [0.063, CRANK.y, CRANK.z], 0.019, 0.016, 10, brass, 0.64);
  const crank = m.count;
  m.rod([0.062, CRANK.y, CRANK.z], [0.076, CRANK.y, CRANK.z], 0.0105, 0.009, 7, worn, 0.6);
  lock(m, 0.069, CRANK.y - CRANK.r / 2, CRANK.z, 0.007, CRANK.r + 0.018, 0.014, steel, worn);
  m.rod([0.066, CRANK.y - CRANK.r, CRANK.z], [0.16, CRANK.y - CRANK.r, CRANK.z], 0.0042, 0.0042, 5, worn, 0.6);
  m.push().translate(0, CRANK.y - CRANK.r, CRANK.z).rotate(0, 0, -Math.PI / 2);
  const grip = paint.handle ?? wood;
  m.loft([[0.077, 0.0125, trim], [0.083, 0.0105, grip], [0.1, 0.0135, grip], [0.132, 0.0132, grip], [0.151, 0.0105, grip], [0.156, 0.0125, trim]].map(([y, k, c]) =>
    ({ p: [0, y as number, 0], rx: k as number, rz: k as number, col: c as Col, gloss: c === grip ? 0.24 : 0.66 })), 7);
  m.pop();
  work.crank = [crank, m.count, CRANK.y, CRANK.z];
  // ---- the drum, on its well
  m.rod([DRUM.x * 0.55, SHAFT + 0.026, DRUM.z], [DRUM.x, DRUM.y, DRUM.z], 0.03, 0.025, 10, steel, 0.5);
  const drum = m.count;
  const skin = paint.drum ?? shade(steel, 1.25), rim = brass;
  const at = (y: number, R: number, col: Col, gloss = 0.6) => ({ p: [DRUM.x, y, DRUM.z] as [number, number, number], rx: R, rz: R, col, gloss });
  m.loft([
    at(DRUM.y, DRUM.r - 0.005, shade(steel, 0.7)), at(DRUM.y + 0.002, DRUM.r, rim), at(DRUM.y + 0.0075, DRUM.r - 0.001, edge), at(DRUM.y + 0.008, DRUM.r - 0.002, skin, 0.4),
    at(DRUM.top - 0.008, DRUM.r - 0.002, skin, 0.4), at(DRUM.top - 0.0075, DRUM.r, edge), at(DRUM.top - 0.001, DRUM.r - 0.004, rim),
    at(DRUM.top - 0.003, DRUM.r - 0.009, skin, 0.4), at(DRUM.top - 0.001, 0.018, skin, 0.4), at(DRUM.top + 0.002, 0.015, rim),
  ], 16);
  // ribs over the lanes the rounds lie in; one is bright, and tells how far round it has gone
  for (let i = 0; i < 10; i++) {
    m.push().translate(DRUM.x, 0, DRUM.z).rotate(0, (i * Math.PI) / 5, 0);
    m.box(0, DRUM.top - 0.0018, DRUM.r * 0.58, i ? 0.004 : 0.008, 0.0032, DRUM.r * 0.5, i ? shade(rim, 0.8) : 0xf4e3b4, i ? 0.5 : 0.7);
    m.pop();
  }
  m.push().translate(DRUM.x, DRUM.top + 0.002, DRUM.z);
  m.box(0, 0.002, 0, 0.022, 0.007, 0.006, worn, 0.6);
  m.pop();
  work.drum = [drum, m.count, DRUM.x, DRUM.z];
  if (id === 'crank_safety_valve') {
    // off her engine, and still at work: the glass that told her how near she was
    m.push().translate(-0.03, SHAFT + 0.05, 0.01).rotate(-1, 0, 0);
    m.cyl(0, -0.012, 0.002, 0, 0.015, 0.016, 8, trim, 0.7);
    m.cyl(0, 0.002, 0.0028, 0, 0.013, 0.013, 8, 0xe9e2cc, 0.2);
    m.push().rotate(0, 2.2, 0).box(0, 0.0034, 0.005, 0.0018, 0.0012, 0.013, 0xa52a1a, 0.2).pop();
    m.pop();
  }
  return { tip: MUZZLE };
}
