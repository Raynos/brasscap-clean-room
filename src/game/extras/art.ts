// Low-poly models for the optional content, built with MeshBuilder like the
// rest of the world (vertex colour = albedo, alpha = gloss; channels over 1
// glow). Origin on the ground, +z is the front. Every function returns a
// fresh geometry; callers build each once and instance it.
import * as THREE from 'three';
import { MeshBuilder, shade, type Col } from '../../chars/build';
import { lanternPost } from '../../world/props/marks';
import { barrel, crate, wagon, WOOD } from '../../world/props/town';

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

/** A tin shooting-gallery target on a stick, pivot at ground level on the stick. */
export function tinModel(kind: TinKind): THREE.BufferGeometry {
  const m = new MeshBuilder();
  // the stick runs a metre into the ground so raised tins still stand on it
  m.box(0, 0, -0.02, 0.05, 2, 0.04, IRON, 0.3);
  if (kind === 'duck') {
    m.box(0, 1.15, 0, 0.5, 0.28, 0.02, [1.6, 1.25, 0.3], 0.6);
    m.box(0.18, 1.36, 0, 0.18, 0.18, 0.02, [1.6, 1.25, 0.3], 0.6);
    m.box(0.3, 1.34, 0, 0.1, 0.05, 0.02, 0xd8442c, 0.4);
  } else {
    const body: Col = kind === 'deacon' ? 0x1e1a18 : 0x5a5650;
    m.box(0, 1.2, 0, 0.42, 0.55, 0.02, body, 0.6);
    m.box(0, 1.6, 0, 0.22, 0.24, 0.02, body, 0.6);
    m.box(0, 1.76, 0, kind === 'deacon' ? 0.2 : 0.36, kind === 'deacon' ? 0.18 : 0.06, 0.02, body, 0.6);
    if (kind === 'deacon') m.box(0, 1.46, 0.012, 0.1, 0.05, 0.01, 0xf0ead8, 0.3);
    // the bullseye
    m.cyl(0, 1.2, 1.2, 0.012, 0.1, 0.1, 10, [2.4, 0.5, 0.25], 0.4);
    m.box(0, 1.2, 0.014, 0.1, 0.1, 0.004, [2.4, 0.5, 0.25], 0.4);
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

/** A course gate: two posts and a lantern bar. */
export function gateModel(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (const x of [-2.2, 2.2]) {
    m.cyl(x, 0, 2.6, 0, 0.1, 0.08, 6, WOOD.grey, 0);
    m.blob(x, 2.7, 0, 0.13, 0.16, 0.13, 6, 3, [3, 2, 0.7], 0.6);
  }
  m.rod([-2.2, 2.45, 0], [2.2, 2.45, 0], 0.05, 0.05, 5, WOOD.dark, 0);
  m.box(0, 2.15, 0, 0.6, 0.4, 0.04, [1.9, 1.35, 0.5], 0.5);
  return done(m);
}

/** A longhorn steer at a gallop pose; the lead wears a brass bell. */
export function steerModel(lead: boolean): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const hide: Col = lead ? 0x5a3a26 : 0x8a5a3a;
  const pale: Col = 0xd8cbb0;
  m.box(0, 1.0, 0, 0.7, 0.6, 1.5, hide, 0.1);
  m.box(0, 1.05, -0.2, 0.72, 0.5, 0.5, pale, 0.1);
  m.box(0, 1.15, 0.9, 0.36, 0.38, 0.5, hide, 0.1);
  m.box(0, 1.05, 1.15, 0.3, 0.24, 0.12, pale, 0.1);
  // the horns (the lead has only one)
  m.rod([0.12, 1.33, 0.85], [0.75, 1.55, 0.8], 0.05, 0.02, 5, 0xe8dcc0, 0.4);
  if (!lead) m.rod([-0.12, 1.33, 0.85], [-0.75, 1.55, 0.8], 0.05, 0.02, 5, 0xe8dcc0, 0.4);
  else m.blob(0, 0.78, 0.82, 0.1, 0.1, 0.1, 6, 3, BRASS_GLOW, 0.9);
  for (const [x, z, a] of [
    [0.24, 0.55, 0.5],
    [-0.24, 0.55, -0.3],
    [0.24, -0.6, -0.4],
    [-0.24, -0.6, 0.4],
  ] as const) {
    m.rod([x, 0.8, z], [x, 0.02, z + a * 0.5], 0.08, 0.06, 5, shade(hide, 0.8), 0);
  }
  m.rod([0, 1.2, -0.75], [0, 0.6, -1.05], 0.04, 0.03, 4, hide, 0);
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
