// People of the mesa: one skeleton, built in code into drifters, townsfolk,
// miners and the Tin Hand in their hammered plate.
import * as THREE from 'three';
import { Rng } from '../core/noise';
import { makeLit } from '../render/lit';
import { MeshBuilder, mixCol, shade, type Col, type Skin } from './build';
import { Rig, type BoneDef } from './rig';

export const B = {
  hips: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  armL: 5,
  foreL: 6,
  handL: 7,
  armR: 8,
  foreR: 9,
  handR: 10,
  thighL: 11,
  shinL: 12,
  footL: 13,
  thighR: 14,
  shinR: 15,
  footR: 16,
  coatB: 17,
  coatL: 18,
  coatR: 19,
} as const;

export const HUMAN = {
  hipY: 0.98,
  thigh: 0.45,
  shin: 0.43,
  upperArm: 0.29,
  foreArm: 0.26,
  shoulderX: 0.215,
  shoulderY: 1.47,
  hipX: 0.1,
  eyeY: 1.72,
};

const BONES: BoneDef[] = [
  { name: 'hips', parent: -1, pos: [0, HUMAN.hipY, 0] },
  { name: 'spine', parent: 0, pos: [0, 0.11, 0] },
  { name: 'chest', parent: 1, pos: [0, 0.19, 0] },
  { name: 'neck', parent: 2, pos: [0, 0.25, 0] },
  { name: 'head', parent: 3, pos: [0, 0.08, 0] },
  { name: 'armL', parent: 2, pos: [HUMAN.shoulderX, 0.19, 0] },
  { name: 'foreL', parent: 5, pos: [0, -HUMAN.upperArm, 0] },
  { name: 'handL', parent: 6, pos: [0, -HUMAN.foreArm, 0] },
  { name: 'armR', parent: 2, pos: [-HUMAN.shoulderX, 0.19, 0] },
  { name: 'foreR', parent: 8, pos: [0, -HUMAN.upperArm, 0] },
  { name: 'handR', parent: 9, pos: [0, -HUMAN.foreArm, 0] },
  { name: 'thighL', parent: 0, pos: [HUMAN.hipX, -0.03, 0] },
  { name: 'shinL', parent: 11, pos: [0, -HUMAN.thigh, 0] },
  { name: 'footL', parent: 12, pos: [0, -HUMAN.shin, 0] },
  { name: 'thighR', parent: 0, pos: [-HUMAN.hipX, -0.03, 0] },
  { name: 'shinR', parent: 14, pos: [0, -HUMAN.thigh, 0] },
  { name: 'footR', parent: 15, pos: [0, -HUMAN.shin, 0] },
  { name: 'coatB', parent: 0, pos: [0, 0.04, -0.1] },
  { name: 'coatL', parent: 0, pos: [0.15, 0.04, 0.02] },
  { name: 'coatR', parent: 0, pos: [-0.15, 0.04, 0.02] },
];

export type HatStyle = 'none' | 'stetson' | 'gambler' | 'bowler' | 'cavalry' | 'sombrero' | 'miner';
export type CoatStyle = 'none' | 'duster' | 'poncho' | 'vest' | 'cavalry' | 'apron' | 'dress';

export interface HumanLook {
  skin: number;
  hair?: number;
  hairStyle?: 'short' | 'long' | 'bun' | 'bald';
  beard?: boolean;
  moustache?: boolean;
  shirt: number;
  pants: number;
  boots: number;
  gloves?: number;
  hat?: HatStyle;
  hatCol?: number;
  hatBand?: number;
  coat?: CoatStyle;
  coatCol?: number;
  coatTrim?: number;
  /** Neckerchief colour. */
  bandana?: number;
  /** Neckerchief pulled up over the nose. */
  mask?: boolean;
  /** 0 none, 1 breastplate, 2 + pauldrons and bracers, 3 + bucket helm. */
  tin?: 0 | 1 | 2 | 3;
  tinCol?: number;
  gunbelt?: boolean;
  bandolier?: boolean;
  star?: boolean;
  female?: boolean;
  /** Girth multiplier (1 = average). */
  bulk?: number;
  /** Overall scale (1 = 1.83 m). */
  height?: number;
}

export interface Humanoid {
  /** Root object: place and rotate this. */
  root: THREE.Group;
  mesh: THREE.SkinnedMesh;
  rig: Rig;
  material: THREE.ShaderMaterial;
  /** Attachment points that follow the skeleton. */
  sockets: { handR: THREE.Object3D; handL: THREE.Object3D; hip: THREE.Object3D; back: THREE.Object3D; head: THREE.Object3D };
  look: HumanLook;
}

const TIN = 0x6c747c;
const BRASS = 0xc9973a;
const LEATHER = 0x5a3a24;

export function buildHumanoid(look: HumanLook, seed = 1): Humanoid {
  const rng = new Rng(seed * 7919 + 13);
  const m = new MeshBuilder();
  const bulk = look.bulk ?? 1;
  const fem = !!look.female;
  const sw = (fem ? 0.9 : 1) * bulk; // shoulder / torso width
  const hw = (fem ? 1.06 : 1) * bulk; // hip width
  const dp = bulk; // depth
  const skin = look.skin;
  const shirt = look.shirt;
  const pants = look.pants;
  const boots = look.boots;
  const tin = look.tin ?? 0;
  const tinCol = look.tinCol ?? TIN;
  const coat = look.coat ?? 'none';
  const coatCol = look.coatCol ?? 0x6b4a2f;
  const sleeveCol: Col = coat === 'duster' || coat === 'cavalry' ? coatCol : shirt;
  const sleeveFat = coat === 'duster' || coat === 'cavalry' ? 1.16 : 1;

  // ---------------------------------------------------------------- torso
  const torsoCol: Col = coat === 'dress' ? (look.coatCol ?? shirt) : shirt;
  m.loft(
    [
      { p: [0, 0.88, 0], rx: 0.13 * hw, rz: 0.1 * dp, col: pants, skin: B.hips },
      { p: [0, 0.99, 0], rx: 0.172 * hw, rz: 0.122 * dp, col: pants, skin: B.hips },
      { p: [0, 1.06, 0], rx: (fem ? 0.135 : 0.152) * bulk, rz: 0.105 * dp, col: torsoCol, skin: [B.hips, B.spine, 0.6] },
      { p: [0, 1.2, 0.005], rx: 0.172 * sw, rz: 0.118 * dp, col: torsoCol, skin: [B.spine, B.chest, 0.5] },
      { p: [0, 1.37, 0.012], rx: 0.205 * sw, rz: 0.132 * dp, col: torsoCol, skin: B.chest },
      { p: [0, 1.485, 0], rx: 0.198 * sw, rz: 0.112 * dp, col: torsoCol, skin: B.chest },
      { p: [0, 1.545, -0.005], rx: 0.07, rz: 0.066, col: torsoCol, skin: [B.chest, B.neck, 0.5] },
    ],
    8,
    true,
    true,
    0.5,
  );
  // belt + buckle
  m.loft(
    [
      { p: [0, 0.975, 0], rx: 0.18 * hw, rz: 0.13 * dp, col: LEATHER, skin: B.hips },
      { p: [0, 1.02, 0], rx: 0.168 * hw, rz: 0.122 * dp, col: LEATHER, skin: B.hips },
    ],
    8,
    false,
    false,
    0.5,
  );
  m.box(0, 0.998, 0.125 * dp, 0.055, 0.045, 0.02, BRASS, 0.8, B.hips);

  // ---------------------------------------------------------------- neck + head
  const helm = tin >= 3;
  m.loft(
    [
      { p: [0, 1.52, -0.005], rx: 0.052, rz: 0.055, col: skin, skin: B.neck },
      { p: [0, 1.64, 0], rx: 0.05, rz: 0.055, col: skin, skin: [B.neck, B.head, 0.6] },
    ],
    6,
    false,
    false,
  );
  if (!helm) {
    // skull
    m.loft(
      [
        { p: [0, 1.6, 0.012], rx: 0.062, rz: 0.07, col: skin, skin: B.head },
        { p: [0, 1.665, 0.01], rx: 0.088, rz: 0.098, col: skin, skin: B.head },
        { p: [0, 1.75, 0.002], rx: 0.097, rz: 0.108, col: skin, skin: B.head },
        { p: [0, 1.815, -0.004], rx: 0.086, rz: 0.098, col: look.hairStyle === 'bald' ? skin : (look.hair ?? 0x3a2a1c), skin: B.head },
        { p: [0, 1.85, -0.006], rx: 0.05, rz: 0.06, col: look.hairStyle === 'bald' ? skin : (look.hair ?? 0x3a2a1c), skin: B.head },
      ],
      8,
      true,
      true,
      0.5,
    );
    m.skin = B.head;
    // nose, brow, eyes
    m.taper(0, 1.705, 0.108, 0.034, 0.055, 0.045, 0.55, 0.5, shade(skin, 0.94), 0);
    wrapBand(m, 1.724, 1.746, 0.0975, 0.108, 0.004, [46, 67.5, 112.5, 134], shade(skin, 0.66), 0);
    // ears
    m.box(0.099, 1.715, 0.0, 0.02, 0.05, 0.03, shade(skin, 0.9), 0);
    m.box(-0.099, 1.715, 0.0, 0.02, 0.05, 0.03, shade(skin, 0.9), 0);
    const hair = look.hair ?? 0x3a2a1c;
    if (look.hairStyle !== 'bald') {
      // hair at the back and sides
      m.loft(
        [
          { p: [0, 1.66, -0.03], rx: 0.094, rz: 0.086, col: hair },
          { p: [0, 1.78, -0.03], rx: 0.103, rz: 0.094, col: hair },
        ],
        6,
        true,
        true,
      );
      if (look.hairStyle === 'long') {
        m.loft(
          [
            { p: [0, 1.5, -0.075], rx: 0.085, rz: 0.04, col: hair, skin: B.chest },
            { p: [0, 1.62, -0.07], rx: 0.1, rz: 0.055, col: hair, skin: [B.chest, B.head, 0.6] },
            { p: [0, 1.74, -0.06], rx: 0.1, rz: 0.06, col: hair },
          ],
          6,
          true,
          false,
        );
      } else if (look.hairStyle === 'bun') {
        m.blob(0, 1.76, -0.115, 0.05, 0.05, 0.05, 6, 3, hair);
      }
    }
    if (look.moustache) m.box(0, 1.672, 0.103, 0.085, 0.022, 0.03, shade(hair, 0.9));
    if (look.beard) {
      m.loft(
        [
          { p: [0, 1.575, 0.035], rx: 0.05, rz: 0.05, col: hair },
          { p: [0, 1.63, 0.03], rx: 0.085, rz: 0.085, col: hair },
          { p: [0, 1.675, 0.03], rx: 0.094, rz: 0.088, col: hair },
        ],
        6,
        true,
        false,
      );
    }
    if (look.mask && look.bandana !== undefined) {
      m.loft(
        [
          { p: [0, 1.585, 0.03], rx: 0.07, rz: 0.075, col: look.bandana },
          { p: [0, 1.65, 0.022], rx: 0.096, rz: 0.104, col: look.bandana },
          { p: [0, 1.712, 0.016], rx: 0.099, rz: 0.108, col: shade(look.bandana, 0.85) },
        ],
        8,
        true,
        false,
        0.5,
      );
    }
    buildHat(m, look);
  } else {
    // The bucket helm: a riveted tin cylinder with one dark slit.
    m.skin = B.head;
    const dent = () => 1 + (rng.next() - 0.5) * 0.05;
    m.loft(
      [
        { p: [0, 1.555, 0], rx: 0.123 * dent(), rz: 0.128 * dent(), col: shade(tinCol, 0.8), gloss: 0.75 },
        { p: [0, 1.66, 0], rx: 0.128 * dent(), rz: 0.134 * dent(), col: tinCol, gloss: 0.85 },
        { p: [0, 1.78, 0], rx: 0.127 * dent(), rz: 0.132 * dent(), col: shade(tinCol, 1.05), gloss: 0.85 },
        { p: [0, 1.87, 0], rx: 0.118 * dent(), rz: 0.123 * dent(), col: shade(tinCol, 0.92), gloss: 0.8 },
        { p: [0, 1.885, 0], rx: 0.07, rz: 0.075, col: shade(tinCol, 0.85), gloss: 0.8 },
      ],
      8,
      true,
      true,
      0.5,
    );
    wrapBand(m, 1.722, 1.752, 0.129, 0.135, 0, [32, 67.5, 112.5, 148], 0x050404, 0.1); // eye slit
    m.box(0, 1.68, 0.13, 0.022, 0.13, 0.016, shade(tinCol, 0.7), 0.7); // nose bar
    for (const sx of [-1, 1]) {
      m.box(sx * 0.1, 1.79, 0.085, 0.016, 0.016, 0.016, shade(tinCol, 1.2), 0.9);
      m.box(sx * 0.1, 1.61, 0.085, 0.016, 0.016, 0.016, shade(tinCol, 1.2), 0.9);
    }
  }

  // neckerchief
  if (look.bandana !== undefined && !helm) {
    m.loft(
      [
        { p: [0, 1.5, 0.01], rx: 0.085, rz: 0.085, col: look.bandana, skin: B.chest },
        { p: [0, 1.565, 0.0], rx: 0.064, rz: 0.068, col: shade(look.bandana, 0.9), skin: [B.chest, B.neck, 0.6] },
      ],
      6,
      false,
      false,
    );
    m.poly(
      [
        [-0.07, 1.52, 0.085],
        [0, 1.4, 0.135],
        [0.07, 1.52, 0.085],
      ],
      look.bandana,
      0,
      B.chest,
      true,
    );
  }

  // ---------------------------------------------------------------- arms
  for (const side of [1, -1]) {
    const arm = side > 0 ? B.armL : B.armR;
    const fore = side > 0 ? B.foreL : B.foreR;
    const hand = side > 0 ? B.handL : B.handR;
    const x = side * HUMAN.shoulderX * sw;
    const f = sleeveFat * bulk;
    m.loft(
      [
        { p: [x - side * 0.01, 1.515, 0], rx: 0.05 * f, rz: 0.055 * f, col: sleeveCol, skin: arm },
        { p: [x, 1.46, 0], rx: 0.07 * f, rz: 0.072 * f, col: sleeveCol, skin: arm },
        { p: [x, 1.32, 0], rx: 0.057 * f, rz: 0.06 * f, col: sleeveCol, skin: arm },
        { p: [x, 1.18, 0], rx: 0.05 * f, rz: 0.052 * f, col: sleeveCol, skin: [arm, fore, 0.5] },
        { p: [x, 1.05, 0], rx: 0.048 * f, rz: 0.05 * f, col: sleeveCol, skin: fore },
        { p: [x, 0.945, 0], rx: 0.04 * f, rz: 0.042 * f, col: sleeveCol, skin: fore },
      ],
      6,
      true,
      true,
    );
    const hc = look.gloves ?? skin;
    m.taper(x, 0.865, 0.008, 0.05, 0.13, 0.085, 0.9, 0.8, hc, 0, hand);
    m.box(x - side * 0.006, 0.89, 0.058, 0.03, 0.06, 0.03, shade(hc, 0.95), 0, hand); // thumb
    if (tin >= 2) {
      m.blob(x + side * 0.015, 1.485, 0, 0.095, 0.07, 0.095, 6, 3, tinCol, 0.85, arm);
      m.loft(
        [
          { p: [x, 1.13, 0], rx: 0.06, rz: 0.062, col: shade(tinCol, 0.9), gloss: 0.8, skin: fore },
          { p: [x, 0.97, 0], rx: 0.052, rz: 0.054, col: tinCol, gloss: 0.8, skin: fore },
        ],
        6,
        false,
        false,
      );
    }
  }

  // ---------------------------------------------------------------- legs
  const skirt = coat === 'dress';
  for (const side of [1, -1]) {
    const thigh = side > 0 ? B.thighL : B.thighR;
    const shin = side > 0 ? B.shinL : B.shinR;
    const foot = side > 0 ? B.footL : B.footR;
    const x = side * HUMAN.hipX * hw;
    m.loft(
      [
        { p: [x, 0.96, 0], rx: 0.088 * hw, rz: 0.094 * dp, col: pants, skin: thigh },
        { p: [x, 0.74, 0], rx: 0.077 * bulk, rz: 0.082 * bulk, col: pants, skin: thigh },
        { p: [x, 0.5, 0.004], rx: 0.064 * bulk, rz: 0.068 * bulk, col: pants, skin: [thigh, shin, 0.5] },
        { p: [x, 0.36, 0], rx: 0.058 * bulk, rz: 0.062 * bulk, col: pants, skin: shin },
      ],
      6,
      true,
      true,
    );
    // boot: shaft, foot, heel
    m.loft(
      [
        { p: [x, 0.4, 0], rx: 0.068 * bulk, rz: 0.072 * bulk, col: shade(boots, 1.1), skin: shin },
        { p: [x, 0.25, 0], rx: 0.062 * bulk, rz: 0.066 * bulk, col: boots, skin: shin },
        { p: [x, 0.09, 0.0], rx: 0.056 * bulk, rz: 0.066 * bulk, col: boots, skin: [shin, foot, 0.6] },
      ],
      6,
      true,
      true,
    );
    m.taper(x, 0.05, 0.055, 0.1 * bulk, 0.1, 0.27, 0.72, 0.62, boots, 0.1, foot, 0, -0.03);
    m.box(x, 0.022, -0.055, 0.085 * bulk, 0.045, 0.07, shade(boots, 0.7), 0, foot);
    if (tin >= 2) {
      m.loft(
        [
          { p: [x, 0.47, 0.012], rx: 0.07, rz: 0.074, col: tinCol, gloss: 0.8, skin: shin },
          { p: [x, 0.2, 0.012], rx: 0.064, rz: 0.068, col: shade(tinCol, 0.85), gloss: 0.8, skin: shin },
        ],
        6,
        false,
        false,
      );
    }
  }

  // ---------------------------------------------------------------- dress
  if (skirt) {
    const col = look.coatCol ?? shirt;
    const trim = look.coatTrim ?? shade(col, 0.75);
    const N = 10;
    const rows: { p: [number, number, number]; col?: Col; skin?: Skin }[][] = [];
    const ys = [1.02, 0.8, 0.5, 0.16];
    const rs = [0.17, 0.25, 0.33, 0.4];
    ys.forEach((y, k) => {
      const row: { p: [number, number, number]; col?: Col; skin?: Skin }[] = [];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const cb = sectorBone(a);
        row.push({
          p: [Math.cos(a) * rs[k]! * hw, y, Math.sin(a) * rs[k]! * 0.9],
          col: k === ys.length - 1 ? trim : col,
          skin: k === 0 ? B.hips : [B.hips, cb, Math.min(1, k * 0.45)],
        });
      }
      rows.push(row);
    });
    m.grid(rows, true, true);
  }

  // ---------------------------------------------------------------- coats
  if (coat === 'duster' || coat === 'cavalry' || coat === 'vest') {
    const col = coatCol;
    const trim = look.coatTrim ?? shade(col, 0.72);
    const long = coat === 'duster';
    const hem = coat === 'vest' ? 1.04 : long ? 0.42 : 0.74;
    const gap = coat === 'vest' ? 0.5 : 0.3; // radians of open front either side of +z
    const N = 11;
    const ys = coat === 'vest' ? [1.505, 1.38, 1.2, hem] : [1.505, 1.38, 1.2, 1.03, (1.03 + hem) / 2, hem];
    const rx = coat === 'vest' ? [0.205, 0.222, 0.19, 0.172] : [0.21, 0.228, 0.196, 0.2, 0.225, 0.26];
    const rz = coat === 'vest' ? [0.122, 0.15, 0.135, 0.125] : [0.125, 0.152, 0.138, 0.15, 0.17, 0.2];
    const rows: { p: [number, number, number]; col?: Col; skin?: Skin }[][] = [];
    ys.forEach((y, k) => {
      const row: { p: [number, number, number]; col?: Col; skin?: Skin }[] = [];
      for (let i = 0; i < N; i++) {
        const a = Math.PI / 2 + gap + (i / (N - 1)) * (Math.PI * 2 - gap * 2);
        let sk: Skin;
        if (y > 1.3) sk = B.chest;
        else if (y > 1.1) sk = [B.spine, B.chest, 0.5];
        else if (y > 1.0) sk = B.hips;
        else sk = [B.hips, sectorBone(a), Math.min(1, (1.03 - y) / (1.03 - hem) + 0.25)];
        const edge = i === 0 || i === N - 1;
        row.push({
          p: [Math.cos(a) * rx[k]! * sw, y, Math.sin(a) * rz[k]! * dp + (y > 1.3 ? 0.008 : 0)],
          col: edge || k === ys.length - 1 ? trim : col,
          skin: sk,
        });
      }
      rows.push(row);
    });
    m.grid(rows, false, true);
    // collar
    m.loft(
      [
        { p: [0, 1.5, -0.01], rx: 0.12, rz: 0.1, col: trim, skin: B.chest },
        { p: [0, 1.57, -0.02], rx: 0.085, rz: 0.08, col: col, skin: B.chest },
      ],
      6,
      false,
      false,
    );
    if (coat === 'cavalry') {
      for (let i = 0; i < 4; i++) m.box(0.06, 1.42 - i * 0.09, 0.145 * dp, 0.022, 0.022, 0.012, BRASS, 0.9, i < 2 ? B.chest : B.spine);
    }
  } else if (coat === 'poncho') {
    const col = coatCol;
    const trim = look.coatTrim ?? 0xd9c9a3;
    const N = 10;
    const rows: { p: [number, number, number]; col?: Col; skin?: Skin }[][] = [];
    const spec: [number, number, number, Col][] = [
      [1.55, 0.08, 0.078, col],
      [1.49, 0.25, 0.15, col],
      [1.36, 0.31, 0.2, trim],
      [1.3, 0.325, 0.21, col],
      [1.16, 0.345, 0.225, shade(col, 0.8)],
      [1.08, 0.35, 0.23, trim],
      [1.0, 0.35, 0.235, col],
    ];
    spec.forEach(([y, rxv, rzv, c], k) => {
      const row: { p: [number, number, number]; col?: Col; skin?: Skin }[] = [];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        // front and back hang to a point
        const point = Math.pow(Math.abs(Math.sin(a)), 3) * (k / (spec.length - 1)) * 0.2;
        const sway = k / (spec.length - 1);
        row.push({
          p: [Math.cos(a) * rxv * sw, y - point, Math.sin(a) * rzv * dp],
          col: c,
          skin: k < 2 ? B.chest : [B.chest, sectorBone(a), sway * 0.55],
        });
      }
      rows.push(row);
    });
    m.grid(rows, true, true);
  } else if (coat === 'apron') {
    const col = coatCol;
    m.grid(
      [
        [
          { p: [-0.11, 1.42, 0.14], col, skin: B.chest },
          { p: [0.11, 1.42, 0.14], col, skin: B.chest },
        ],
        [
          { p: [-0.16, 1.05, 0.135], col, skin: B.hips },
          { p: [0.16, 1.05, 0.135], col, skin: B.hips },
        ],
        [
          { p: [-0.18, 0.62, 0.14], col: shade(col, 0.85), skin: [B.hips, B.coatL, 0.5] },
          { p: [0.18, 0.62, 0.14], col: shade(col, 0.85), skin: [B.hips, B.coatR, 0.5] },
        ],
      ],
      false,
      true,
    );
  }

  // ---------------------------------------------------------------- tin plate
  if (tin >= 1) {
    const dent = () => 1 + (rng.next() - 0.5) * 0.07;
    m.loft(
      [
        { p: [0, 1.085, 0.004], rx: 0.185 * sw * dent(), rz: 0.138 * dp * dent(), col: shade(tinCol, 0.78), gloss: 0.75, skin: [B.spine, B.chest, 0.3] },
        { p: [0, 1.22, 0.008], rx: 0.2 * sw * dent(), rz: 0.152 * dp * dent(), col: tinCol, gloss: 0.85, skin: [B.spine, B.chest, 0.6] },
        { p: [0, 1.38, 0.014], rx: 0.228 * sw * dent(), rz: 0.162 * dp * dent(), col: shade(tinCol, 1.06), gloss: 0.9, skin: B.chest },
        { p: [0, 1.5, 0.004], rx: 0.2 * sw * dent(), rz: 0.134 * dp * dent(), col: shade(tinCol, 0.9), gloss: 0.8, skin: B.chest },
      ],
      8,
      false,
      true,
      0.5,
    );
    // straps and rivets
    for (const sx of [-1, 1]) {
      m.box(sx * 0.12 * sw, 1.512, 0, 0.035, 0.016, 0.25 * dp, shade(LEATHER, 0.6), 0, B.chest);
      m.box(sx * 0.15 * sw, 1.42, 0.14 * dp, 0.02, 0.02, 0.02, shade(tinCol, 1.25), 0.9, B.chest);
      m.box(sx * 0.13 * sw, 1.16, 0.142 * dp, 0.02, 0.02, 0.02, shade(tinCol, 1.25), 0.9, B.spine);
    }
    // the hand: a brand hammered into the plate
    m.box(0, 1.34, 0.168 * dp, 0.07, 0.085, 0.012, shade(tinCol, 0.55), 0.6, B.chest);
  }

  // ---------------------------------------------------------------- kit
  if (look.gunbelt) {
    m.push().translate(0, 0.93, 0).rotate(0, 0, -0.22);
    m.loft(
      [
        { p: [0, -0.02, 0], rx: 0.192 * hw, rz: 0.14 * dp, col: shade(LEATHER, 0.8), skin: B.hips },
        { p: [0, 0.03, 0], rx: 0.185 * hw, rz: 0.134 * dp, col: shade(LEATHER, 0.8), skin: B.hips },
      ],
      8,
      false,
      false,
      0.5,
    );
    m.pop();
    m.taper(-0.2 * hw, 0.8, 0.02, 0.05, 0.2, 0.09, 1.25, 1.2, shade(LEATHER, 0.9), 0.1, B.thighR);
  }
  if (look.bandolier) {
    m.push().translate(0, 1.3, 0).rotate(0, 0, 0.62);
    m.loft(
      [
        { p: [0, -0.03, 0.01], rx: 0.25 * sw, rz: 0.16 * dp, col: LEATHER, skin: B.chest },
        { p: [0, 0.03, 0.01], rx: 0.25 * sw, rz: 0.16 * dp, col: LEATHER, skin: B.chest },
      ],
      8,
      false,
      false,
      0.5,
    );
    m.pop();
    for (let i = 0; i < 5; i++) m.box(-0.11 + i * 0.055, 1.24 + i * 0.045, 0.15 * dp, 0.02, 0.045, 0.02, BRASS, 0.9, B.chest);
  }
  if (look.star) m.box(0.1 * sw, 1.4, 0.14 * dp + (coat !== 'none' ? 0.02 : 0), 0.05, 0.05, 0.012, 0xe8c66a, 1, B.chest);

  // ---------------------------------------------------------------- assemble
  const rig = new Rig(BONES);
  const geo = m.geometry({ skinned: true });
  const material = makeLit({ wrap: 0.22, rim: 0.55 });
  // the evening sun is fierce: keep cloth from burning out to white
  material.uniforms.uTint!.value.setScalar(0.6);
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.frustumCulled = false;
  const root = new THREE.Group();
  root.add(rig.root);
  root.add(mesh);
  mesh.bind(rig.skeleton);
  const h = look.height ?? 1;
  root.scale.setScalar(h);

  const socket = (bone: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    rig.bones[bone]!.add(o);
    return o;
  };
  const sockets = {
    // weapons are modelled pointing +z with the grip at the origin; in the
    // hand they point down the forearm when the wrist is straight
    handR: socket(B.handR, 0, -0.085, 0.03, Math.PI / 2, 0, 0),
    handL: socket(B.handL, 0, -0.085, 0.03, Math.PI / 2, 0, 0),
    hip: socket(B.thighR, -0.11, -0.08, 0.02, Math.PI / 2, 0, 0),
    back: socket(B.chest, 0, 0.08, -0.16, -0.5, 0, 0.6),
    head: socket(B.head, 0, 0.1, 0),
  };
  return { root, mesh, rig, material, sockets, look };
}

/**
 * A strip hugging the front of an 8-sided loft (phase 0.5): `degs` are angles
 * round the ring (90 = straight ahead), following the facets, not the circle.
 */
function wrapBand(m: MeshBuilder, y0: number, y1: number, rx: number, rz: number, zOff: number, degs: number[], col: Col, gloss: number): void {
  const pt = (deg: number): [number, number] => {
    const k = Math.floor((deg - 22.5) / 45);
    const a0 = ((22.5 + k * 45) * Math.PI) / 180;
    const a1 = a0 + Math.PI / 4;
    const f = (deg - 22.5 - k * 45) / 45;
    return [(Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * f) * rx * 1.02, (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * f) * rz * 1.02 + zOff];
  };
  const top = degs.map((d) => ({ p: [pt(d)[0], y1, pt(d)[1]] as [number, number, number], col, gloss }));
  const bot = degs.map((d) => ({ p: [pt(d)[0], y0, pt(d)[1]] as [number, number, number], col, gloss }));
  m.grid([top, bot], false, true);
}

/** Which coat bone owns a point at angle `a` round the waist. */
function sectorBone(a: number): number {
  const s = Math.sin(a);
  const c = Math.cos(a);
  if (s < -0.35) return B.coatB;
  return c > 0 ? B.coatL : B.coatR;
}

function buildHat(m: MeshBuilder, look: HumanLook): void {
  const style = look.hat ?? 'none';
  if (style === 'none') return;
  const col = look.hatCol ?? 0x4a3524;
  const band = look.hatBand ?? shade(col, 0.55);
  m.skin = B.head;
  const brim = (r: number, rz: number, y: number, curl: number, sides = 10) => {
    const rows: { p: [number, number, number]; col?: Col }[][] = [[], [], []];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const side = Math.abs(Math.cos(a));
      rows[0]!.push({ p: [Math.cos(a) * 0.095, y, Math.sin(a) * 0.105 - 0.004], col: shade(col, 0.8) });
      rows[1]!.push({ p: [Math.cos(a) * r * 0.72, y - 0.006, Math.sin(a) * rz * 0.72 - 0.004], col });
      rows[2]!.push({ p: [Math.cos(a) * r, y + curl * side * side - 0.004 * (1 - side), Math.sin(a) * rz - 0.004], col: shade(col, 0.9) });
    }
    m.grid(rows, true, true);
  };
  if (style === 'stetson') {
    brim(0.25, 0.27, 1.812, 0.045);
    m.loft(
      [
        { p: [0, 1.805, -0.004], rx: 0.1, rz: 0.11, col: band },
        { p: [0, 1.835, -0.004], rx: 0.099, rz: 0.109, col: band },
        { p: [0, 1.836, -0.004], rx: 0.098, rz: 0.108, col },
        { p: [0, 1.925, -0.006], rx: 0.09, rz: 0.104, col },
        { p: [0, 1.955, -0.008], rx: 0.05, rz: 0.085, col: shade(col, 0.9) },
      ],
      8,
      false,
      true,
      0.5,
    );
  } else if (style === 'gambler') {
    brim(0.23, 0.24, 1.812, 0.012);
    m.loft(
      [
        { p: [0, 1.805, -0.004], rx: 0.1, rz: 0.108, col: band },
        { p: [0, 1.838, -0.004], rx: 0.1, rz: 0.108, col: band },
        { p: [0, 1.84, -0.004], rx: 0.1, rz: 0.108, col },
        { p: [0, 1.905, -0.004], rx: 0.104, rz: 0.112, col },
      ],
      8,
      false,
      true,
      0.5,
    );
  } else if (style === 'bowler') {
    brim(0.15, 0.16, 1.812, 0.02);
    m.loft(
      [
        { p: [0, 1.805, -0.004], rx: 0.1, rz: 0.108, col: band },
        { p: [0, 1.83, -0.004], rx: 0.1, rz: 0.108, col },
        { p: [0, 1.9, -0.004], rx: 0.09, rz: 0.098, col },
        { p: [0, 1.935, -0.004], rx: 0.05, rz: 0.056, col: shade(col, 1.1) },
      ],
      8,
      false,
      true,
      0.5,
    );
  } else if (style === 'cavalry') {
    m.loft(
      [
        { p: [0, 1.8, -0.004], rx: 0.102, rz: 0.11, col: band },
        { p: [0, 1.83, 0.0], rx: 0.1, rz: 0.108, col },
        { p: [0, 1.9, 0.02], rx: 0.085, rz: 0.09, col },
      ],
      8,
      false,
      true,
      0.5,
    );
    m.taper(0, 1.805, 0.14, 0.17, 0.012, 0.09, 0.7, 1, shade(col, 0.5), 0.5);
    m.box(0, 1.84, 0.108, 0.04, 0.03, 0.012, BRASS, 0.9);
  } else if (style === 'sombrero') {
    brim(0.37, 0.37, 1.8, 0.07, 12);
    m.loft(
      [
        { p: [0, 1.8, -0.004], rx: 0.1, rz: 0.108, col: band },
        { p: [0, 1.835, -0.004], rx: 0.098, rz: 0.106, col },
        { p: [0, 1.96, -0.004], rx: 0.062, rz: 0.066, col },
        { p: [0, 2.0, -0.004], rx: 0.03, rz: 0.032, col: shade(col, 0.85) },
      ],
      8,
      false,
      true,
      0.5,
    );
  } else if (style === 'miner') {
    m.loft(
      [
        { p: [0, 1.795, -0.004], rx: 0.104, rz: 0.114, col: shade(col, 0.7) },
        { p: [0, 1.84, -0.004], rx: 0.102, rz: 0.11, col },
        { p: [0, 1.895, -0.008], rx: 0.07, rz: 0.08, col },
      ],
      8,
      false,
      true,
      0.5,
    );
    m.taper(0, 1.8, 0.13, 0.15, 0.012, 0.07, 0.75, 1, shade(col, 0.6), 0);
    // carbide lamp: glows (colour > 1 is emissive)
    m.box(0, 1.855, 0.112, 0.04, 0.045, 0.03, BRASS, 0.9);
    m.box(0, 1.855, 0.132, 0.026, 0.026, 0.012, [3.2, 2.2, 0.9], 0);
  }
}

export { mixCol };
