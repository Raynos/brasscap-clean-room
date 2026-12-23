// Iron, brass and hickory: every weapon in the zone, modelled in code.
// Convention: the grip sits at the origin and the weapon points down +z with
// +y up (sights on top). Melee weapons are pre-tilted so that, dropped into a
// hand socket, the blade leads forward of the fist instead of along the arm.
import * as THREE from 'three';
import { disposeTree } from '../render/dispose';
import type { WeaponClass } from '../game/defs';
import { makeLit } from '../render/lit';
import { MeshBuilder, shade, type Col } from './build';
import type { Humanoid } from './humanoid';
import { ironLook, navy } from './iron';
import { addFittings } from './fittings';

export interface WeaponModel {
  fittings?: number;
  cls: WeaponClass;
  mesh: THREE.Mesh;
  /** Where shots leave (guns) or the far end of the striking edge (melee). */
  tip: THREE.Vector3;
  /** Near end of the striking edge, for swing trails. */
  base: THREE.Vector3;
  /** Where the off hand holds a long gun or a two-handed haft. */
  support: THREE.Vector3;
  twoHanded: boolean;
  ranged: boolean;
}

const STEEL = 0x70777f;
const BLUED = 0x23262c;
const WOOD = 0x6a3d22;
const DARKWOOD = 0x3e2415;
const BRASS = 0xc9973a;
const LEATHER = 0x4a2f1c;
const HEMP = 0xb89b68;

const TILT = -1.1;

let sharedMat: THREE.ShaderMaterial | null = null;
export function weaponMaterial(): THREE.ShaderMaterial {
  if (!sharedMat) {
    sharedMat = makeLit({ rim: 0.5 });
    sharedMat.uniforms.uTint!.value.setScalar(0.62);
  }
  return sharedMat;
}

function tilted(z: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(0, y, z).applyEuler(new THREE.Euler(TILT, 0, 0));
}

/** A flat blade in the yz plane: outline points (z, y), thickness in x. */
function blade(m: MeshBuilder, outline: [number, number][], thick: number, col: Col, gloss: number, edgeCol: Col): void {
  // fan both faces around a spine ridge so each face catches light separately
  const n = outline.length;
  const cz = outline.reduce((a, p) => a + p[0], 0) / n;
  const cy = outline.reduce((a, p) => a + p[1], 0) / n;
  for (const sx of [1, -1]) {
    const c = m.vert(sx * thick * 0.5, cy, cz, col, gloss);
    const ring: number[] = [];
    for (const p of outline) ring.push(m.vert(0, p[1], p[0], edgeCol, gloss));
    for (let i = 0; i < n; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % n]!;
      if (sx > 0) m.tri(c, a, b);
      else m.tri(c, b, a);
    }
  }
}

function revolver(m: MeshBuilder, accent: Col): { tip: number } {
  // grip: raked back and down, from the frame to the butt cap
  // (a taper is centred on its y: set at the cap's height the grip hung a finger's width under the
  // frame, joined to nothing, and stood out below the fist as a red block with a brass band round it)
  m.push().translate(0, -0.012, -0.012).rotate(0.42, 0, 0);
  m.taper(0, -0.05, 0, 0.03, 0.11, 0.046, 1.15, 0.85, WOOD, 0.3);
  m.box(0, -0.108, 0, 0.034, 0.012, 0.05, accent, 0.9);
  m.pop();
  // frame
  m.box(0, 0.022, 0.03, 0.03, 0.05, 0.1, BLUED, 0.8);
  m.box(0, 0.052, 0.03, 0.022, 0.012, 0.11, BLUED, 0.8); // top strap
  // cylinder
  m.rod([0, 0.026, 0.008], [0, 0.026, 0.07], 0.027, 0.027, 6, shade(BLUED, 1.5), 0.9);
  // barrel + ejector rod
  m.rod([0, 0.04, 0.075], [0, 0.04, 0.275], 0.0125, 0.011, 6, BLUED, 0.85);
  m.rod([0.006, 0.02, 0.078], [0.006, 0.02, 0.2], 0.006, 0.006, 4, shade(BLUED, 1.4), 0.85);
  m.box(0, 0.058, 0.262, 0.005, 0.014, 0.014, accent, 0.9); // front sight
  // hammer + trigger guard
  m.push().translate(0, 0.052, -0.022).rotate(-0.6, 0, 0);
  m.box(0, 0.016, 0, 0.012, 0.036, 0.012, shade(BLUED, 1.6), 0.9);
  m.pop();
  m.box(0, -0.016, 0.045, 0.008, 0.006, 0.05, accent, 0.9);
  m.box(0, -0.006, 0.07, 0.008, 0.022, 0.006, accent, 0.9);
  m.box(0, -0.004, 0.04, 0.005, 0.018, 0.006, shade(BLUED, 1.5), 0.9);
  return { tip: 0.28 };
}

/** loft() stacks along y; guns run along z, so build stocks rotated. */
function alongZ(m: MeshBuilder, f: () => void): void {
  // map builder (x, y, z) -> (x, z', y'): rotate +90deg about x sends +y to +z and +z to -y
  m.push().rotate(Math.PI / 2, 0, 0);
  f();
  m.pop();
}

function stockZ(m: MeshBuilder, wood: Col, len: number, drop: number): void {
  // In the rotated frame: builder-y = world z, builder-z = -world y.
  alongZ(m, () => {
    m.loft(
      [
        { p: [0, -len, 0.03 + drop], rx: 0.021, rz: 0.06, col: shade(wood, 0.85), gloss: 0.3 },
        { p: [0, -len * 0.55, 0.02 + drop * 0.5], rx: 0.02, rz: 0.046, col: shade(wood, 0.92), gloss: 0.3 },
        { p: [0, -0.05, 0.014], rx: 0.018, rz: 0.03, col: wood, gloss: 0.3 },
        { p: [0, 0.03, 0.0], rx: 0.017, rz: 0.025, col: wood, gloss: 0.3 },
      ],
      6,
      true,
      true,
    );
  });
}

function lever(m: MeshBuilder, accent: Col): { tip: number; support: number } {
  stockZ(m, WOOD, 0.34, 0.035);
  m.box(0, -0.035, -0.345, 0.04, 0.125, 0.012, accent, 0.9); // butt plate
  // receiver
  m.box(0, 0.022, 0.1, 0.034, 0.066, 0.17, accent, 0.9);
  m.box(0, 0.058, 0.1, 0.026, 0.008, 0.15, shade(BLUED, 1.3), 0.85);
  // lever loop
  m.box(0, -0.022, 0.085, 0.012, 0.008, 0.12, BLUED, 0.85);
  m.box(0, -0.05, 0.05, 0.012, 0.008, 0.085, BLUED, 0.85);
  m.box(0, -0.036, 0.01, 0.012, 0.036, 0.008, BLUED, 0.85);
  m.box(0, -0.036, 0.092, 0.012, 0.036, 0.008, BLUED, 0.85);
  m.box(0, -0.014, 0.13, 0.006, 0.02, 0.006, shade(BLUED, 1.5), 0.9); // trigger
  // hammer
  m.push().translate(0, 0.058, 0.022).rotate(-0.7, 0, 0);
  m.box(0, 0.014, 0, 0.012, 0.03, 0.012, shade(BLUED, 1.6), 0.9);
  m.pop();
  // forestock
  alongZ(m, () => {
    m.loft(
      [
        { p: [0, 0.185, -0.012], rx: 0.02, rz: 0.028, col: WOOD, gloss: 0.3 },
        { p: [0, 0.42, -0.016], rx: 0.018, rz: 0.023, col: shade(WOOD, 0.92), gloss: 0.3 },
      ],
      6,
      true,
      true,
    );
  });
  m.box(0, 0.016, 0.425, 0.04, 0.05, 0.014, accent, 0.9); // band
  // barrel + magazine tube
  m.rod([0, 0.034, 0.185], [0, 0.034, 0.82], 0.0115, 0.0105, 6, BLUED, 0.85);
  m.rod([0, 0.008, 0.42], [0, 0.008, 0.78], 0.009, 0.009, 6, shade(BLUED, 1.25), 0.85);
  m.box(0, 0.05, 0.8, 0.005, 0.014, 0.012, accent, 0.9);
  m.box(0, 0.052, 0.3, 0.012, 0.014, 0.006, BLUED, 0.8); // rear sight
  return { tip: 0.83, support: 0.34 };
}

function coachgun(m: MeshBuilder, accent: Col): { tip: number; support: number } {
  stockZ(m, DARKWOOD, 0.3, 0.045);
  m.box(0, 0.02, 0.07, 0.052, 0.06, 0.11, shade(STEEL, 0.8), 0.85); // breech
  m.box(0, 0.05, 0.03, 0.01, 0.012, 0.05, accent, 0.9); // top lever
  for (const sx of [-1, 1]) {
    m.rod([sx * 0.014, 0.03, 0.12], [sx * 0.014, 0.03, 0.6], 0.0145, 0.0135, 6, BLUED, 0.85);
    // exposed hammers
    m.push().translate(sx * 0.02, 0.052, 0.025).rotate(-0.7, 0, 0);
    m.box(0, 0.014, 0, 0.01, 0.03, 0.012, shade(STEEL, 1.2), 0.9);
    m.pop();
  }
  alongZ(m, () => {
    m.loft(
      [
        { p: [0, 0.14, -0.006], rx: 0.03, rz: 0.022, col: DARKWOOD, gloss: 0.3 },
        { p: [0, 0.34, -0.012], rx: 0.026, rz: 0.018, col: shade(DARKWOOD, 0.9), gloss: 0.3 },
      ],
      6,
      true,
      true,
    );
  });
  m.box(0, -0.018, 0.08, 0.01, 0.006, 0.09, accent, 0.9);
  m.box(0, -0.008, 0.12, 0.01, 0.022, 0.006, accent, 0.9);
  m.box(0, 0.046, 0.59, 0.006, 0.008, 0.008, accent, 0.9);
  return { tip: 0.61, support: 0.26 };
}

function buffalo(m: MeshBuilder, accent: Col): { tip: number; support: number } {
  stockZ(m, WOOD, 0.36, 0.05);
  m.box(0, -0.05, -0.365, 0.042, 0.13, 0.012, shade(STEEL, 0.8), 0.85);
  // falling-block receiver, case-hardened
  m.box(0, 0.024, 0.085, 0.04, 0.075, 0.13, shade(STEEL, 0.75), 0.9);
  m.box(0, -0.026, 0.085, 0.012, 0.008, 0.13, BLUED, 0.85); // lever
  m.box(0, -0.04, 0.03, 0.012, 0.03, 0.008, BLUED, 0.85);
  m.push().translate(0.018, 0.06, 0.03).rotate(-0.7, 0, 0);
  m.box(0, 0.018, 0, 0.012, 0.04, 0.014, shade(STEEL, 1.2), 0.9);
  m.pop();
  // heavy octagon barrel
  m.rod([0, 0.036, 0.15], [0, 0.036, 1.0], 0.0175, 0.015, 8, BLUED, 0.85);
  alongZ(m, () => {
    m.loft(
      [
        { p: [0, 0.15, -0.006], rx: 0.024, rz: 0.03, col: WOOD, gloss: 0.3 },
        { p: [0, 0.4, -0.014], rx: 0.02, rz: 0.022, col: shade(WOOD, 0.9), gloss: 0.3 },
      ],
      6,
      true,
      true,
    );
  });
  m.box(0, 0.014, 0.405, 0.044, 0.05, 0.016, accent, 0.9);
  // tall tang sight and a globe front sight
  m.box(0, 0.105, -0.01, 0.006, 0.11, 0.006, accent, 0.9);
  m.box(0, 0.16, -0.01, 0.024, 0.024, 0.006, accent, 0.9);
  m.box(0, 0.066, 0.975, 0.014, 0.02, 0.02, BLUED, 0.85);
  return { tip: 1.01, support: 0.36 };
}

function knife(m: MeshBuilder, accent: Col): { tip: number; base: number } {
  m.rod([0, 0, -0.055], [0, 0, 0.055], 0.016, 0.018, 6, DARKWOOD, 0.3);
  m.box(0, 0, -0.06, 0.03, 0.036, 0.014, accent, 0.9);
  m.box(0, -0.004, 0.062, 0.018, 0.075, 0.012, accent, 0.9);
  // clip-point bowie: spine up (+y), edge down
  blade(
    m,
    [
      [0.068, 0.02],
      [0.25, 0.021],
      [0.3, 0.008],
      [0.345, 0.002],
      [0.29, -0.024],
      [0.068, -0.028],
    ],
    0.009,
    STEEL,
    0.92,
    shade(STEEL, 1.5),
  );
  return { tip: 0.345, base: 0.07 };
}

function sabre(m: MeshBuilder, accent: Col): { tip: number; base: number } {
  m.rod([0, 0, -0.07], [0, 0, 0.06], 0.015, 0.016, 6, LEATHER, 0.2);
  m.blob(0, 0, -0.078, 0.02, 0.02, 0.02, 6, 2, accent, 0.9);
  m.box(0, 0, 0.066, 0.05, 0.06, 0.01, accent, 0.9);
  // knuckle bow
  m.rod([0, -0.03, 0.066], [0, -0.055, 0.0], 0.005, 0.005, 4, accent, 0.9);
  m.rod([0, -0.055, 0.0], [0, -0.012, -0.075], 0.005, 0.005, 4, accent, 0.9);
  // long curved blade: curves back toward the spine at the point
  const out: [number, number][] = [];
  const N = 7;
  const L = 0.86;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    out.push([0.072 + u * L, 0.016 + 0.085 * u * u * (1 - 0.15 * u) * (u < 1 ? 1 : 1.05)]);
  }
  for (let i = N - 1; i >= 0; i--) {
    const u = i / N;
    const w = 0.034 - 0.012 * u;
    out.push([0.072 + u * L, 0.016 + 0.085 * u * u * (1 - 0.15 * u) - w]);
  }
  blade(m, out, 0.008, shade(STEEL, 1.1), 0.95, shade(STEEL, 1.6));
  return { tip: 0.93, base: 0.12 };
}

function haft(m: MeshBuilder, z0: number, z1: number, r: number, wood: Col): void {
  m.rod([0, 0, z0], [0, 0, z1], r * 1.08, r * 0.92, 6, wood, 0.25);
  // grip wraps
  m.rod([0, 0, -0.06], [0, 0, 0.06], r * 1.18, r * 1.18, 6, LEATHER, 0.15);
}

function pick(m: MeshBuilder, accent: Col): { tip: number; base: number; support: number } {
  haft(m, -0.3, 0.68, 0.019, WOOD);
  m.box(0, 0, 0.66, 0.05, 0.07, 0.07, shade(STEEL, 0.7), 0.85); // eye
  // two curved spikes: one long point, one chisel
  m.rod([0, 0.03, 0.66], [0, 0.2, 0.64], 0.022, 0.014, 4, STEEL, 0.9);
  m.rod([0, 0.2, 0.64], [0, 0.34, 0.58], 0.014, 0.002, 4, shade(STEEL, 1.35), 0.95);
  m.rod([0, -0.03, 0.66], [0, -0.19, 0.64], 0.022, 0.015, 4, STEEL, 0.9);
  m.rod([0, -0.19, 0.64], [0, -0.3, 0.59], 0.015, 0.006, 4, shade(STEEL, 1.35), 0.95);
  m.box(0, 0, 0.7, 0.03, 0.04, 0.02, accent, 0.9);
  return { tip: 0.7, base: 0.35, support: -0.24 };
}

function maul(m: MeshBuilder, accent: Col): { tip: number; base: number; support: number } {
  haft(m, -0.34, 0.74, 0.02, DARKWOOD);
  // long narrow double-faced head of a spike maul
  m.taper(0, -0.115, 0.74, 0.056, 0.15, 0.056, 1.25, 1.25, shade(STEEL, 0.8), 0.85, 0);
  m.push().translate(0, 0.0, 0.74).rotate(Math.PI, 0, 0).translate(0, 0, -0.74);
  m.taper(0, -0.115, 0.74, 0.056, 0.15, 0.056, 1.25, 1.25, shade(STEEL, 0.8), 0.85, 0);
  m.pop();
  m.box(0, 0, 0.74, 0.075, 0.09, 0.085, shade(STEEL, 0.65), 0.8);
  m.box(0, 0.195, 0.74, 0.05, 0.012, 0.05, shade(STEEL, 1.4), 0.95);
  m.box(0, -0.195, 0.74, 0.05, 0.012, 0.05, shade(STEEL, 1.4), 0.95);
  m.box(0, 0, 0.69, 0.05, 0.05, 0.016, accent, 0.9);
  return { tip: 0.8, base: 0.4, support: -0.26 };
}

function hatchet(m: MeshBuilder, accent: Col): { tip: number; base: number } {
  haft(m, -0.1, 0.34, 0.015, WOOD);
  m.box(0, 0, 0.31, 0.034, 0.05, 0.05, shade(STEEL, 0.7), 0.85);
  blade(
    m,
    [
      [0.285, -0.02],
      [0.335, -0.02],
      [0.39, -0.135],
      [0.25, -0.135],
    ],
    0.022,
    STEEL,
    0.9,
    shade(STEEL, 1.5),
  );
  m.box(0, 0.035, 0.31, 0.03, 0.03, 0.04, shade(STEEL, 0.9), 0.85); // poll
  m.box(0, 0, -0.105, 0.032, 0.032, 0.012, accent, 0.9);
  return { tip: 0.39, base: 0.2 };
}

function dynamite(m: MeshBuilder): { tip: number } {
  const RED = 0xa3271d;
  const pos: [number, number][] = [
    [0, 0.018],
    [-0.017, -0.011],
    [0.017, -0.011],
  ];
  for (const [x, y] of pos) {
    m.rod([x, y, -0.1], [x, y, 0.1], 0.017, 0.017, 6, RED, 0.25);
    m.rod([x, y, 0.1], [x, y, 0.104], 0.012, 0.012, 6, 0xd8c9a0, 0);
  }
  m.box(0, 0, -0.04, 0.076, 0.066, 0.014, HEMP, 0);
  m.box(0, 0, 0.05, 0.076, 0.066, 0.014, HEMP, 0);
  // fuse, with a tip that glows (colour > 1 blooms)
  m.rod([0, 0.018, 0.104], [0.01, 0.05, 0.15], 0.004, 0.004, 4, 0x2a2420, 0);
  m.blob(0.01, 0.052, 0.152, 0.01, 0.01, 0.01, 4, 2, [6, 3.2, 0.8], 0);
  return { tip: 0.15 };
}

function lariat(m: MeshBuilder): { tip: number } {
  // a coil of hemp held at the hip
  const loops = 4;
  const seg = 10;
  for (let l = 0; l < loops; l++) {
    const r = 0.15 + l * 0.006;
    const x = (l - (loops - 1) / 2) * 0.02;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      const a1 = ((i + 1) / seg) * Math.PI * 2;
      m.rod(
        [x + Math.sin(a0 * 3 + l) * 0.004, Math.cos(a0) * r - r, Math.sin(a0) * r],
        [x + Math.sin(a1 * 3 + l) * 0.004, Math.cos(a1) * r - r, Math.sin(a1) * r],
        0.0085,
        0.0085,
        4,
        l % 2 ? HEMP : shade(HEMP, 0.86),
        0,
      );
    }
  }
  m.box(0, -0.004, 0, 0.1, 0.02, 0.03, LEATHER, 0.1);
  return { tip: 0.2 };
}

/** Build a weapon. `accent` recolours the brass (rarer guns wear silver or gold). */
export function buildWeapon(cls: WeaponClass, accent: number = BRASS, fittings = 0): WeaponModel {
  const m = new MeshBuilder();
  let tip = new THREE.Vector3(0, 0.04, 0.3);
  let base = new THREE.Vector3();
  let support = new THREE.Vector3(0, 0, 0.3);
  let twoHanded = false;
  let ranged = false;
  const melee = (f: () => { tip: number; base: number; support?: number }, two: boolean) => {
    m.push().rotate(TILT, 0, 0);
    const r = f();
    m.pop();
    tip = tilted(r.tip);
    base = tilted(r.base);
    support = tilted(r.support ?? 0);
    twoHanded = two;
  };
  switch (cls) {
    case 'revolvers': {
      const r = typeof location !== 'undefined' && new URLSearchParams(location.search).get('iron') === 'old'
        ? revolver(m, accent) : navy(m, accent, ironLook());
      tip.set(0, 0.04, r.tip);
      ranged = true;
      break;
    }
    case 'lever': {
      const r = lever(m, accent);
      tip.set(0, 0.034, r.tip);
      support.set(0, -0.01, r.support);
      twoHanded = ranged = true;
      break;
    }
    case 'coachgun': {
      const r = coachgun(m, accent);
      tip.set(0, 0.03, r.tip);
      support.set(0, -0.01, r.support);
      twoHanded = ranged = true;
      break;
    }
    case 'buffalo': {
      const r = buffalo(m, accent);
      tip.set(0, 0.036, r.tip);
      support.set(0, -0.01, r.support);
      twoHanded = ranged = true;
      break;
    }
    case 'knife':
      melee(() => knife(m, accent), false);
      break;
    case 'sabre':
      melee(() => sabre(m, accent), false);
      break;
    case 'hatchet':
      melee(() => hatchet(m, accent), false);
      break;
    case 'pick':
      melee(() => pick(m, accent), true);
      break;
    case 'maul':
      melee(() => maul(m, accent), true);
      break;
    case 'dynamite': {
      const r = dynamite(m);
      tip.set(0, 0.05, r.tip);
      break;
    }
    case 'lariat': {
      const r = lariat(m);
      tip.set(0, 0, r.tip);
      break;
    }
  }
  if (fittings) addFittings(m, cls, fittings);
  const mesh = new THREE.Mesh(m.geometry(), weaponMaterial());
  mesh.frustumCulled = false;
  return { cls, mesh, tip, base, support, twoHanded, ranged, fittings };
}

const _basis = new THREE.Matrix4();
const _bx = new THREE.Vector3();
const _by = new THREE.Vector3();
const _bz = new THREE.Vector3();

/** Lay a long gun as it hangs in the `back` socket. */
export function slingPose(w: WeaponModel): void {
  const lean = 1.1; // radians up from level
  _bz.set(Math.cos(lean), Math.sin(lean), 0.07).normalize(); // the bore: the butt stands off the back, on the bedroll
  _by.set(-Math.sin(lean), Math.cos(lean), 0); // sights toward the spine
  _bx.crossVectors(_by, _bz).normalize();
  _by.crossVectors(_bz, _bx);
  w.mesh.quaternion.setFromRotationMatrix(_basis.makeBasis(_bx, _by, _bz));
  // hang it by its middle
  w.mesh.position.set(0, 0, 0).addScaledVector(_bz, -(w.tip.z - 0.35) / 2);
}

/**
 * Sling a long gun across a body's back: butt low by the right hip, muzzle up
 * past the left shoulder (null clears it). It is one more small mesh, so this
 * is for the player, not for a crowd.
 */
export function stowOnBack(h: Humanoid, cls: WeaponClass | null, fittings = 0): void {
  const old = h.stowed;
  if (old) {
    if (old.cls === cls && old.fittings === fittings) return;
    disposeTree(old.mesh, []);
    h.stowed = undefined;
  }
  if (!cls) return;
  const w = buildWeapon(cls, undefined, fittings);
  slingPose(w);
  w.mesh.layers.mask = h.root.layers.mask;
  h.sockets.back.add(w.mesh);
  h.stowed = w;
}
