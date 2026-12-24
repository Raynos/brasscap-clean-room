// The small things off the road (data/wayside.ts), one shape for each kind. Bright or tall enough to be picked out of the
// scrub at twenty metres, and nothing in them that a text would have to explain away. Origin on the ground, front +z.
import type * as THREE from 'three';
import { MeshBuilder, shade, type Col } from '../../chars/build';
import { Rng } from '../../core/noise';
import { snag, steerSkull } from '../../world/props/nature';
import { cartWheel, crate, WOOD } from '../../world/props/town';
import type { WaysideKind } from '../data/wayside';

const BONE = 0xe2d6bc;
const ROCK = 0x8a5a44;
const IRON: Col = 0x34302d;
const TIN: Col = [0.95, 0.95, 0.98];
const RAG: Col = 0xc2412c;
const LEATHER = 0x7a4426;
const PAPER: Col = [1.25, 1.18, 1.0];
const INK: Col = 0x3a2c22;

const stone = (m: MeshBuilder, x: number, z: number, r: number, y = 0, col: Col = ROCK) => m.blob(x, y + r * 0.45, z, r, r * 0.65, r * 0.85, 6, 3, col, 0);
/** A few lines of writing on a board that faces +z. */
const writing = (m: MeshBuilder, y: number, z: number, w: number, rows: number) => {
  for (let i = 0; i < rows; i++) m.box((i % 2) * 0.02 - 0.01, y - i * 0.075, z, w * (0.95 - (i % 3) * 0.2), 0.022, 0.006, INK, 0);
};

const MODEL: Record<WaysideKind, (m: MeshBuilder) => void> = {
  fire(m) {
    for (let i = 0; i < 9; i++) stone(m, Math.cos(i * 0.698) * 0.52, Math.sin(i * 0.698) * 0.52, 0.15 + (i % 3) * 0.02, 0, shade(0x7d7068, 0.85 + (i % 2) * 0.3));
    m.blob(0, 0.02, 0, 0.44, 0.07, 0.44, 9, 2, 0xb9b2a8, 0);
    for (const a of [0.4, 1.7, 2.6]) m.rod([Math.cos(a) * -0.34, 0.08, Math.sin(a) * -0.34], [Math.cos(a) * 0.34, 0.13, Math.sin(a) * 0.34], 0.05, 0.035, 5, 0x231c18, 0);
    // three sticks, and the pot still hanging
    for (let i = 0; i < 3; i++) m.rod([Math.cos(i * 2.09 + 0.5) * 0.7, -0.1, Math.sin(i * 2.09 + 0.5) * 0.7], [Math.cos(i * 2.09 + 0.5) * -0.06, 1.3, Math.sin(i * 2.09 + 0.5) * -0.06], 0.032, 0.022, 5, WOOD.grey, 0);
    m.rod([0, 1.2, 0], [0, 0.66, 0], 0.01, 0.01, 4, IRON, 0.3);
    m.cyl(0, 0.36, 0.64, 0, 0.17, 0.13, 8, 0x3d6a86, 0.5);
    m.rod([0.12, 0.44, 0], [0.27, 0.6, 0], 0.035, 0.02, 5, 0x3d6a86, 0.5);
    m.blob(0, 0.65, 0, 0.13, 0.04, 0.13, 8, 2, shade(0x3d6a86, 1.3), 0.5);
  },
  mule(m) {
    for (let i = 0; i < 7; i++) m.blob(0, 0.2 + Math.sin(i * 0.5) * 0.05, -0.75 + i * 0.22, 0.09, 0.09, 0.09, 5, 3, shade(BONE, 0.88 + (i % 2) * 0.16), 0.1);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const z = -0.32 + i * 0.2;
      m.rod([0, 0.22, z], [s * 0.36, 0.56 - Math.abs(i - 2) * 0.05, z + 0.03], 0.036, 0.03, 5, BONE, 0.1);
      m.rod([s * 0.36, 0.56 - Math.abs(i - 2) * 0.05, z + 0.03], [s * 0.3, 0.02, z + 0.1], 0.03, 0.016, 5, shade(BONE, 0.92), 0.1);
    }
    m.taper(0.1, 0.17, 1.05, 0.2, 0.2, 0.56, 0.55, 0.6, BONE, 0.1);
    m.box(0.21, 0.22, 0.95, 0.03, 0.06, 0.07, INK, 0);
    for (const [x, z, a] of [[0.5, 0.75, 0.4], [-0.55, -0.62, 2.2], [0.5, -0.8, 1.1]] as const) m.rod([x, 0.05, z], [x + Math.cos(a) * 0.5, 0.04, z + Math.sin(a) * 0.5], 0.045, 0.035, 5, shade(BONE, 0.95), 0.1);
    // the pack it carried
    m.push().translate(-0.85, 0.24, 0.15).rotate(0.1, 0.5, 0.16);
    m.box(0, 0, 0, 0.5, 0.5, 0.74, 0xb99a66, 0);
    m.box(0, 0, 0.2, 0.53, 0.53, 0.07, LEATHER, 0.1);
    m.box(0, 0, -0.2, 0.53, 0.53, 0.07, LEATHER, 0.1);
    m.rod([-0.3, 0.32, 0], [0.3, 0.32, 0], 0.12, 0.12, 8, RAG, 0);
    m.pop();
  },
  tin(m) {
    for (const [x, z, r] of [[0, 0, 0.34], [0.3, 0.12, 0.2], [-0.27, 0.16, 0.22], [0.05, -0.3, 0.2]] as const) stone(m, x, z, r);
    m.cyl(0, 0.34, 0.6, 0.02, 0.15, 0.15, 10, TIN, 0.9);
    m.cyl(0, 0.4, 0.54, 0.02, 0.154, 0.154, 10, RAG, 0.2);
    stone(m, 0, 0.02, 0.17, 0.59, shade(ROCK, 1.25));
  },
  note(m) {
    m.cyl(0, -0.4, 1.35, 0, 0.05, 0.04, 6, WOOD.grey, 0);
    m.push().translate(0, 1.1, 0.05).rotate(0, 0, 0.06);
    m.box(0, 0, 0, 0.46, 0.4, 0.03, WOOD.tan, 0);
    m.box(0, 0, 0.02, 0.36, 0.31, 0.008, PAPER, 0);
    writing(m, 0.1, 0.028, 0.29, 4);
    m.pop();
    for (const a of [0.3, 2.3, 4.4]) stone(m, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.14);
  },
  grave(m) {
    m.box(0, 0.5, 0, 0.13, 1.8, 0.07, WOOD.grey, 0);
    m.box(0, 1.0, 0.02, 0.86, 0.32, 0.06, shade(WOOD.grey, 1.25), 0);
    writing(m, 1.09, 0.055, 0.7, 3);
    // stones laid round a place as long as a person, and nothing dug
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      stone(m, Math.cos(a) * 0.55, 1.05 + Math.sin(a) * 1.0, 0.13 + (i % 3) * 0.02, 0, shade(0xa08a78, 0.85 + (i % 2) * 0.25));
    }
  },
  nest(m) {
    snag(m, new Rng(31), 2.3);
    const at = (y: number, r: number, a: number): [number, number, number] => [0.1 + Math.cos(a) * r, y, 0.1 + Math.sin(a) * r];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) m.rod(at(0.98 + k * 0.075, 0.24 + k * 0.035, i * 0.7 + k * 0.3), at(1.02 + k * 0.075, 0.24 + k * 0.035, i * 0.7 + k * 0.3 + 0.95), 0.03, 0.024, 4, shade(0x8a6a42, 0.8 + ((i + k) % 3) * 0.25), 0);
    m.blob(0.1, 0.99, 0.1, 0.24, 0.08, 0.24, 8, 2, 0x5c452e, 0);
    m.rod([0.1, 0.55, 0.1], [0, 0.2, 0], 0.09, 0.12, 5, 0x7f6e5e, 0);
    m.rod([0.1, 0.98, 0.1], [0.1, 0.5, 0.1], 0.13, 0.09, 5, 0x7f6e5e, 0);
    for (const [x, z] of [[0.03, 0.06], [0.17, 0.05], [0.1, 0.19]] as const) m.blob(x, 1.1, z, 0.055, 0.075, 0.055, 6, 4, [0.62, 0.95, 1.0], 0.3);
  },
  bench(m) {
    for (const x of [-0.7, 0.7]) {
      m.box(x, 0, 0.16, 0.12, 0.86, 0.1, WOOD.dark, 0);
      m.box(x, 0.25, -0.2, 0.12, 1.36, 0.1, WOOD.dark, 0);
    }
    m.box(0, 0.45, 0.06, 1.75, 0.07, 0.22, WOOD.tan, 0);
    m.box(0, 0.45, -0.14, 1.75, 0.07, 0.16, shade(WOOD.tan, 0.85), 0);
    m.push().translate(0, 0.78, -0.27).rotate(-0.14, 0, 0);
    m.box(0, 0, 0.05, 1.75, 0.2, 0.05, shade(WOOD.tan, 1.1), 0);
    m.pop();
  },
  boots(m) {
    stone(m, 0, 0, 0.5, 0, shade(ROCK, 1.1));
    for (const s of [-1, 1]) {
      m.push().translate(s * 0.13, 0.5, 0).rotate(0, s * 0.16, 0);
      m.cyl(0, 0.05, 0.46, 0, 0.075, 0.1, 8, LEATHER, 0.4);
      m.blob(0, 0.07, 0.11, 0.075, 0.075, 0.17, 7, 4, shade(LEATHER, 0.9), 0.4);
      m.box(0, 0.0, -0.03, 0.12, 0.05, 0.12, INK, 0);
      m.cyl(0, 0.44, 0.47, 0, 0.105, 0.105, 8, 0xd6a94e, 0.3);
      m.pop();
    }
  },
  wheel(m) {
    stone(m, -0.35, -0.12, 0.42);
    m.push().translate(0.05, 0.6, 0).rotate(0, Math.PI / 2, 0).rotate(0, 0, 0.3);
    cartWheel(m, 0.72, WOOD.tan, 9);
    m.pop();
    m.rod([0.7, 0.05, 0.6], [1.15, 0.06, 0.2], 0.04, 0.04, 5, WOOD.tan, 0);
  },
  tonics(m) {
    crate(m, 0, 0, 0, 0.62, 0.15, WOOD.tan);
    for (let i = 0; i < 5; i++) {
      const [x, z] = [[-0.17, 0.1], [0.02, -0.12], [0.18, 0.12], [0.62, 0.2], [-0.2, -0.16]][i] as [number, number];
      const y = i === 3 ? 0 : 0.62;
      const glass: Col = i % 2 ? [0.95, 0.5, 0.14] : [0.25, 0.85, 0.42];
      m.cyl(x, y, y + 0.2, z, 0.06, 0.06, 7, glass, 0.9);
      m.cyl(x, y + 0.05, y + 0.14, z, 0.064, 0.064, 7, PAPER, 0.1);
      m.cyl(x, y + 0.2, y + 0.31, z, 0.052, 0.022, 7, glass, 0.9);
    }
  },
  stake(m) {
    m.box(0, 0.4, 0, 0.12, 1.6, 0.12, [1.1, 0.98, 0.78], 0);
    m.box(0, 1.14, 0, 0.13, 0.13, 0.13, RAG, 0);
    m.box(0, 0.78, 0.064, 0.09, 0.5, 0.006, PAPER, 0);
    writing(m, 0.96, 0.07, 0.07, 5);
    m.poly([[0.05, 1.14, 0], [0.05, 0.96, 0], [0.5, 0.92, 0.06], [0.44, 1.06, 0.03]], RAG, 0, undefined, true);
    for (const a of [0.6, 2.6, 4.7]) stone(m, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.12);
  },
  saddle(m) {
    m.rod([-0.7, 0.25, 0], [0.75, 0.28, 0.05], 0.24, 0.2, 7, 0x7f6e5e, 0);
    m.blob(0, 0.44, 0, 0.4, 0.16, 0.34, 8, 3, 0x2f6a78, 0);
    m.blob(0, 0.53, 0, 0.32, 0.13, 0.25, 9, 4, LEATHER, 0.4);
    m.blob(-0.28, 0.66, 0, 0.09, 0.15, 0.22, 7, 4, shade(LEATHER, 1.2), 0.4);
    m.rod([0.27, 0.56, 0], [0.32, 0.79, 0], 0.06, 0.035, 6, LEATHER, 0.4);
    m.blob(0.32, 0.81, 0, 0.065, 0.04, 0.065, 7, 3, 0xd6a94e, 0.7);
    for (const s of [-1, 1]) {
      m.box(0, 0.32, s * 0.31, 0.34, 0.4, 0.03, shade(LEATHER, 0.85), 0.3);
      m.box(0.02, 0.1, s * 0.35, 0.15, 0.03, 0.12, IRON, 0.4);
    }
  },
  pack(m) {
    m.push().translate(0, 0.32, 0).rotate(-0.12, 0, 0.04);
    m.box(0, 0, 0, 0.6, 0.66, 0.36, 0x54704a, 0);
    m.box(0, 0.24, 0.02, 0.63, 0.2, 0.39, shade(0x54704a, 1.3), 0);
    for (const x of [-0.18, 0.18]) m.box(x, 0, 0.19, 0.06, 0.68, 0.02, LEATHER, 0.2);
    m.rod([-0.4, 0.44, 0], [0.4, 0.44, 0], 0.13, 0.13, 8, 0xc9803a, 0);
    m.pop();
    // what has slid out of it
    m.box(0.52, 0.05, 0.28, 0.3, 0.09, 0.22, PAPER, 0);
    m.rod([0.3, 0.03, 0.5], [0.56, 0.03, 0.56], 0.02, 0.02, 5, [1.5, 1.05, 0.2], 0);
    m.rod([0.18, 0.03, 0.42], [0.36, 0.03, 0.62], 0.02, 0.02, 5, [1.5, 1.05, 0.2], 0);
  },
  skull(m) {
    m.cyl(0, -0.4, 1.3, 0, 0.07, 0.055, 6, WOOD.grey, 0);
    m.push().translate(0, 1.18, 0.1).rotate(0.35, 0, 0).scale(1.25, 1.25, 1.25);
    steerSkull(m);
    m.pop();
    for (const a of [0.2, 2.1, 4.2]) stone(m, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.16);
  },
};

export function waysideModel(k: WaysideKind): THREE.BufferGeometry {
  const m = new MeshBuilder();
  MODEL[k](m);
  return m.geometry();
}
