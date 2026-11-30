// What grows and what lies about: cactus, scrub, cottonwood, rock.
// Every kind is modelled once and instanced by the Dresser.
import { MeshBuilder, mixCol, shade, type Col } from '../../chars/build';
import { Rng, hash3 } from '../../core/noise';
import type { Dresser } from '../dress';

const CACTUS = 0x55733f;
const CACTUS_D = 0x3f5a33;
const SAGE = 0x8c9670;
const SAGE_D = 0x6a7556;
const GRASS = 0xc9a85a;
const GRASS_D = 0xa6803e;
const ROCK = 0x9b5a3a;
const ROCK_D = 0x71402b;
const BARK = 0x5a4232;
const LEAF = 0x6f7f38;
const LEAF_GOLD = 0xc49a2e;
const BONE = 0xd9cdb4;

/** Knock a builder's recent vertices about so rocks don't look turned on a lathe. */
function jitter(m: MeshBuilder, from: number, amt: number, seed: number): void {
  for (let i = from; i < m.count; i++) {
    const x = m.pos[i * 3]!;
    const y = m.pos[i * 3 + 1]!;
    const z = m.pos[i * 3 + 2]!;
    // hash on quantised position so welded duplicates move together
    const qx = Math.round(x * 50);
    const qy = Math.round(y * 50);
    const qz = Math.round(z * 50);
    m.pos[i * 3] = x + (hash3(qx + seed, qy, qz) - 0.5) * amt;
    m.pos[i * 3 + 1] = y + (hash3(qx, qy + seed, qz) - 0.5) * amt * 0.7;
    m.pos[i * 3 + 2] = z + (hash3(qx, qy, qz + seed) - 0.5) * amt;
  }
}

function cactusArm(m: MeshBuilder, ang: number, y0: number, reach: number, rise: number, r: number): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  m.rod([c * 0.2, y0, s * 0.2], [c * reach, y0 + 0.12, s * reach], r, r, 6, CACTUS_D, 0.05);
  m.loft(
    [
      { p: [c * reach, y0 - 0.05, s * reach], rx: r * 1.02, rz: r * 1.02, col: CACTUS_D },
      { p: [c * reach, y0 + rise * 0.5, s * reach], rx: r, rz: r, col: CACTUS },
      { p: [c * reach, y0 + rise, s * reach], rx: r * 0.9, rz: r * 0.9, col: shade(CACTUS, 1.12) },
      { p: [c * reach, y0 + rise + r * 0.8, s * reach], rx: r * 0.45, rz: r * 0.45, col: shade(CACTUS, 1.2) },
    ],
    6,
    true,
    true,
  );
}

function saguaro(m: MeshBuilder, h: number, arms: [number, number, number, number][]): void {
  const r = 0.3;
  m.loft(
    [
      { p: [0, -0.2, 0], rx: r * 0.92, rz: r * 0.92, col: shade(CACTUS_D, 0.85) },
      { p: [0, h * 0.3, 0], rx: r * 1.05, rz: r * 1.05, col: CACTUS_D },
      { p: [0, h * 0.75, 0], rx: r, rz: r, col: CACTUS },
      { p: [0, h, 0], rx: r * 0.86, rz: r * 0.86, col: shade(CACTUS, 1.12) },
      { p: [0, h + 0.26, 0], rx: r * 0.4, rz: r * 0.4, col: shade(CACTUS, 1.25) },
    ],
    7,
    true,
    true,
  );
  for (const [ang, y0, reach, rise] of arms) cactusArm(m, ang, y0, reach, rise, 0.2);
}

function pad(m: MeshBuilder, x: number, y: number, z: number, r: number, yaw: number, lean: number, col: Col): void {
  m.push().translate(x, y, z).rotate(lean, yaw, 0);
  m.blob(0, r, 0, r * 0.82, r, r * 0.2, 6, 3, col, 0.05);
  m.pop();
}

function pricklyPear(m: MeshBuilder, rng: Rng): void {
  const n = 5 + rng.int(0, 3);
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(0, 0.45);
    const r = rng.range(0.2, 0.32);
    pad(m, Math.cos(a) * d, 0, Math.sin(a) * d, r, rng.range(0, 3), rng.range(-0.3, 0.3), i % 2 ? CACTUS : shade(CACTUS, 1.12));
    if (rng.chance(0.6)) {
      pad(m, Math.cos(a) * d + rng.range(-0.1, 0.1), r * 1.5, Math.sin(a) * d, r * 0.7, rng.range(0, 3), rng.range(-0.4, 0.4), shade(CACTUS, 1.18));
      if (rng.chance(0.6)) m.blob(Math.cos(a) * d, r * 1.5 + r * 1.45, Math.sin(a) * d, 0.05, 0.06, 0.05, 4, 2, 0xb0305a, 0.2);
    }
  }
}

function sagebrush(m: MeshBuilder, rng: Rng, col: Col, dark: Col): void {
  // a low dome of spiky clumps on a few woody stems
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const d = rng.range(0.12, 0.42);
    const h = rng.range(0.32, 0.62);
    const r = rng.range(0.2, 0.32);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const from = m.count;
    m.blob(x, h, z, r, r * 0.8, r, 5, 2, i % 2 ? col : mixCol(col, dark, 0.5), 0);
    jitter(m, from, 0.12, i * 7 + 3);
    m.rod([x * 0.3, 0, z * 0.3], [x, h - r * 0.4, z], 0.02, 0.012, 3, BARK, 0);
  }
  const from = m.count;
  m.blob(0, 0.5, 0, 0.3, 0.3, 0.3, 5, 2, col, 0);
  jitter(m, from, 0.14, 11);
}

function grassTuft(m: MeshBuilder, rng: Rng, col: Col, dark: Col, h: number): void {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const lean = rng.range(0.1, 0.5);
    const hh = h * rng.range(0.6, 1.1);
    const w = 0.035;
    const bx = Math.cos(a) * 0.05;
    const bz = Math.sin(a) * 0.05;
    const tx = Math.cos(a) * (0.05 + lean * hh);
    const tz = Math.sin(a) * (0.05 + lean * hh);
    const px = -Math.sin(a) * w;
    const pz = Math.cos(a) * w;
    const i0 = m.vert(bx - px, 0, bz - pz, dark, 0);
    const i1 = m.vert(bx + px, 0, bz + pz, dark, 0);
    const i2 = m.vert(tx, hh, tz, col, 0);
    m.tri(i0, i1, i2);
    m.tri(i1, i0, i2);
  }
}

function yucca(m: MeshBuilder, rng: Rng): void {
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const up = rng.range(0.35, 1.15);
    const L = rng.range(0.55, 0.85);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const tx = c * Math.cos(up) * L;
    const tz = s * Math.cos(up) * L;
    const ty = 0.25 + Math.sin(up) * L;
    const w = 0.045;
    const i0 = m.vert(-s * w, 0.2, c * w, 0x5d6b3a, 0.1);
    const i1 = m.vert(s * w, 0.2, -c * w, 0x5d6b3a, 0.1);
    const i2 = m.vert(tx, ty, tz, 0x93a05a, 0.1);
    m.tri(i0, i1, i2);
    m.tri(i1, i0, i2);
  }
  m.cyl(0, 0, 0.3, 0, 0.09, 0.07, 5, BARK, 0);
  // the flower stalk
  m.rod([0, 0.3, 0], [0.05, 1.9, 0.03], 0.025, 0.014, 4, 0x8a8a52, 0);
  m.blob(0.05, 2.05, 0.03, 0.13, 0.3, 0.13, 5, 3, 0xe9e2c0, 0);
}

function foliage(m: MeshBuilder, x: number, y: number, z: number, r: number, col: Col, seed: number): void {
  const from = m.count;
  m.blob(x, y, z, r, r * 0.72, r, 6, 3, col, 0);
  jitter(m, from, r * 0.45, seed);
}

function juniper(m: MeshBuilder, rng: Rng): void {
  // a wind-twisted trunk with dense dark crowns
  const pts: [number, number, number][] = [[0, -0.2, 0]];
  let x = 0;
  let z = 0;
  for (let i = 1; i <= 4; i++) {
    x += rng.range(-0.35, 0.45);
    z += rng.range(-0.3, 0.3);
    pts.push([x, i * 0.75, z]);
  }
  for (let i = 0; i < pts.length - 1; i++) m.rod(pts[i]!, pts[i + 1]!, 0.2 - i * 0.035, 0.17 - i * 0.035, 5, i % 2 ? BARK : shade(BARK, 1.25), 0);
  const top = pts[pts.length - 1]!;
  const G = 0x4f5a30;
  foliage(m, top[0], top[1] + 0.3, top[2], 1.25, G, 1);
  foliage(m, top[0] + 0.9, top[1] - 0.3, top[2] + 0.3, 0.9, shade(G, 0.85), 2);
  foliage(m, top[0] - 0.8, top[1] - 0.1, top[2] - 0.5, 0.95, shade(G, 1.15), 3);
  foliage(m, top[0] + 0.1, top[1] + 0.95, top[2] - 0.2, 0.75, shade(G, 1.25), 4);
  m.rod(pts[2]!, [pts[2]![0] - 0.9, pts[2]![1] + 0.5, pts[2]![2] + 0.6], 0.07, 0.03, 4, shade(BARK, 1.4), 0);
}

function cottonwood(m: MeshBuilder, rng: Rng, leaf: Col): void {
  // tall river tree: pale forked trunk, big loose crown
  const h = 5.2;
  m.rod([0, -0.3, 0], [0.2, h * 0.45, 0.1], 0.36, 0.26, 6, 0x8a7a66, 0);
  const forks: [number, number, number][] = [
    [1.5, h * 0.95, 0.4],
    [-1.2, h * 1.0, -0.6],
    [0.2, h * 1.15, -1.3],
    [-0.4, h * 0.9, 1.4],
  ];
  forks.forEach((f, i) => {
    m.rod([0.2, h * 0.45, 0.1], f, 0.2, 0.08, 5, 0x7a6a58, 0);
    foliage(m, f[0], f[1] + 0.5, f[2], 1.7 + rng.range(-0.2, 0.3), i % 2 ? leaf : shade(leaf, 1.18), 20 + i);
  });
  foliage(m, 0.1, h * 1.32, 0, 1.9, shade(leaf, 1.28), 31);
  foliage(m, 0.9, h * 0.78, -0.9, 1.2, shade(leaf, 0.8), 32);
}

function deadTree(m: MeshBuilder, rng: Rng): void {
  const C = 0x6e6257;
  const grow = (a: [number, number, number], dir: [number, number, number], len: number, r: number, depth: number): void => {
    const b: [number, number, number] = [a[0] + dir[0] * len, a[1] + dir[1] * len, a[2] + dir[2] * len];
    m.rod(a, b, r, r * 0.6, depth > 1 ? 5 : 4, depth % 2 ? C : shade(C, 1.2), 0);
    if (depth <= 0) return;
    const kids = depth > 1 ? 2 : rng.int(1, 2);
    for (let i = 0; i < kids; i++) {
      const d: [number, number, number] = [dir[0] + rng.range(-0.8, 0.8), Math.max(0.2, dir[1] + rng.range(-0.5, 0.2)), dir[2] + rng.range(-0.8, 0.8)];
      const l = Math.hypot(d[0], d[1], d[2]);
      grow(b, [d[0] / l, d[1] / l, d[2] / l], len * 0.68, r * 0.58, depth - 1);
    }
  };
  grow([0, -0.2, 0], [0.12, 1, 0.05], 1.9, 0.2, 3);
}

function boulder(m: MeshBuilder, seed: number, rx: number, ry: number, rz: number, col: Col): void {
  const from = m.count;
  m.loft(
    [
      { p: [0, -ry * 0.35, 0], rx: rx * 0.9, rz: rz * 0.9, col: shade(col, 0.72) },
      { p: [0, ry * 0.25, 0], rx, rz, col: shade(col, 0.9) },
      { p: [rx * 0.08, ry * 0.75, -rz * 0.05], rx: rx * 0.72, rz: rz * 0.76, col },
      { p: [rx * 0.12, ry, 0], rx: rx * 0.3, rz: rz * 0.34, col: shade(col, 1.12) },
    ],
    6,
    false,
    true,
    0.3,
  );
  jitter(m, from, Math.min(rx, rz) * 0.42, seed);
}

function pebbles(m: MeshBuilder, rng: Rng): void {
  for (let i = 0; i < 6; i++) {
    const a = rng.range(0, 6.3);
    const d = rng.range(0.1, 0.8);
    const r = rng.range(0.07, 0.2);
    const from = m.count;
    m.blob(Math.cos(a) * d, r * 0.3, Math.sin(a) * d, r, r * 0.6, r * 0.8, 5, 2, i % 2 ? ROCK : ROCK_D, 0);
    jitter(m, from, r * 0.5, i * 3 + 1);
  }
}

function steerSkull(m: MeshBuilder): void {
  m.taper(0, 0.12, 0, 0.2, 0.16, 0.34, 0.6, 0.5, BONE, 0.1, 0, 0, 0.08);
  m.box(0.07, 0.15, 0.02, 0.05, 0.05, 0.05, 0x1c1410, 0);
  m.box(-0.07, 0.15, 0.02, 0.05, 0.05, 0.05, 0x1c1410, 0);
  m.rod([0.1, 0.2, -0.1], [0.42, 0.3, -0.16], 0.035, 0.02, 4, BONE, 0.1);
  m.rod([0.42, 0.3, -0.16], [0.55, 0.46, -0.1], 0.02, 0.004, 4, shade(BONE, 0.9), 0.1);
  m.rod([-0.1, 0.2, -0.1], [-0.42, 0.3, -0.16], 0.035, 0.02, 4, BONE, 0.1);
  m.rod([-0.42, 0.3, -0.16], [-0.55, 0.46, -0.1], 0.02, 0.004, 4, shade(BONE, 0.9), 0.1);
}

function reeds(m: MeshBuilder, rng: Rng): void {
  for (let i = 0; i < 9; i++) {
    const x = rng.range(-0.4, 0.4);
    const z = rng.range(-0.4, 0.4);
    const h = rng.range(0.9, 1.7);
    const lean = rng.range(-0.2, 0.2);
    m.rod([x, -0.2, z], [x + lean, h, z + lean * 0.5], 0.018, 0.01, 3, i % 2 ? 0x8a9a4a : 0x6f8240, 0);
    if (i % 3 === 0) m.rod([x + lean, h, z + lean * 0.5], [x + lean * 1.1, h + 0.22, z + lean * 0.55], 0.035, 0.03, 4, 0x5a3a22, 0);
  }
}

/** Register every natural kind on the dresser. */
export function registerNature(d: Dresser): void {
  const rng = new Rng(4242);
  d.kind('saguaro_a', (m) => saguaro(m, 5.4, [[0.3, 2.3, 0.85, 1.9], [3.5, 3.0, 0.75, 1.3]]), 'stiff');
  d.kind('saguaro_b', (m) => saguaro(m, 4.2, [[1.9, 2.0, 0.8, 1.5]]), 'stiff');
  d.kind('saguaro_c', (m) => saguaro(m, 6.6, [[0.9, 2.6, 0.9, 2.4], [4.1, 3.4, 0.8, 1.7], [2.6, 4.2, 0.7, 1.0]]), 'stiff');
  d.kind('saguaro_d', (m) => saguaro(m, 2.6, []), 'stiff');
  d.kind('pear_a', (m) => pricklyPear(m, rng), 'none');
  d.kind('pear_b', (m) => pricklyPear(m, rng), 'none');
  d.kind('barrel', (m) => {
    m.blob(0, 0.3, 0, 0.3, 0.36, 0.3, 7, 3, CACTUS, 0.05);
    m.blob(0, 0.66, 0, 0.1, 0.05, 0.1, 5, 2, 0xd9a13a, 0.1);
  });
  d.kind('sage_a', (m) => sagebrush(m, rng, SAGE, SAGE_D), 'leaf', true, 190);
  d.kind('sage_b', (m) => sagebrush(m, rng, 0xa39a6a, 0x7a744c), 'leaf', true, 190);
  d.kind('sage_c', (m) => sagebrush(m, rng, 0x6f7f4f, 0x55653d), 'leaf', true, 190);
  d.kind('grass_a', (m) => grassTuft(m, rng, GRASS, GRASS_D, 0.5), 'leaf', false, 85);
  d.kind('grass_b', (m) => grassTuft(m, rng, 0xd8bd6e, 0xb08a44, 0.34), 'leaf', false, 85);
  d.kind('grass_c', (m) => grassTuft(m, rng, 0x9aa04e, 0x6f7a38, 0.6), 'leaf', false, 85);
  d.kind('yucca', (m) => yucca(m, rng), 'stiff');
  d.kind('juniper_a', (m) => juniper(m, rng), 'leaf');
  d.kind('juniper_b', (m) => juniper(m, rng), 'leaf');
  d.kind('cottonwood_a', (m) => cottonwood(m, rng, LEAF), 'leaf');
  d.kind('cottonwood_b', (m) => cottonwood(m, rng, LEAF_GOLD), 'leaf');
  d.kind('dead_a', (m) => deadTree(m, rng), 'stiff');
  d.kind('dead_b', (m) => deadTree(m, rng), 'stiff');
  d.kind('boulder_a', (m) => boulder(m, 1, 0.9, 0.8, 0.7, ROCK));
  d.kind('boulder_b', (m) => boulder(m, 2, 1.2, 0.6, 0.9, ROCK_D));
  d.kind('boulder_c', (m) => boulder(m, 3, 0.7, 1.1, 0.75, 0xa8663f));
  d.kind('slab', (m) => boulder(m, 4, 1.6, 0.35, 1.1, 0x8a4f34));
  d.kind('pebbles', (m) => pebbles(m, rng), 'none', false, 70);
  d.kind('skull', (m) => steerSkull(m), 'none', false, 90);
  d.kind('reeds', (m) => reeds(m, rng), 'leaf', false, 120);
}
