// The Brass Bell, in the existing porch frame. The street is +z, the bar +x.
// All the colour lives on the timber, cloth and glass. No extra light or draw.
import { type MeshBuilder, shade } from '../../chars/build';
import type { Dresser } from '../dress';
import { IRON_DARK, pane, quad, slab, wire, type V3 } from '../props/joinery';
import { blindFoot, type WindowSpec } from './facade';
import { bottle, brassBell, mug, papers, put, turned } from './furniture';
import { postLines } from './porch';

/** Cool only the new vertices under the overhang, keeping the grain and gloss. */
export function porchShade(m: MeshBuilder, first: number, ground: number): void {
  for (let i = first; i < m.count; i++) {
    const h = m.pos[i * 3 + 1]! - ground;
    if (h > 3.68) continue;
    const depth = Math.min(1, Math.max(0, (h - 0.45) / 2.4));
    const j = i * 4;
    m.col[j] *= 0.58 - 0.37 * depth;
    m.col[j + 1] *= 0.62 - 0.31 * depth;
    m.col[j + 2] = m.col[j + 2]! * 0.8 + 0.024 * depth;
  }
}

// The sky strip sits between the upper sash and the existing short blind.
// Leave the centre open: the people inside are visible through these windows.
function curtains(m: MeshBuilder, w: WindowSpec): void {
  const { x, y, h } = w;
  const r = w.w / 2 - 0.045;
  const foot = y - h / 2 + 0.07;
  const top = blindFoot(w);
  pane(m, x - r, x + r, top - 0.01, y + h / 2 - 0.04, -0.076, 0x74699f, 0x222351, 0.2);
  for (const s of [-1, 1]) {
    const edge = x + s * r;
    const tie = foot + 0.38;
    // Deep and shallow alternating folds gathered to the brass tie.
    const row = (at: number, width: number) => Array.from({ length: 7 }, (_, j) => ({
      p: [edge - s * j * width / 6, at, j % 2 ? -0.165 : -0.115] as V3,
      col: j % 2 ? 0xb47a53 : 0xffdaa1,
    }));
    m.grid([row(foot, 0.20), row(tie, 0.11), row(top, 0.32)]);
    m.box(edge - s * 0.06, tie, -0.137, 0.14, 0.05, 0.085, 0xac7025, 0.55);
  }
}

function porchBell(m: MeshBuilder): void {
  // Curled iron brace, fixed to the post on the left of the door.
  m.box(0, -0.16, 0, 0.08, 0.4, 0.05, IRON_DARK);
  m.box(-0.24, 0, 0, 0.54, 0.041, 0.055, IRON_DARK);
  let p: V3 = [0, -0.32, 0];
  for (let i = 1; i <= 7; i++) {
    const a = i * Math.PI / 14;
    const q: V3 = [-0.34 * Math.sin(a), -0.32 * Math.cos(a), 0];
    wire(m, p, q, 0.018, IRON_DARK);
    p = q;
  }
  put(m, -0.42, 0, 0, 0, () => brassBell(m, 0.17));
}

/** A lariat looped over a hitching rail, knot at the crown. */
export function lariat(m: MeshBuilder): void {
  for (let j = 0; j < 3; j++) {
    const point = (i: number): V3 => {
      const a = i * Math.PI / 8;
      return [Math.sin(a) * (0.19 - j * 0.026), (Math.cos(a) - 1) * (0.3 - j * 0.03), 0.085 + j * 0.02];
    };
    for (let i = 0; i < 16; i++) wire(m, point(i), point(i + 1), 0.016, j === 1 ? 0x99582f : 0xe1a85f);
  }
  for (const x of [-0.03, 0, 0.03]) {
    wire(m, [x, 0.015, -0.08], [x, 0.015, 0.135], 0.02, 0xce9652);
    wire(m, [x, 0.015, 0.135], [x, -0.115, 0.135], 0.02, 0xbc7c37);
  }
}

function geraniums(m: MeshBuilder): void {
  turned(m, [[0.22, 0], [0.27, 0.24], [0.26, 0.44]], 10, 0x9a5630);
  for (const y of [0.06, 0.36]) turned(m, [[0.266, y], [0.27, y + 0.045]], 10, 0x423238, 0.4, false, 0);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = Math.sqrt(i / 10);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.71 - r * 0.18;
    m.blob(x * 0.24, h, z * 0.24, 0.14, 0.135, 0.14, 5, 2, i % 2 ? 0x526133 : 0x365043);
    m.blob(x * 0.29, h + 0.115, z * 0.29, 0.108, 0.09, 0.1, 5, 2, i % 3 ? 0xdd182a : 0xff4726);
  }
}

// On the solid cheek of the stair. The full bar is out of sight to the right
// from the street. This narrow rack catches the light through the door.
function reserve(m: MeshBuilder): void {
  pane(m, -0.62, 0.62, 0, 0.94, 0.01, 0x562136, 0x25182a);
  for (const y of [0, 0.45]) {
    slab(m, 0, y, 0.1, 1.26, 0.05, 0.2, 0xbc7631, 'xXyYZ');
    pane(m, -0.6, 0.6, y + 0.03, y + 0.43, 0.018, 0xff9b33, 0x5a261a);
    for (let j = 0; j < 7; j++) bottle(m, -0.5 + j / 6, y + 0.025, 0.116, j + (y ? 11 : 0), 1.16);
  }
}

export function bellFront(d: Dresser, m: MeshBuilder, wins: WindowSpec[], width: number, deck: number, floor: number): void {
  const post = postLines(width).filter(x => x < 0).at(-1)!;
  // The rail is 16 m from the porch camera and 31 m from the street spawn.
  // Cull this whole group before the rest of the street comes into view.
  d.far(23, () => {
    for (const w of wins) if (w.y < 3) curtains(m, w);
    put(m, post, floor + 2.58, deck - 0.12, Math.PI, () => porchBell(m));
    put(m, 4.12, floor, 0.67, 0, () => geraniums(m));
    put(m, -5.56, 1.07, -7.51, Math.PI / 2, () => reserve(m));
    const rail = m.xf(2.15, 0, 4.3);
    put(m, 2.15, d.ground.heightAt(rail.x, rail.z) - rail.y + 1.065, 4.3, 0, () => lariat(m));
    // Short warm bevels on the battens above the balcony, stopping at the sign.
    const n = Math.round(width / 0.42);
    for (let i = 1; i < n; i++) {
      const x = i * width / n - width / 2;
      if (Math.abs(x) < 2.8) continue;
      const c = shade(0xd16b36, 0.6 + (i % 4) * 0.1);
      quad(m, [x - 0.029, 5.73, 0.023], [x - 0.01, 5.73, 0.045], [x - 0.01, 8.16, 0.045], [x - 0.029, 8.16, 0.023], 0x843328, 0x843328, c, c);
    }
  });
  d.far(20, () => {
    papers(m, 5.04, floor + 0.485, 0.7, 3, 9, 0.29, 0.35);
    mug(m, 5.68, floor + 0.485, 0.73, 0xffe4ad);
  });
}
