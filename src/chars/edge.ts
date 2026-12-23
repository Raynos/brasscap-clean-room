// The weapons held below the eye. All positions are before the wrist tilt.
import { MeshBuilder, mixCol, shade, type Col } from './build';
import type { Stock } from './iron-finish';
import { lock, stamp, turned } from './iron';
import type { WeaponClass } from '../game/defs';

type Point = [number, number, number];
const tau = Math.PI * 2;

function scales(m: MeshBuilder, stock: Stock, from: number, to: number, r: number) {
  const { wood, trim, grade } = stock;
  turned(m, 0, 0, 9, [
    [from, r * 0.78, trim], [from + 0.004, r * 1.07, trim],
    [from + 0.012, r * 1.09, wood], [from + 0.029, r, shade(wood, 1.32)],
    [(to + from) / 2, r * 0.93, wood], [to - 0.019, r * 1.1, shade(wood, 1.18)],
    [to - 0.012, r * 1.13, trim], [to, r * 1.06, shade(trim, 0.64)],
  ]);
  for (let j = 0; j < 2 + grade; j++) {
    const z = from + (to - from) * (j + 1) / (3 + grade);
    m.rod([-r * 1.08, 0, z], [r * 1.08, 0, z], 0.0038, 0.0038, 7, trim, 0.68);
  }
}

// A high ridge and a pale cutting bevel. Each station carries the
// distance up the blade, spine, belly and half-thickness.
function grind(m: MeshBuilder, stock: Stock, stations: number[][]) {
  const flat = mixCol(stock.steel, 0xbbaea8, 0.58);
  const edge = mixCol(flat, 0xfff3d3, 0.71);
  m.grid(stations.map(([z, top, bottom, r]) => {
    const f = (x: number, t: number, col: Col) => ({ p: [x, top + (bottom - top) * t, z] as Point, col, gloss: 0.76 });
    return [f(r * 0.68, 0, edge), f(r, 0.12, flat), f(r, 0.53, flat),
      f(r * 0.48, 0.86, shade(flat, 0.72)), f(0, 1, edge),
      f(-r * 0.48, 0.86, shade(flat, 0.72)), f(-r, 0.53, flat), f(-r, 0.12, flat), f(-r * 0.68, 0, edge)];
  }), true, false);
  if (stock.grade >= 2) for (const side of [-1, 1]) {
    m.push().translate(0.0052 * side, 0.003, 0.123).rotate(0, 0, -side * Math.PI / 2);
    stamp(m, 0, 0, 0.006, 0.027, stock.trim);
    m.pop();
  }
}

function blade(m: MeshBuilder, stock: Stock, sabre: boolean) {
  const { trim, wood } = stock;
  const edge = mixCol(trim, 0xfff2bf, 0.36);
  scales(m, stock, sabre ? -0.078 : -0.067, 0.061, 0.017);
  lock(m, 0, -0.004, 0.065, sabre ? 0.041 : 0.026, 0.08, 0.013, trim, edge);
  if (!sabre) {
    grind(m, stock, [[0.069,0.02,-0.028,0.005],[0.22,0.021,-0.028,0.005],
      [0.25,0.021,-0.027,0.0048],[0.29,0.011,-0.022,0.004],[0.327,0.005,-0.009,0.002],[0.345,0.002,0.002,0]]);
    return { tip: 0.345, base: 0.07 };
  }
  for (let i = 0; i < 7; i++) {
    const z = -0.061 + 0.017 * i;
    turned(m, 0, 0, 8, [[z,0.017,wood],[z+0.004,0.019,shade(wood,1.48)],[z+0.016,0.017,wood]]);
  }
  m.blob(0, 0, -0.078, 0.022, 0.022, 0.021, 9, 4, trim, 0.64);
  const bow = (t: number): Point => [0, -0.02 - 0.043 * Math.sin(t * Math.PI), 0.074 * Math.cos(t * Math.PI) - 0.004];
  for (let i = 0; i < 10; i++) m.rod(bow(i / 10), bow((i + 1) / 10), 0.006, 0.006, 6, trim, 0.57);
  const stations = Array.from({ length: 14 }, (_, i) => {
    const t = i / 13, y = 0.016 + 0.077 * t * t * t;
    return [0.072 + t * 0.858, y, y - (i === 13 ? 0 : 0.035 - 0.013 * t), i === 13 ? 0 : 0.005];
  });
  grind(m, stock, stations);
  return { tip: 0.93, base: 0.12 };
}

export function edgeTool(m: MeshBuilder, cls: WeaponClass, stock: Stock) {
  if (cls === 'knife' || cls === 'sabre') return blade(m, stock, cls === 'sabre');
  const { steel, trim, grade } = stock;
  const iron = mixCol(steel, 0x7d726b, 0.47), bright = mixCol(iron, 0xe1cbaa, 0.58);
  const pick = cls === 'pick', hatchet = cls === 'hatchet';
  const z = hatchet ? 0.31 : pick ? 0.66 : 0.74;
  const r = hatchet ? 0.016 : 0.021;
  scales(m, stock, hatchet ? -0.11 : pick ? -0.3 : -0.34, z - 0.027, r);
  lock(m, 0, 0, z, r * 3.32, 0.083, 0.084, iron, bright, 0.009);
  turned(m, 0, 0, 8, [[z - 0.067,r,iron],[z - 0.059,r * 1.35,trim],[z - 0.039,r * 1.35,iron]]);
  turned(m, 0, 0, 8, [[z + 0.04,r*1.1,trim],[z + 0.048,r,bright]]);
  if (grade) for (const side of [-1, 1]) {
    m.push().translate(side * r * 1.67, 0, z).rotate(0, 0, -side * Math.PI / 2);
    stamp(m, 0, 0, 0.022, 0.027, trim);
    m.pop();
  }
  if (hatchet) {
    m.loft([
      { p: [0,-0.135,0.32], rx: 0.002, rz: 0.073, col: bright },
      { p: [0,-0.12,0.32], rx: 0.008, rz: 0.069, col: iron },
      { p: [0,-0.079,0.322], rx: 0.016, rz: 0.048, col: steel },
      { p: [0,-0.024,0.31], rx: 0.02, rz: 0.036, col: iron },
    ], 8);
    lock(m, 0, 0.046, z, 0.04, 0.023, 0.046, steel, bright);
    return { tip: 0.39, base: 0.2 };
  }
  for (const s of [-1, 1]) {
    m.push().translate(0, 0, z).rotate(0, 0, s < 0 ? Math.PI : 0);
    if (pick) {
      const tooth = stock.id === 'pick_silvertooth' && s > 0;
      m.loft([
        { p: [0,0.024,0], rx: 0.028, rz: 0.032, col: iron },
        { p: [0,0.072,0], rx: 0.022, rz: 0.025, col: steel },
        { p: [0,0.18,-0.019], rx: 0.016, rz: 0.018, col: iron },
        { p: [0,0.22,-0.032], rx: 0.014, rz: 0.015, col: tooth ? trim : iron },
        { p: [0,0.26,-0.05], rx: 0.01, rz: 0.012, col: tooth ? 0xc2d7ed : iron },
        { p: [0,s > 0 ? 0.34 : 0.3,-0.08], rx: s > 0 ? 0.001 : 0.021, rz: 0.002, col: tooth ? 0xffffff : bright },
      ], 8);
    } else {
      lock(m, 0, 0.111, 0, 0.064, 0.155, 0.065, steel, iron, 0.009);
      lock(m, 0, 0.186, 0, 0.071, 0.027, 0.072, iron, bright, 0.006);
    }
    m.pop();
  }
  return pick ? { tip: 0.7, base: 0.35, support: -0.24 } : { tip: 0.8, base: 0.4, support: -0.26 };
}

export function charge(m: MeshBuilder, stock: Stock) {
  const red = 0xa72822;
  for (const [x, y] of [[0,0.018],[-0.017,-0.011],[0.017,-0.011]]) {
    turned(m, x, y, 10, [[-0.1,0.013,0x792321],[-0.095,0.017,red],[0.081,0.017,red],
      [0.093,0.016,0xc94531],[0.098,0.012,stock.wood],[0.103,0.011,stock.wood]]);
  }
  turned(m, 0, 0, 10, [[-0.022,0.036,0x351a14],[-0.019,0.039,stock.wood],
    [0.013,0.039,stock.wood],[0.018,0.036,0x351a14]]);
  if (stock.grade) lock(m, 0, 0.038, 0, 0.023, 0.006, 0.021, stock.trim, stock.wood);
  const fuse: Point[] = [[0,0.018,0.101],[0,0.022,0.116],[0.002,0.033,0.129],[0.006,0.048,0.14],[0.01,0.05,0.15]];
  for (let i = 1; i < fuse.length; i++) m.rod(fuse[i-1], fuse[i], 0.005, 0.005, 6, i % 2 ? 0xb88146 : 0x896436, 0.16);
  m.blob(0.01, 0.052, 0.152, 0.01, 0.01, 0.01, 5, 3, [6,3.2,0.8], 0);
  return { tip: 0.15 };
}

export function coil(m: MeshBuilder, stock: Stock) {
  const hemp = mixCol(0xbe8746, 0xe1c69a, stock.grade * 0.16);
  for (let k = 0; k < 4; k++) {
    const r = 0.15 + k * 0.006;
    m.grid(Array.from({ length: 29 }, (_, i) => {
      const a = tau * i / 28;
      return Array.from({ length: 8 }, (_, j) => {
        const b = tau * j / 8 + a * 2;
        const d = r + Math.cos(b) * 0.011;
        return { p: [(k - 1.5) * 0.02 + Math.sin(b) * 0.011, d * Math.cos(a) - r, d * Math.sin(a)] as Point,
          col: shade(hemp, j % 2 ? 0.64 : 1.18), gloss: 0.08 };
      });
    }), true, false);
  }
  for (let i = -1; i <= 1; i++) {
    const z = 0.111 + i * 0.014;
    m.rod([0,-0.047+i*0.015,z-0.009], [0,-0.047+i*0.015,z+0.009], 0.046, 0.046, 9, stock.wood, 0.26);
  }
  m.rod([-0.048,-0.045,0.11],[0.048,-0.045,0.11],0.006,0.006,7,stock.trim,0.5);
  return { tip: 0.2 };
}
