import { MeshBuilder, shade, mixCol, type Col } from './build';
import { black, blue, lock, stamp, turned, worn } from './iron';
import { addFittings } from './fittings';
import type { Stock, Works } from './iron-finish';

type Gun = 'lever' | 'coachgun' | 'buffalo';

export function timber(m: MeshBuilder, wood: Col, stations: number[][]) {
  const start = m.count;
  m.push().rotate(Math.PI / 2, 0, 0);
  m.loft(stations.map(([z, y, rx, rz]) => ({
    p: [0, z, -y], rx, rz, col: wood, gloss: 0.18, twist: Math.sin(z * 19) * 0.05,
  })), 12, true, true, 0.5);
  m.pop();
  for (let j = 0; j < stations.length; j++) for (let i = 0; i < 12; i++) {
    const tone = 0.89 + 0.29 * Math.sin(i * 2.68 + j * 0.53);
    for (let c = 0; c < 3; c++) m.col[(start + j * 12 + i) * 4 + c] *= tone;
  }
}

/** Crowe's works put a brass box over the breech of one coach gun, and the shells fall in as they are wanted: the middle of its mouth, a little to the right of the eye's line. */
export const HOPPER = { id: 'coach_hopper', x: -0.009, y: 0.107, z: 0.077 } as const;
function hopper(m: MeshBuilder, { trim, steel }: Stock) {
  const brass = shade(trim, 0.7), edge = mixCol(brass, 0xf8edd4, 0.34);
  const wall = (y: number, rx: number, rz: number, col: Col) => ({ p: [HOPPER.x * (y - 0.048) / 0.06, y, HOPPER.z] as [number, number, number], rx: rx * Math.SQRT2, rz: rz * Math.SQRT2, col, gloss: 0.62 });
  m.loft([wall(0.048, 0.016, 0.022, shade(brass, 0.6)), wall(0.063, 0.017, 0.024, brass), wall(0.098, 0.029, 0.04, brass), wall(0.1, 0.031, 0.042, edge),
    wall(0.106, 0.031, 0.042, edge), wall(0.106, 0.027, 0.038, edge), wall(0.084, 0.022, 0.031, black)], 4, true, true, Math.PI / 4);
  // the next few lie in it crosswise, brass to the right
  for (const [x, y, z] of [[0, 0.094, -0.018], [0.002, 0.0965, 0.004], [-0.002, 0.093, 0.022]] as const) {
    m.rod([HOPPER.x + x + 0.016, y, HOPPER.z + z], [HOPPER.x + x - 0.012, y, HOPPER.z + z], 0.0095, 0.0095, 7, 0x9c2f22, 0.2);
    m.rod([HOPPER.x + x - 0.012, y, HOPPER.z + z], [HOPPER.x + x - 0.018, y, HOPPER.z + z], 0.0102, 0.0102, 7, 0xd9a441, 0.7);
  }
  // a finger that shakes them down, worked by the hammers
  m.rod([0.026, 0.05, 0.05], [0.024, 0.088, 0.044], 0.003, 0.003, 5, steel, 0.6);
}

export function longGun(m: MeshBuilder, cls: Gun, stock: Stock, work: Works, mask: number) {
  const { wood, steel, trim, grade } = stock;
  const lever = cls === 'lever', coach = cls === 'coachgun';
  const plate = lever ? shade(trim, 0.63) : mixCol(worn, trim, grade * 0.08);
  const edge = mixCol(plate, 0xf8edd4, 0.34);
  const tip = coach ? 0.61 : lever ? 0.83 : 1.01;
  const support = coach ? 0.26 : lever ? 0.34 : 0.36;
  const length = coach ? 0.3 : lever ? 0.34 : 0.36;
  const axis = coach ? 0.03 : lever ? 0.034 : 0.036;
  const end = coach ? 0.12 : lever ? 0.185 : 0.15;
  const width = coach ? 0.026 : lever ? 0.017 : 0.02;
  const top = coach ? 0.05 : lever ? 0.055 : 0.0615;
  const height = coach ? 0.06 : lever ? 0.066 : 0.075;
  const drop = lever ? 0.065 : coach ? 0.075 : 0.08;
  timber(m, wood, [
    [-length, -drop, 0.021, 0.06], [-length + 0.013, -drop, 0.024, 0.063],
    [-length * 0.59, -drop * 0.65, 0.022, 0.051], [-0.14, -0.029, 0.021, 0.047],
    [-0.092, -0.029, 0.019, 0.03], [-0.058, -0.018, 0.018, 0.03], [0.029, 0, 0.018, 0.026],
  ]);
  lock(m, 0, -drop, -length - 0.004, 0.041, 0.122, 0.012, lever ? black : trim, edge);
  lock(m, 0, top - height * 0.5, (0.015 + end) * 0.5, width * 2, height, end - 0.015, plate, edge, 0.006);
  lock(m, 0, top - 0.004, 0.012, 0.028, 0.008, 0.042, steel, worn);
  // A pair of flush pins and the gate recessed in each cheek.
  for (const side of [-1, 1]) {
    for (const z of [0.033, end - 0.024]) {
      m.rod([side * width, 0.011, z], [side * (width + 0.0016), 0.011, z], 0.005, 0.004, 7, trim, 0.6);
    }
    if (!coach) {
      lock(m, side * width, 0.03, 0.103, 0.002, 0.016, 0.05, black, worn, 0.001);
      m.box(side * (width + 0.0011), 0.028, 0.103, 0.0004, 0.004, 0.038, steel, 0.5);
    }
  }
  if (grade) stamp(m, lever ? 0.0623 : top + 0.0003, end * 0.56, width * 0.55, 0.022, grade > 1 ? trim : steel);
  if (lever) lock(m, 0, 0.058, 0.104, 0.026, 0.008, 0.146, blue, worn);
  if (coach) lock(m, 0, 0.052, 0.03, 0.011, 0.012, 0.05, trim, edge);
  if (!coach && !lever) {
    const sightStart = m.count;
    // Tang sight with daylight between the uprights.
    for (const x of [-0.005, 0.005]) m.box(x, 0.105, -0.01, 0.004, 0.11, 0.012, steel, 0.6);
    lock(m, 0, 0.16, -0.01, 0.024, 0.024, 0.006, steel, worn);
    m.rod([0, 0.16, -0.013], [0, 0.16, -0.014], 0.007, 0.005, 8, trim, 0.64);
    m.box(0, 0.16, -0.0145, 0.005, 0.005, 0.001, black, 0);
    work.sight = [sightStart, m.count, 0.05, -0.01];
  }
  if (lever) for (const side of [-1, 1]) {
    m.rod([width * side,0.045,0.058], [width * side,0.038,0.095], 0.0015, 0.0003, 4, edge, 0.73);
    m.rod([width * side,0.043,0.058], [width * side,0.036,0.095], 0.001, 0.0003, 4, shade(plate,0.34), 0.32);
  }
  m.rod([0, -0.004, lever ? 0.13 : 0.087], [0, -0.023, lever ? 0.123 : 0.079], 0.004, 0.003, 6, steel, 0.6);
  const loop = m.count;
  const bow = lever ? [[0.146,-0.012],[0.123,-0.036],[0.04,-0.05],[-0.034,-0.061],[-0.048,-0.053],[-0.037,-0.039],[0.058,-0.024],[0.105,-0.023],[0.107,-0.009]]
    : [[0.122,-0.008],[0.107,-0.026],[0.064,-0.032],[0.039,-0.023],[0.031,-0.008]];
  for (let i = 1; i < bow.length; i++) {
    const [z0, y0] = bow[i - 1], [z1, y1] = bow[i];
    m.rod([0, y0, z0], [0, y1, z1], 0.0048, 0.0048, 5, lever ? steel : trim, 0.63);
  }
  if (lever) work.lever = [loop, m.count, -0.011, 0.146];
  const hammer = m.count;
  for (const x of coach ? [-0.02, 0.02] : [lever ? 0 : 0.018]) {
    m.push().translate(x, top, coach ? 0.025 : lever ? 0.022 : 0.03).rotate(-0.7, 0, 0);
    lock(m, 0, 0.013, 0, 0.011, 0.029, 0.013, steel, worn);
    lock(m, 0, 0.026, -0.006, 0.013, 0.006, 0.022, steel, worn);
    m.pop();
  }
  work.hammer = [hammer, m.count, top, coach ? 0.025 : lever ? 0.022 : 0.03];
  const hinge = m.count;
  const r = coach ? 0.0144 : lever ? 0.0115 : 0.0165;
  for (const x of coach ? [-0.014, 0.014] : [0]) {
    turned(m, x, axis, coach ? 10 : 8, [
      [end - 0.003, r, black], [end + 0.01, r, steel], [tip - 0.012, r * 0.95, steel],
      [tip, r * 0.91, worn], [tip, r * 0.66, black], [tip - 0.01, r * 0.66, black],
    ]);
  }
  const band = coach ? 0.34 : lever ? 0.421 : 0.4;
  const rx = coach ? 0.03 : lever ? 0.021 : 0.024;
  timber(m, wood, [[end, 0.003, rx, 0.025], [end + 0.02, 0.006, rx, 0.028],
    [band - 0.024, 0.011, rx * 0.95, 0.024], [band, 0.011, rx * 0.88, 0.02]]);
  if (lever) {
    m.rod([0, 0.008, 0.418], [0, 0.008, 0.78], 0.009, 0.009, 8, steel, 0.63);
    lock(m, 0, 0.052, 0.3, 0.012, 0.014, 0.006, steel, worn);
  }
  if (!coach) lock(m, 0, 0.017, band, rx * 2, 0.053, 0.014, trim, edge);
  const sight = coach ? 0.59 : lever ? 0.8 : 0.975;
  lock(m, 0, coach ? 0.046 : lever ? 0.05 : 0.063, sight, 0.006, coach ? 0.008 : lever ? 0.014 : 0.026, 0.015, trim, edge);
  if (coach) {
    addFittings(m, cls, mask & 3);
    // (one fed from a hopper is never broken open)
    if (stock.id === HOPPER.id) hopper(m, stock);
    else work.hinge = [hinge, m.count, -0.01, end];
  }
  return { tip, support };
}
