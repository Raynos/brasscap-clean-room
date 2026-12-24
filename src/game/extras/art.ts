// Low-poly models for the optional content, built with MeshBuilder like the
// rest of the world (vertex colour = albedo, alpha = gloss; channels over 1
// glow). Origin on the ground, +z is the front. Every function returns a
// fresh geometry; callers build each once and instance it.
import * as THREE from 'three';
import { MeshBuilder, shade, type Col } from '../../chars/build';
import { lanternPost } from '../../world/props/marks';
import { barrel, cartWheel, crate, wagon, WOOD } from '../../world/props/town';

const BRASS: Col = 0xd6a94e;
const BRASS_GLOW: Col = [2.4, 1.7, 0.6];
const IRON: Col = 0x2f2c2a;
const STONE: Col = 0xb9a58a;
const BONE: Col = 0xd8cbb0;
const ROCK: Col = 0x8a5a44;

const done = (m: MeshBuilder) => m.geometry();

/** A stone survey monument with a stamped brass cap on top. */
export function capModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.box(0, 0.24, 0, 0.26, 0.48, 0.26, STONE, 0);
  m.box(0, 0.47, 0, 0.3, 0.04, 0.3, shade(STONE, 0.85), 0);
  m.cyl(0, 0.49, 0.53, 0, 0.13, 0.12, 10, BRASS, 0.9);
  m.cyl(0, 0.53, 0.545, 0, 0.06, 0.05, 8, BRASS_GLOW, 0.9);
  // rubble at the foot
  m.blob(0.22, 0.05, 0.12, 0.1, 0.06, 0.08, 5, 2, shade(ROCK, 1.1), 0);
  m.blob(-0.2, 0.04, -0.16, 0.08, 0.05, 0.07, 5, 2, ROCK, 0);
  return done(m);
}

/** A yellow-backed dime novel left on a crate. */
export function novelModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  crate(m, 0, 0, 0, 0.55, 0.2, WOOD.grey);
  m.push().translate(0.02, 0.57, 0).rotate(0, 0.35, 0);
  m.box(0, 0, 0, 0.2, 0.035, 0.28, [1.9, 1.45, 0.25], 0.2);
  m.box(-0.002, 0.019, 0, 0.13, 0.004, 0.16, 0x7a1e16, 0);
  m.pop();
  return done(m);
}

/** Stone vertebrae and ribs weathering out of the ground. */
export function boneModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (let i = 0; i < 5; i++) {
    const a = -0.6 + i * 0.3;
    const x = Math.sin(a) * 0.9;
    const z = Math.cos(a) * 0.9 - 0.9;
    m.blob(x, 0.12, z, 0.2, 0.15, 0.17, 6, 3, shade(BONE, 0.9 + (i % 2) * 0.15), 0.1);
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.45 + i * 0.3;
    m.rod([x, 0, -0.2], [x * 1.25, 0.75 - Math.abs(x) * 0.3, 0.25], 0.05, 0.025, 5, BONE, 0.1);
  }
  m.blob(0.62, 0.16, 0.3, 0.3, 0.2, 0.22, 6, 3, shade(BONE, 1.05), 0.1);
  m.box(0.75, 0.2, 0.42, 0.05, 0.03, 0.05, [2.4, 2.2, 1.6], 0);
  return done(m);
}

/** A surveyor's tripod and brass telescope. */
export function vistaModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const top: [number, number, number] = [0, 1.3, 0];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    m.rod([Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], top, 0.025, 0.02, 5, WOOD.raw, 0);
  }
  m.push().translate(0, 1.38, 0).rotate(-1.42, 0, 0);
  m.cyl(0, -0.25, 0.32, 0, 0.045, 0.06, 8, BRASS, 0.9);
  m.cyl(0, 0.32, 0.34, 0, 0.065, 0.065, 8, BRASS_GLOW, 0.9);
  m.pop();
  return done(m);
}

/** A grave cross with a brass plate. */
export function epitaphModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.box(0, 0.62, 0, 0.1, 1.3, 0.08, WOOD.grey, 0);
  m.box(0, 0.98, 0, 0.62, 0.09, 0.08, WOOD.grey, 0);
  m.box(0, 0.7, 0.05, 0.2, 0.14, 0.012, BRASS_GLOW, 0.9);
  m.blob(0, 0.02, 0.35, 0.32, 0.08, 0.5, 6, 2, shade(ROCK, 0.9), 0);
  return done(m);
}

/** An iron-banded trunk, shut or thrown open. */
export function chestModel(open: boolean): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const w = 0.9;
  const d = 0.55;
  m.box(0, 0.25, 0, w, 0.5, d, WOOD.raw, 0);
  for (const x of [-0.3, 0.3]) m.box(x, 0.25, 0, 0.06, 0.52, d + 0.02, IRON, 0.3);
  if (open) {
    m.push().translate(0, 0.5, -d / 2).rotate(-1.9, 0, 0);
    m.box(0, 0.05, d / 2, w, 0.1, d, shade(WOOD.raw, 0.9), 0);
    m.pop();
    m.box(0, 0.46, 0, w - 0.08, 0.04, d - 0.08, [1.6, 1.1, 0.35], 0.6);
  } else {
    m.box(0, 0.56, 0, w + 0.02, 0.12, d + 0.02, shade(WOOD.raw, 0.9), 0);
    m.box(0, 0.62, 0, w - 0.1, 0.05, d - 0.12, shade(WOOD.raw, 0.8), 0);
    m.box(0, 0.42, d / 2 + 0.015, 0.12, 0.14, 0.03, BRASS_GLOW, 0.9);
  }
  return done(m);
}

/** A saddle over a log, its bags hanging either side. */
export function saddlebagModel(open: boolean): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.push().translate(0, 0.22, 0).rotate(0, 0, Math.PI / 2);
  m.cyl(0, -0.75, 0.75, 0, 0.2, 0.22, 7, shade(WOOD.dark, 1.2), 0);
  m.pop();
  m.blob(0, 0.46, 0, 0.32, 0.12, 0.26, 6, 3, 0x6a4326, 0.2);
  m.blob(0.18, 0.6, 0, 0.06, 0.12, 0.08, 5, 2, 0x52321c, 0.2);
  for (const z of [-0.3, 0.3]) {
    const flap = open ? 0.08 : 0;
    m.box(0, 0.3, z, 0.36, 0.3, 0.12, 0x6a4326, 0.1);
    m.box(0, 0.44 + flap, z + Math.sign(z) * (0.065 + flap), 0.38, 0.1, 0.03, 0x52321c, 0);
    if (!open) m.box(0, 0.36, z + Math.sign(z) * 0.065, 0.06, 0.08, 0.02, BRASS_GLOW, 0.9);
  }
  return done(m);
}

/** A Wells Fargo strongbox, padlocked or blown open. */
export function strongboxModel(open: boolean): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const green: Col = open ? 0x2a2c22 : 0x3f5a3a;
  m.box(0, 0.22, 0, 0.75, 0.44, 0.48, green, 0.3);
  for (const x of [-0.36, 0.36]) for (const z of [-0.23, 0.23]) m.box(x, 0.22, z, 0.05, 0.46, 0.05, BRASS, 0.8);
  if (open) {
    m.push().translate(0.1, 0.06, -0.45).rotate(0.3, 0.6, 0.2);
    m.box(0, 0, 0, 0.75, 0.08, 0.48, 0x2a2c22, 0.2);
    m.pop();
    m.box(0, 0.42, 0, 0.66, 0.03, 0.4, [1.6, 1.2, 0.4], 0.6);
  } else {
    m.box(0, 0.47, 0, 0.77, 0.06, 0.5, shade(green, 0.85), 0.3);
    m.box(0, 0.24, 0.255, 0.12, 0.14, 0.04, BRASS_GLOW, 0.9);
    m.cyl(0, 0.08, 0.16, 0.28, 0.04, 0.04, 6, IRON, 0.4);
  }
  return done(m);
}

/** A cairn with a stake: a buried cache, or the hole once dug. */
export function cacheModel(open: boolean): THREE.BufferGeometry {
  const m = new MeshBuilder();
  if (!open) {
    m.blob(0, 0.15, 0, 0.45, 0.2, 0.4, 6, 3, ROCK, 0);
    m.blob(0.05, 0.38, 0.02, 0.28, 0.14, 0.26, 6, 3, shade(ROCK, 1.1), 0);
    m.blob(-0.02, 0.55, 0, 0.16, 0.1, 0.15, 5, 2, shade(ROCK, 0.9), 0);
    m.box(0.35, 0.45, 0.2, 0.05, 0.9, 0.05, WOOD.grey, 0);
    m.box(0.35, 0.8, 0.23, 0.16, 0.1, 0.01, BRASS_GLOW, 0.9);
  } else {
    m.cyl(0, -0.02, 0.02, 0, 0.5, 0.55, 8, 0x3a241a, 0);
    m.blob(0.7, 0.1, 0.1, 0.3, 0.14, 0.26, 6, 2, ROCK, 0);
    m.blob(-0.6, 0.08, -0.3, 0.24, 0.12, 0.22, 6, 2, shade(ROCK, 1.1), 0);
    m.box(0.1, 0.1, -0.1, 0.4, 0.2, 0.3, WOOD.dark, 0);
  }
  return done(m);
}

/** A post with a lit lantern on it: where an activity starts. */
export function startPostModel(): THREE.BufferGeometry {
  const made = lanternPost(0);
  if (made) return made;
  const m = new MeshBuilder();
  m.cyl(0, 0, 1.4, 0, 0.09, 0.07, 6, WOOD.grey, 0);
  m.box(0, 1.15, 0.08, 0.5, 0.34, 0.04, WOOD.dark, 0);
  m.box(0, 1.15, 0.105, 0.4, 0.24, 0.01, [1.9, 1.35, 0.5], 0.6);
  m.blob(0, 1.5, 0, 0.11, 0.11, 0.11, 8, 4, BRASS_GLOW, 0.9);
  return done(m);
}

export type TinKind = 'duck' | 'outlaw' | 'deacon';

/** A tin shooting-gallery target on a stick, cut out and painted; pivot at ground level on the stick. The middle of its ring is at 1.2. */
export function tinModel(kind: TinKind): THREE.BufferGeometry {
  const m = new MeshBuilder();
  // the stick runs a metre into the ground so raised tins still stand on it
  m.box(0, 0, -0.03, 0.05, 2, 0.04, IRON, 0.3);
  let z = 0;
  /** A flat piece of paint over the last one. */
  const cut = (pts: [number, number][], col: Col, gloss = 0.35) => {
    z += 0.006;
    m.poly(pts.map(([x, y]) => [x, y, z] as [number, number, number]), col, gloss, 0, true);
  };
  const disc = (x: number, y: number, r: number, col: Col, n = 12) => cut(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.283) * r, y + Math.sin((i / n) * 6.283) * r]), col, 0.4);
  const ring = (x: number, y: number, r: number) => {
    disc(x, y, r, [1.5, 1.4, 1.2]);
    disc(x, y, r * 0.68, [1.9, 0.32, 0.2]);
    disc(x, y, r * 0.34, [1.6, 1.5, 1.25]);
  };
  if (kind === 'duck') {
    // a drake: brown breast, white collar, green head, his tail up
    cut([[-0.56, 1.42], [-0.5, 1.12], [-0.28, 0.98], [0.2, 0.98], [0.4, 1.1], [0.42, 1.3], [0.2, 1.38], [-0.24, 1.36]], [1.35, 1.12, 0.78]);
    cut([[0.12, 0.98], [0.28, 1.0], [0.42, 1.12], [0.42, 1.32], [0.22, 1.36]], 0x7a3f24);
    cut([[0.2, 1.3], [0.44, 1.28], [0.42, 1.42], [0.22, 1.42]], [1.4, 1.35, 1.2]);
    disc(0.33, 1.56, 0.165, 0x1f7a4c);
    cut([[0.45, 1.6], [0.7, 1.54], [0.7, 1.48], [0.44, 1.48]], [1.9, 1.05, 0.2]);
    disc(0.38, 1.61, 0.032, 0x0e0c0a, 6);
    cut([[-0.5, 1.3], [-0.36, 1.12], [0.06, 1.1], [-0.08, 1.32]], 0x4a6a86);
    ring(-0.02, 1.2, 0.17);
  } else {
    const coat: Col = kind === 'deacon' ? 0x1c181c : 0x6e4a2c;
    const skin: Col = kind === 'deacon' ? 0xd9cfc0 : 0xc98a62;
    // shoulders and coat, the face over them, and what he wears on it
    cut([[-0.36, 0.86], [0.36, 0.86], [0.42, 1.34], [0.24, 1.5], [-0.24, 1.5], [-0.42, 1.34]], coat);
    cut([[-0.1, 0.86], [0.1, 0.86], [0.13, 1.5], [-0.13, 1.5]], kind === 'deacon' ? 0x3a1418 : 0xd9c9a4);
    disc(0, 1.64, 0.175, skin);
    if (kind === 'deacon') {
      cut([[-0.1, 1.44], [0.1, 1.44], [0.09, 1.53], [-0.09, 1.53]], [1.5, 1.45, 1.3]);
      cut([[-0.32, 1.72], [0.32, 1.72], [0.32, 1.78], [-0.32, 1.78]], 0x0f0d10);
      cut([[-0.17, 1.78], [0.17, 1.78], [0.2, 2.1], [-0.2, 2.1]], 0x0f0d10);
      cut([[-0.172, 1.79], [0.172, 1.79], [0.176, 1.86], [-0.176, 1.86]], [2.0, 1.4, 0.4]);
    } else {
      cut([[-0.18, 1.62], [0.18, 1.62], [0.1, 1.44], [0, 1.38], [-0.1, 1.44]], [1.5, 0.26, 0.18]);
      cut([[-0.4, 1.77], [0.4, 1.77], [0.34, 1.71], [-0.34, 1.71]], 0x3a2616);
      cut([[-0.19, 1.77], [0.19, 1.77], [0.14, 2.0], [0, 1.95], [-0.14, 2.0]], 0x4a3220);
    }
    for (const x of [-0.065, 0.065]) disc(x, 1.68, 0.024, 0x0e0c0a, 6);
    ring(0, 1.2, 0.19);
  }
  return done(m);
}

/** A bottle (amber or green glass, a little lit by the sun). */
export function bottleModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  // a stage bottle, not a real one: fat and bright enough to pick out of the brush at twelve metres on a phone
  m.cyl(0, 0, 0.27, 0, 0.07, 0.07, 7, [0.3, 1.25, 0.45], 0.9);
  m.cyl(0, 0.1, 0.19, 0, 0.074, 0.074, 7, [1.5, 1.35, 1.0], 0.2);
  m.cyl(0, 0.27, 0.36, 0, 0.07, 0.026, 7, [0.3, 1.25, 0.45], 0.9);
  m.cyl(0, 0.36, 0.44, 0, 0.026, 0.026, 6, [0.6, 2.1, 0.8], 0.9);
  return done(m);
}

/** A short post (trackside bottles stand on these). */
export function postModel(h: number): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.cyl(0, 0, h, 0, 0.08, 0.07, 6, WOOD.grey, 0);
  m.box(0, h - 0.02, 0, 0.2, 0.04, 0.2, WOOD.dark, 0);
  return done(m);
}

/** A powder keg marked XXX. */
export function kegModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  barrel(m, 0, 0, 0, 0x8c3a2a);
  m.box(0, 0.5, 0.31, 0.3, 0.1, 0.01, 0xf0ead8, 0);
  return done(m);
}

/** A course gate: two striped posts, a painted cloth between them with an arrow through, and little flags. Read from sixty metres. */
export function gateModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const [RED, CREAM, GOLD]: Col[] = [0xb8402e, [1.3, 1.22, 1.0], [1.9, 1.35, 0.5]];
  for (const x of [-2.2, 2.2]) {
    for (let i = 0; i < 5; i++) m.cyl(x, i ? i * 0.68 : -0.4, (i + 1) * 0.68, 0, 0.1, 0.1, 6, i % 2 ? CREAM : RED, 0);
    m.blob(x, 3.55, 0, 0.14, 0.17, 0.14, 6, 3, [3, 2, 0.7], 0.6);
  }
  m.rod([-2.2, 3.32, 0], [2.2, 3.32, 0], 0.045, 0.045, 5, WOOD.dark, 0);
  // (cloth on both faces: a gate is run at from either side)
  for (const s of [-1, 1]) {
    const on = (pts: [number, number][], z: number, col: Col) => m.poly((s > 0 ? pts : [...pts].reverse()).map(([x, y]) => [x, y, s * z] as [number, number, number]), col, 0);
    on([[-2.05, 2.66], [2.05, 2.66], [2.05, 3.28], [-2.05, 3.28]], 0.012, CREAM);
    for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3) on([[-2.05 + i * 0.683, 2.66], [-2.05 + (i + 0.5) * 0.683, 2.66], [-2.05 + (i + 0.5) * 0.683, 3.28], [-2.05 + i * 0.683, 3.28]], 0.016, RED);
    // the way is through and on: an arrow up
    on([[-0.13, 2.7], [0.13, 2.7], [0.13, 2.96], [-0.13, 2.96]], 0.02, RED);
    on([[-0.34, 2.94], [0.34, 2.94], [0, 3.24]], 0.02, RED);
  }
  for (const [i, x] of [-1.75, -1.25, 1.25, 1.75].entries()) m.poly([[x - 0.2, 2.66, 0], [x + 0.2, 2.66, 0], [x, 2.3, 0.04]], i % 2 ? RED : GOLD, 0, 0, true);
  return done(m);
}

/** A US Mail sack. */
export function sackModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.blob(0, 0.25, 0, 0.32, 0.25, 0.22, 7, 3, 0xbfae8a, 0);
  m.cyl(0, 0.45, 0.58, 0, 0.08, 0.12, 6, 0xa8976f, 0);
  m.box(0, 0.28, 0.215, 0.3, 0.12, 0.01, [1.6, 0.4, 0.3], 0.2);
  return done(m);
}

/** A stagecoach wagon on its side. */
export function wreckModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.push().rotate(0, 0, 1.35).translate(0.6, -0.4, 0);
  wagon(m, 0, 0, 0, true);
  m.pop();
  crate(m, 1.6, 1.5, 0, 0.6, 0.5);
  crate(m, -1.8, -1, 0, 0.5, -0.3, WOOD.grey);
  return done(m);
}

/** Split rock with raw silver in the seams. */
export function seamModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const silver: Col = [2.1, 2.2, 2.4];
  m.blob(0, 0.5, 0, 1.0, 0.6, 0.8, 7, 3, ROCK, 0);
  m.blob(0.9, 0.35, 0.4, 0.6, 0.4, 0.5, 6, 3, shade(ROCK, 1.1), 0);
  m.blob(-0.8, 0.3, 0.3, 0.5, 0.35, 0.5, 6, 3, shade(ROCK, 0.9), 0);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    m.box(Math.cos(a) * 0.6, 0.45 + Math.sin(i * 1.7) * 0.25, Math.sin(a) * 0.5 + 0.35, 0.08, 0.3, 0.06, silver, 1);
  }
  return done(m);
}

// ------------------------------------------------------------------ what lies by the road (roadside.ts)

/** A peddler's two-wheeled handcart tipped on its nose, one wheel off and lying by it. */
export function handcartModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const red: Col = 0x7a3528;
  m.push().translate(0, 0.42, 0).rotate(0.34, 0, 0.3);
  m.box(0, 0, 0, 1.05, 0.07, 1.7, WOOD.grey, 0);
  for (const x of [-0.52, 0.52]) for (let k = 0; k < 2; k++) m.box(x, 0.14 + k * 0.17, 0, 0.05, 0.15, 1.7, shade(red, 1 - k * 0.14), 0);
  m.box(0, 0.22, -0.84, 1.05, 0.34, 0.05, shade(red, 0.9), 0);
  for (const x of [-0.42, 0.42]) m.rod([x, 0, 0.8], [x * 0.9, 0.06, 1.95], 0.035, 0.03, 5, WOOD.raw, 0);
  m.rod([-0.38, 0.06, 1.9], [0.38, 0.06, 1.9], 0.025, 0.025, 5, WOOD.raw, 0);
  m.rod([-0.78, -0.08, 0], [0.62, -0.08, 0], 0.035, 0.035, 5, IRON, 0.4);
  // drawers for pins, one hanging out, and a bolt of blue calico run off down the boards
  for (let k = 0; k < 3; k++) m.box(-0.3 + k * 0.3, 0.2, -0.6 + (k === 1 ? 0.2 : 0), 0.26, 0.24, 0.36, shade(WOOD.tan, 0.9 + k * 0.08), 0);
  m.box(0.1, 0.06, 0.5, 0.42, 0.02, 0.95, 0x4a6480, 0);
  m.push().translate(-0.78, -0.08, 0).rotate(0, 0, 0.1);
  cartWheel(m, 0.46, WOOD.dark, 8);
  m.pop();
  m.pop();
  m.push().translate(1.25, 0.06, 0.5).rotate(0, 0, Math.PI / 2 - 0.05);
  cartWheel(m, 0.46, WOOD.dark, 8);
  m.pop();
  return done(m);
}

/** A steer some days dead: down on its side, ribs showing. */
export function carcassModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const hide: Col = 0x6a4632;
  m.blob(0, 0.26, 0, 0.42, 0.34, 0.82, 9, 5, hide, 0.05);
  m.blob(0.05, 0.3, 0.62, 0.32, 0.27, 0.4, 8, 4, shade(hide, 0.9), 0.05);
  m.rod([0.05, 0.26, 0.85], [0.18, 0.16, 1.3], 0.18, 0.13, 7, shade(hide, 0.95), 0.05);
  m.blob(0.22, 0.15, 1.42, 0.13, 0.13, 0.27, 7, 4, shade(hide, 1.1), 0.05);
  for (const s of [-1, 1]) m.rod([0.22 + s * 0.08, 0.22, 1.3], [0.22 + s * 0.42, 0.34 + s * 0.06, 1.2], 0.035, 0.012, 5, BONE, 0.3);
  for (const [z, d] of [[0.55, 0.1], [0.42, -0.12], [-0.5, 0.06], [-0.66, -0.14]] as const) {
    m.rod([0.3, 0.2, z], [0.82, 0.13, z + d], 0.075, 0.05, 6, shade(hide, 0.85), 0);
    m.rod([0.82, 0.13, z + d], [1.2, 0.06, z + d * 2.4], 0.045, 0.05, 6, shade(hide, 0.6), 0);
  }
  m.blob(0.1, 0.42, -0.05, 0.3, 0.2, 0.42, 8, 4, 0x4a1712, 0.35);
  for (let k = 0; k < 5; k++) {
    const z = -0.36 + k * 0.17;
    m.rod([-0.12, 0.56, z], [0.2, 0.66, z + 0.02], 0.024, 0.022, 5, BONE, 0.2);
    m.rod([0.2, 0.66, z + 0.02], [0.44, 0.46, z + 0.04], 0.022, 0.014, 5, BONE, 0.2);
  }
  m.rod([0, 0.3, -0.8], [0.16, 0.05, -1.25], 0.04, 0.02, 5, shade(hide, 0.7), 0);
  return done(m);
}

/** A crate sprung open. */
export function crateModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  crate(m, 0, 0, 0, 0.6, 0.2, WOOD.grey);
  m.box(0.62, 0.03, 0.2, 0.6, 0.03, 0.5, WOOD.tan, 0);
  return done(m);
}

/** A black hood let fall, with its red cord. */
export function hoodModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const cloth: Col = 0x342b2a;
  m.blob(0, 0.06, 0, 0.42, 0.08, 0.34, 9, 3, cloth, 0);
  m.blob(0.12, 0.17, -0.06, 0.2, 0.15, 0.18, 8, 4, shade(cloth, 1.3), 0);
  // its mouth, turned out: the red lining
  m.blob(0.2, 0.16, 0.08, 0.13, 0.1, 0.05, 8, 3, 0x9a3026, 0);
  m.rod([-0.36, 0.05, 0.14], [0.12, 0.04, 0.46], 0.026, 0.026, 5, 0xa8342a, 0.1);
  m.rod([0.12, 0.04, 0.46], [0.5, 0.04, 0.26], 0.026, 0.026, 5, 0xa8342a, 0.1);
  return done(m);
}

/** A slant-topped counting desk, the book open on it and a candle burnt low. */
export function ledgerModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (const x of [-0.42, 0.42]) for (const z of [-0.25, 0.25]) m.box(x, 0.45, z, 0.07, 0.9, 0.07, WOOD.dark, 0);
  m.box(0, 0.24, 0, 0.8, 0.05, 0.46, WOOD.dark, 0);
  m.push().translate(0, 0.95, 0).rotate(0.2, 0, 0);
  m.box(0, 0, 0, 1.0, 0.09, 0.64, shade(WOOD.dark, 1.15), 0.1);
  m.box(0, 0.06, 0, 0.62, 0.03, 0.44, 0x3a1614, 0.1);
  for (const s of [-1, 1]) {
    m.push().translate(s * 0.145, 0.085, 0).rotate(0, 0, s * 0.09);
    m.box(0, 0, 0, 0.28, 0.03, 0.4, 0xd8cba8, 0);
    for (let k = 0; k < 7; k++) m.box(0, 0.017, -0.15 + k * 0.05, 0.2 - (k % 3) * 0.03, 0.003, 0.012, 0x3a2c22, 0);
    m.pop();
  }
  m.pop();
  m.cyl(0.4, 0.98, 1.1, -0.2, 0.03, 0.028, 7, 0xe6dcc0, 0.2);
  m.blob(0.4, 1.14, -0.2, 0.014, 0.035, 0.014, 6, 3, [5, 2.8, 0.8], 0);
  for (let k = 0; k < 5; k++) m.cyl(-0.4 + (k % 3) * 0.05, 0.99 + k * 0.008, 1.0 + k * 0.008, -0.2 + (k % 2) * 0.05, 0.022, 0.022, 8, BRASS, 0.8);
  return done(m);
}

/** Six dinner pails in a row, lids on, on a plank; the last one is open and empty. */
export function pailsModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.box(0, 0.16, 0, 2.0, 0.06, 0.34, WOOD.grey, 0);
  for (const x of [-0.8, 0.8]) m.box(x, 0.07, 0, 0.1, 0.14, 0.32, WOOD.dark, 0);
  for (let k = 0; k < 6; k++) {
    const x = -0.8 + k * 0.32;
    const tin = shade(0x8d9294, 0.8 + ((k * 5) % 4) * 0.09);
    const y = 0.19;
    m.cyl(x, y, y + 0.24, 0, 0.1, 0.11, 10, tin, 0.55);
    if (k === 5) {
      m.cyl(x, y + 0.235, y + 0.242, 0, 0.09, 0.09, 10, 0x1c1a18, 0);
      m.cyl(x + 0.03, 0, 0.02, 0.36, 0.115, 0.115, 10, tin, 0.55);
    } else {
      m.cyl(x, y + 0.24, y + 0.27, 0, 0.115, 0.1, 10, shade(tin, 1.1), 0.55);
      m.cyl(x, y + 0.27, y + 0.3, 0, 0.022, 0.018, 6, IRON, 0.4);
    }
  }
  return done(m);
}

/** Two standing stones, a pace apart. */
export function stonesModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  m.push().rotate(0.06, 0.3, 0.08);
  m.cyl(-1.5, -0.3, 1.9, 0, 0.42, 0.22, 6, ROCK, 0);
  m.pop();
  m.push().rotate(-0.05, 1.1, -0.1);
  m.cyl(1.0, -0.3, 1.5, 0.9, 0.46, 0.26, 6, shade(ROCK, 1.1), 0);
  m.pop();
  return done(m);
}

/** A small bird in the air, wings up or down (two poses, shown turn about). */
export function birdModel(up: boolean, dark: boolean): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const c: Col = dark ? 0x2a2622 : 0xc9c2b4;
  m.blob(0, 0, 0, 0.055, 0.05, 0.14, 6, 4, c, 0);
  m.blob(0, 0.03, 0.14, 0.036, 0.036, 0.045, 6, 3, shade(c, 0.85), 0);
  m.poly([[-0.03, 0, -0.1], [0.03, 0, -0.1], [0.07, 0, -0.27], [-0.07, 0, -0.27]], shade(c, 0.8), 0, undefined, true);
  const y = up ? 0.2 : -0.12;
  for (const s of [-1, 1]) {
    m.poly([[s * 0.04, 0.02, 0.09], [s * 0.2, y * 0.6, 0.1], [s * 0.2, y * 0.6, -0.07], [s * 0.04, 0.02, -0.07]], c, 0, undefined, true);
    m.poly([[s * 0.2, y * 0.6, 0.1], [s * 0.42, y, -0.06], [s * 0.2, y * 0.6, -0.07]], shade(c, 0.75), 0, undefined, true);
  }
  return done(m);
}
