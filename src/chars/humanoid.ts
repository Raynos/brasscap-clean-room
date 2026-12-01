// People of the mesa: one skeleton, built in code into drifters, townsfolk,
// miners and the Tin Hand in their hammered plate.
import * as THREE from 'three';
import { Rng } from '../core/noise';
import { makeLit } from '../render/lit';
import { MeshBuilder, mixCol, shade, type Col, type Skin } from './build';
import { Rig, type BoneDef } from './rig';
import type { WeaponModel } from './weapons';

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
  // the split tail of a duster: two panels, two joints each
  tailL: 20,
  tailL2: 21,
  tailR: 22,
  tailR2: 23,
  // the revolvers riding in the holsters (scaled away when they are in the hand)
  gunL: 24,
  gunR: 25,
  // loose ends of a neckerchief
  scarf: 26,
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
  { name: 'tailL', parent: 0, pos: [0.1, -0.02, -0.08] },
  { name: 'tailL2', parent: 20, pos: [0, -0.3, -0.03] },
  { name: 'tailR', parent: 0, pos: [-0.1, -0.02, -0.08] },
  { name: 'tailR2', parent: 22, pos: [0, -0.3, -0.03] },
  { name: 'gunL', parent: 11, pos: [0.15, -0.1, 0] },
  { name: 'gunR', parent: 14, pos: [-0.15, -0.1, 0] },
  { name: 'scarf', parent: 2, pos: [-0.035, 0.32, -0.12] },
];

export type HatStyle = 'none' | 'stetson' | 'gambler' | 'bowler' | 'cavalry' | 'sombrero' | 'miner' | 'top' | 'parson' | 'hood' | 'engineer';
export type CoatStyle = 'none' | 'duster' | 'poncho' | 'vest' | 'cavalry' | 'apron' | 'dress';
/**
 * Tin helms (worn with tin 3). 'bucket' is the rank and file's; 'kelly' a tall
 * flat-topped pot with a browband; 'visor' has a peak like a railroad cap;
 * 'crest' a horsehair comb; 'crown' a ring of points; 'beak' a crow's bill.
 */
export type HelmStyle = 'bucket' | 'kelly' | 'visor' | 'crest' | 'crown' | 'beak';
export type PackStyle = 'keg' | 'frame' | 'boiler';

export interface HumanLook {
  skin: number;
  hair?: number;
  hairStyle?: 'short' | 'long' | 'bun' | 'bald';
  beard?: boolean;
  moustache?: boolean;
  /** A day's growth: the jaw takes some of the hair colour. */
  stubble?: boolean;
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
  /** A duster's shoulder cape. */
  yoke?: boolean;
  /** Neckerchief colour. */
  bandana?: number;
  /** Neckerchief pulled up over the nose. */
  mask?: boolean;
  /** The knot's loose ends hang down the back and fly at a run. */
  scarfTails?: boolean;
  /** 0 none, 1 breastplate, 2 + pauldrons and bracers, 3 + bucket helm. */
  tin?: 0 | 1 | 2 | 3;
  tinCol?: number;
  helm?: HelmStyle;
  /** Shoulder plates: a size (1 = the usual pair), and optionally only one. */
  pauldrons?: number;
  pauldronSide?: 'L' | 'R';
  /** Plates hung from the belt over the thighs. */
  tassets?: boolean;
  /** One whole arm in plate (worn without the rest). */
  tinArm?: 'L' | 'R';
  /** A feather in the hat band, or the comb of a crested helm. */
  plume?: number;
  /** A cloth sash at the waist with a hanging end. */
  sash?: number;
  /** A short cape off the shoulders. */
  mantle?: number;
  /** Carried on the back. */
  pack?: PackStyle;
  /** A coil of rope across the body. */
  rope?: boolean;
  /** A preacher's stole: two long bands down the front. */
  stole?: number;
  /** A hangman's noose still about the neck. */
  noose?: boolean;
  /** A patch over the left eye. */
  patch?: boolean;
  /** Round spectacles. */
  specs?: boolean;
  /** Sticks of dynamite thrust through the belt. */
  sticks?: boolean;
  /** Shine on a coat (an apron of boiler plate). */
  coatGloss?: number;
  /** A lit cheroot. */
  smoke?: boolean;
  gunbelt?: boolean;
  /** Revolvers on the gun belt: 1 = right hip (the default with a gun belt), 2 = both. */
  holsters?: 1 | 2;
  bandolier?: boolean;
  /** A blanket roll strapped across the small of the back; the colour of its stripe. */
  bedroll?: number;
  spurs?: boolean;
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
  /** What this body has that the animation needs to drive. */
  parts: { tails: boolean; skirt: boolean; scarf: boolean; cape: boolean; guns: 0 | 1 | 2 };
  /** A long gun slung across the back (see stowOnBack). */
  stowed?: WeaponModel;
}

const TIN = 0x6c747c;
const BRASS = 0xc9973a;
const LEATHER = 0x5a3a24;
const BLUED = 0x23262c;
const GRIP = 0x6a3d22;
const TAU = Math.PI * 2;

type CV = { p: [number, number, number]; col?: Col; gloss?: number; skin?: Skin };

/**
 * A sheet of cloth. Rows run top to bottom (or, lying flat, from the middle
 * outward) and columns anticlockwise seen from above, which puts the face on
 * the outside (or on top). `lining` adds the other side in its own colour.
 */
function cloth(m: MeshBuilder, rows: CV[][], lining?: Col, closed = false): void {
  const n = rows[0]!.length;
  const cols = closed ? n : n - 1;
  for (const inner of lining === undefined ? [false] : [false, true]) {
    const start = m.count;
    for (const row of rows) for (const v of row) m.vert(v.p[0], v.p[1], v.p[2], inner ? lining! : (v.col ?? m.color), inner ? 0 : (v.gloss ?? m.gloss), v.skin ?? m.skin);
    for (let k = 0; k < rows.length - 1; k++) {
      for (let i = 0; i < cols; i++) {
        const a = start + k * n + i;
        const b = start + k * n + ((i + 1) % n);
        const c = a + n;
        const d = b + n;
        if (inner) m.idx.push(a, c, b, b, c, d);
        else m.idx.push(a, b, c, b, d, c);
      }
    }
  }
}

/** A closed shell through rings of points climbing in y (each ring anticlockwise seen from above), capped on top. */
function shell(m: MeshBuilder, rings: CV[][], cap?: CV): void {
  const n = rings[0]!.length;
  const start = m.count;
  m.grid(rings, true, false);
  if (cap) {
    const c = m.vert(cap.p[0], cap.p[1], cap.p[2], cap.col ?? m.color, cap.gloss ?? m.gloss, cap.skin ?? m.skin);
    const last = start + (rings.length - 1) * n;
    for (let i = 0; i < n; i++) m.idx.push(c, last + ((i + 1) % n), last + i);
  }
}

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
  const duster = coat === 'duster';
  const sleeved = duster || coat === 'cavalry';
  const sleeveCol: Col = sleeved ? coatCol : shirt;
  const sleeveFat = sleeved ? 1.16 : 1;
  const guns: 0 | 1 | 2 = look.gunbelt ? (look.holsters ?? 1) : 0;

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
  // belt + buckle (a gun belt worn over a duster stands in for it)
  if (!(duster && guns)) {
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
  }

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
  if (helm) buildHelm(m, look, rng, tinCol);
  else if (look.hat === 'hood') buildHood(m, look);
  else {
    buildHead(m, look);
    buildHat(m, look);
  }

  // neckerchief
  const scarf = look.bandana !== undefined && !helm && !!look.scarfTails;
  if (look.bandana !== undefined && !helm) {
    const kc = look.bandana;
    m.loft(
      [
        { p: [0, 1.5, 0.01], rx: 0.085, rz: 0.085, col: kc, skin: B.chest },
        { p: [0, 1.575, 0.0], rx: 0.064, rz: 0.068, col: shade(kc, 0.9), skin: [B.chest, B.neck, 0.6] },
      ],
      6,
      false,
      false,
    );
    m.poly(
      [
        [-0.075, 1.525, 0.085],
        [0, 1.385, 0.14],
        [0.075, 1.525, 0.085],
      ],
      kc,
      0,
      B.chest,
      true,
    );
    if (scarf) {
      // the knot rides behind the right ear, over the collar; its two ends hang down the back
      m.box(-0.035, 1.6, -0.115, 0.045, 0.04, 0.035, shade(kc, 0.8), 0, B.chest);
      const tail = (x1: number, x2: number, y2: number, w: number) => {
        const rows: CV[][] = [];
        const pts: [number, number, number][] = [
          [-0.035, 1.6, -0.128],
          [(x1 - 0.035) / 2, (1.6 + y2) / 2 + 0.01, -0.176],
          [x2, y2, -0.196],
        ];
        pts.forEach((p, k) => {
          const hw2 = (k === 0 ? 0.014 : k === 1 ? w * 0.9 : w) / 2;
          rows.push([
            { p: [p[0] - hw2, p[1], p[2]], col: k === 2 ? shade(kc, 0.85) : kc, skin: B.scarf },
            { p: [p[0] + hw2, p[1], p[2]], col: k === 2 ? shade(kc, 0.85) : kc, skin: B.scarf },
          ]);
        });
        cloth(m, rows, shade(kc, 0.62));
      };
      tail(-0.09, -0.1, 1.41, 0.06);
      tail(0.0, -0.005, 1.37, 0.05);
    }
  }

  // ---------------------------------------------------------------- arms
  for (const side of [1, -1]) {
    const arm = side > 0 ? B.armL : B.armR;
    const fore = side > 0 ? B.foreL : B.foreR;
    const hand = side > 0 ? B.handL : B.handR;
    const x = side * HUMAN.shoulderX * sw;
    const f = sleeveFat * bulk;
    // one arm all in plate: the Tin Hand's own mark
    const plated = look.tinArm === (side > 0 ? 'L' : 'R');
    const sc: Col = plated ? tinCol : sleeveCol;
    const sg = plated ? 0.85 : 0;
    m.loft(
      [
        { p: [x - side * 0.01, 1.515, 0], rx: 0.05 * f, rz: 0.055 * f, col: sc, gloss: sg, skin: arm },
        { p: [x, 1.46, 0], rx: 0.07 * f, rz: 0.072 * f, col: sc, gloss: sg, skin: arm },
        { p: [x, 1.32, 0], rx: 0.057 * f, rz: 0.06 * f, col: plated ? shade(tinCol, 0.8) : sc, gloss: sg, skin: arm },
        { p: [x, 1.18, 0], rx: 0.05 * f, rz: 0.052 * f, col: sc, gloss: sg, skin: [arm, fore, 0.5] },
        { p: [x, 1.05, 0], rx: 0.048 * f, rz: 0.05 * f, col: plated ? shade(tinCol, 0.8) : sc, gloss: sg, skin: fore },
        { p: [x, 0.945, 0], rx: 0.04 * f, rz: 0.042 * f, col: sc, gloss: sg, skin: fore },
      ],
      6,
      true,
      true,
    );
    const hc: Col = plated ? shade(tinCol, 1.1) : (look.gloves ?? skin);
    if (plated) {
      m.blob(x + side * 0.012, 1.49, 0, 0.09, 0.062, 0.09, 6, 2, shade(tinCol, 1.08), 0.9, arm);
    } else if (sleeved) {
      // a turned-back cuff
      const trim = look.coatTrim ?? shade(coatCol, 0.72);
      m.loft(
        [
          { p: [x, 0.935, 0], rx: 0.05 * f, rz: 0.052 * f, col: shade(trim, 0.9), skin: fore },
          { p: [x, 1.0, 0], rx: 0.057 * f, rz: 0.06 * f, col: trim, skin: fore },
        ],
        6,
        false,
        false,
      );
    } else if (look.gloves !== undefined) {
      // a gauntlet's flared cuff
      m.loft(
        [
          { p: [x, 0.93, 0], rx: 0.043 * f, rz: 0.045 * f, col: hc, skin: fore },
          { p: [x, 0.995, 0], rx: 0.056 * f, rz: 0.058 * f, col: shade(hc, 1.15), skin: fore },
        ],
        6,
        false,
        false,
      );
    }
    m.taper(x, 0.865, 0.008, 0.05, 0.13, 0.085, 0.9, 0.8, hc, plated ? 0.85 : 0, hand);
    m.box(x - side * 0.006, 0.89, 0.058, 0.03, 0.06, 0.03, shade(hc, 0.95), plated ? 0.85 : 0, hand); // thumb
    if (tin >= 2) {
      const ps = look.pauldrons ?? 1;
      if (!look.pauldronSide || look.pauldronSide === (side > 0 ? 'L' : 'R')) {
        // a hammered dome with a rolled lip
        m.blob(x + side * 0.015 * ps, 1.485 + 0.012 * (ps - 1), 0, 0.095 * ps, 0.07 * ps, 0.1 * ps, 6, 2, tinCol, 0.85, arm);
        m.taper(x + side * 0.055 * ps, 1.43, 0, 0.05 * ps, 0.045, 0.19 * ps, 1, 0.82, shade(tinCol, 0.7), 0.8, arm, -side * 0.03 * ps);
      }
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
    // boot: a shaft with a pale pull at the top, a pointed foot, a stacked heel
    m.loft(
      [
        { p: [x, 0.42, 0], rx: 0.07 * bulk, rz: 0.074 * bulk, col: shade(boots, 1.35), skin: shin },
        { p: [x, 0.25, 0], rx: 0.062 * bulk, rz: 0.066 * bulk, col: boots, skin: shin },
        { p: [x, 0.085, 0.0], rx: 0.055 * bulk, rz: 0.064 * bulk, col: boots, skin: [shin, foot, 0.6] },
      ],
      6,
      true,
      true,
    );
    m.skin = foot;
    m.push().rotate(Math.PI / 2, 0, 0);
    const fw = 1.414 * bulk;
    m.loft(
      [
        { p: [x, -0.078, -0.062], rx: 0.04 * fw, rz: 0.055, col: shade(boots, 0.9), gloss: 0.1 },
        { p: [x, 0.0, -0.068], rx: 0.048 * fw, rz: 0.07, col: boots, gloss: 0.1 },
        { p: [x, 0.115, -0.04], rx: 0.05 * fw, rz: 0.05, col: boots, gloss: 0.15 },
        { p: [x, 0.205, -0.028], rx: 0.02 * fw, rz: 0.026, col: shade(boots, 1.2), gloss: 0.2 },
      ],
      4,
      true,
      true,
      0.5,
    );
    m.pop();
    m.taper(x, 0.02, -0.048, 0.07 * bulk, 0.045, 0.062, 1.12, 1.1, shade(boots, 0.65), 0, foot);
    if (look.spurs) {
      // a brass shank off the heel and a rowel that catches the sun
      m.poly(
        [
          [x - 0.014, 0.078, -0.07],
          [x + 0.014, 0.078, -0.07],
          [x + 0.005, 0.07, -0.128],
          [x - 0.005, 0.07, -0.128],
        ],
        BRASS,
        0.9,
        foot,
        true,
      );
      m.poly(
        [
          [x, 0.1, -0.142],
          [x, 0.07, -0.112],
          [x, 0.04, -0.142],
          [x, 0.07, -0.172],
        ],
        shade(BRASS, 1.25),
        1,
        foot,
        true,
      );
    }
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
  if (duster) {
    buildDuster(m, look, sw, hw, dp, coatCol, look.coatTrim ?? shade(coatCol, 0.72));
  } else if (coat === 'cavalry' || coat === 'vest') {
    const col = coatCol;
    const trim = look.coatTrim ?? shade(col, 0.72);
    const hem = coat === 'vest' ? 1.04 : 0.74;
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
    const gl = look.coatGloss ?? 0;
    const az = (tin >= 1 ? 0.172 : 0.14) * dp;
    m.grid(
      [
        [
          { p: [-0.11 * sw, 1.42, az], col, gloss: gl, skin: B.chest },
          { p: [0.11 * sw, 1.42, az], col, gloss: gl, skin: B.chest },
        ],
        [
          { p: [-0.16 * hw, 1.05, az - 0.005], col, gloss: gl, skin: B.hips },
          { p: [0.16 * hw, 1.05, az - 0.005], col, gloss: gl, skin: B.hips },
        ],
        [
          { p: [-0.18 * hw, 0.62, az], col: shade(col, 0.85), gloss: gl, skin: [B.hips, B.coatR, 0.5] },
          { p: [0.18 * hw, 0.62, az], col: shade(col, 0.85), gloss: gl, skin: [B.hips, B.coatL, 0.5] },
        ],
      ],
      false,
      true,
    );
    if (gl > 0.5) {
      // boiler plate: a riveted seam across the belly and a row of rivets under the collar
      m.box(0, 1.05, az + 0.004, 0.335 * hw, 0.04, 0.012, shade(col, 0.62), gl, B.hips);
      for (let i = 0; i < 5; i++) m.box((i - 2) * 0.068 * hw, 1.05, az + 0.012, 0.02, 0.02, 0.012, shade(col, 1.35), 0.95, B.hips);
      for (let i = 0; i < 3; i++) m.box((i - 1) * 0.075 * sw, 1.37, az + 0.006, 0.02, 0.02, 0.012, shade(col, 1.35), 0.95, B.chest);
      for (const sx of [-1, 1]) m.box(sx * 0.092 * hw, 0.66, az + 0.004, 0.185 * hw, 0.05, 0.012, shade(col, 0.62), gl, [B.hips, sx > 0 ? B.coatL : B.coatR, 0.5]);
    }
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
  if (guns) {
    // worn over a duster, low on the hips; two guns hang from two crossed belts
    const brx = (duster ? 0.214 : 0.192) * hw;
    const brz = (duster ? 0.166 : 0.14) * dp;
    const belt = shade(LEATHER, 0.72);
    const ring = (tilt: number, y: number) => {
      m.push().translate(0, y, 0).rotate(0, 0, tilt);
      m.loft(
        [
          { p: [0, -0.026, 0], rx: brx, rz: brz, col: belt, skin: B.hips },
          { p: [0, 0.026, 0], rx: brx * 0.975, rz: brz * 0.975, col: shade(belt, 1.25), skin: B.hips },
        ],
        8,
        false,
        false,
        0.5,
      );
      // cartridges in their loops across the small of the back
      const z = -brz * 0.924 - 0.007;
      for (let i = 0; i < 5; i++) {
        const cx = (i - 2) * 0.03;
        m.poly(
          [
            [cx - 0.009, -0.021, z],
            [cx - 0.009, 0.021, z],
            [cx + 0.009, 0.021, z],
            [cx + 0.009, -0.021, z],
          ],
          BRASS,
          0.9,
          B.hips,
        );
      }
      m.pop();
    };
    if (guns === 2) {
      ring(0.17, 0.955);
      ring(-0.17, 0.955);
    } else ring(0.2, 0.95);
    m.box(0, 0.955, brz + 0.004, 0.06, 0.06, 0.018, BRASS, 0.85, B.hips);
    for (const s of guns === 2 ? [-1, 1] : [-1]) {
      const thigh = s > 0 ? B.thighL : B.thighR;
      const gun = s > 0 ? B.gunL : B.gunR;
      const x = s * (HUMAN.hipX * hw + (duster ? 0.158 : 0.115));
      // the pouch, its dark mouth, and the iron in it
      m.taper(x, 0.8, 0.012, 0.048, 0.22, 0.082, 1.22, 1.25, shade(LEATHER, 0.9), 0.1, thigh);
      m.poly(
        [
          [x - 0.024, 0.9115, -0.034],
          [x - 0.024, 0.9115, 0.058],
          [x + 0.024, 0.9115, 0.058],
          [x + 0.024, 0.9115, -0.034],
        ],
        0x0e0907,
        0,
        thigh,
      );
      m.box(x, 0.925, 0.016, 0.036, 0.045, 0.08, BLUED, 0.8, gun);
      m.push().translate(x, 0.938, -0.022).rotate(-0.55, 0, 0);
      m.taper(0, 0.042, 0, 0.032, 0.09, 0.046, 0.95, 1.2, GRIP, 0.3, gun);
      m.pop();
    }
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
  if (look.bedroll !== undefined) {
    // a blanket roll across the small of the back, hung from a strap over the right shoulder
    const stripe = look.bedroll;
    const wool = 0x5d6450;
    m.push().translate(0.05, 1.29, 0.004).rotate(0, 0, -0.98);
    m.loft(
      [
        { p: [0, -0.024, 0], rx: 0.285 * sw, rz: 0.172 * dp, col: shade(LEATHER, 0.8), skin: B.chest },
        { p: [0, 0.024, 0], rx: 0.285 * sw, rz: 0.172 * dp, col: LEATHER, skin: B.chest },
      ],
      8,
      false,
      false,
      0.5,
    );
    m.pop();
    m.push().translate(0.01, 1.105, -0.178 * dp).rotate(0, 0, Math.PI / 2 - 0.14);
    const seg = (y0: number, y1: number, r0: number, r1: number, c: Col, cap0: boolean, cap1: boolean) =>
      m.loft(
        [
          { p: [0, y0, 0], rx: r0, rz: r0, col: c, skin: [B.spine, B.chest, 0.3] },
          { p: [0, y1, 0], rx: r1, rz: r1, col: c, skin: [B.spine, B.chest, 0.3] },
        ],
        6,
        cap0,
        cap1,
      );
    seg(-0.16, -0.085, 0.05, 0.058, wool, true, false);
    seg(-0.085, -0.03, 0.06, 0.06, stripe, false, false);
    seg(-0.03, 0.03, 0.059, 0.059, shade(wool, 0.9), false, false);
    seg(0.03, 0.085, 0.06, 0.06, stripe, false, false);
    seg(0.085, 0.16, 0.058, 0.05, wool, false, true);
    m.pop();
  }
  if (look.star) m.box(0.1 * sw, 1.4, 0.14 * dp + (coat !== 'none' ? 0.02 : 0), 0.05, 0.05, 0.012, 0xe8c66a, 1, B.chest);
  if (look.tassets) {
    // plates hung from the belt: one over each thigh, one on each hip
    for (const s of [1, -1]) {
      const thigh = s > 0 ? B.thighL : B.thighR;
      m.taper(s * 0.1 * hw, 0.86, 0.105 * dp, 0.15 * hw, 0.24, 0.022, 1.1, 1, tinCol, 0.85, [B.hips, thigh, 0.75]);
      m.taper(s * 0.2 * hw, 0.88, 0, 0.022, 0.2, 0.17 * dp, 1, 1.1, shade(tinCol, 0.82), 0.8, [B.hips, thigh, 0.6]);
    }
  }
  if (look.sash !== undefined) {
    const sc = look.sash;
    m.loft(
      [
        { p: [0, 0.985, 0], rx: 0.192 * hw, rz: 0.142 * dp, col: shade(sc, 0.85), skin: B.hips },
        { p: [0, 1.075, 0], rx: 0.176 * hw, rz: 0.134 * dp, col: sc, skin: [B.hips, B.spine, 0.5] },
      ],
      8,
      false,
      false,
      0.5,
    );
    // the knot's long end down the left thigh
    const zx = 0.125 * dp;
    cloth(
      m,
      [
        [
          { p: [0.155 * hw, 1.0, zx - 0.02], col: sc, skin: B.hips },
          { p: [0.085 * hw, 1.0, zx + 0.012], col: sc, skin: B.hips },
        ],
        [
          { p: [0.17 * hw, 0.84, zx - 0.03], col: sc, skin: [B.hips, B.thighL, 0.6] },
          { p: [0.08 * hw, 0.84, zx + 0.01], col: sc, skin: [B.hips, B.thighL, 0.6] },
        ],
        [
          { p: [0.185 * hw, 0.7, zx - 0.04], col: shade(sc, 0.8), skin: B.thighL },
          { p: [0.09 * hw, 0.67, zx + 0.005], col: shade(sc, 0.8), skin: B.thighL },
        ],
      ],
      shade(sc, 0.6),
    );
  }
  if (look.mantle !== undefined) {
    // a cape to the back of the knee: gathered at the nape, hangs flat, swings from the scarf bone
    const mc = look.mantle;
    const MN = 5;
    const rows: CV[][] = [];
    const spec: [number, number, number, Skin][] = [
      [1.51, 0.2, 0.13, B.chest],
      [1.33, 0.25, 0.185, [B.chest, B.scarf, 0.35]],
      [1.04, 0.25, 0.18, [B.chest, B.scarf, 0.8]],
      [0.72, 0.29, 0.2, B.scarf],
    ];
    spec.forEach(([y, w, z, sk], k) => {
      const row: CV[] = [];
      for (let i = 0; i < MN; i++) {
        const t = (i / (MN - 1)) * 2 - 1;
        row.push({ p: [t * w * sw, y + (k === 3 ? 0.07 * t * t : 0), -z * dp * (1 - 0.45 * t * t)], col: k === 3 ? shade(mc, 0.7) : k === 1 ? shade(mc, 1.12) : mc, skin: sk });
      }
      rows.push(row);
    });
    cloth(m, rows, shade(mc, 0.5));
    m.box(0, 1.5, -0.125 * dp, 0.3 * sw, 0.035, 0.03, shade(mc, 0.7), 0, B.chest);
  }
  if (look.pack === 'keg') {
    // a powder keg on a carrying frame, a fuse already in it
    const kz = -0.255 * dp;
    const oak = 0x6f4a2a;
    m.loft(
      [
        { p: [0, 1.08, kz], rx: 0.085, rz: 0.085, col: 0x2a2420, gloss: 0.4, skin: [B.spine, B.chest, 0.5] },
        { p: [0, 1.16, kz], rx: 0.112, rz: 0.112, col: oak, skin: [B.spine, B.chest, 0.6] },
        { p: [0, 1.38, kz], rx: 0.112, rz: 0.112, col: shade(oak, 1.15), skin: B.chest },
        { p: [0, 1.46, kz], rx: 0.085, rz: 0.085, col: 0x2a2420, gloss: 0.4, skin: B.chest },
      ],
      6,
      true,
      true,
    );
    m.box(0.03, 1.49, kz, 0.02, 0.06, 0.02, [4.5, 2.2, 0.5], 0, B.chest);
  } else if (look.pack === 'frame') {
    // a prospector's outfit: canvas pack, blanket on top, the pan hung behind
    const kz = -0.235 * dp;
    m.taper(0, 1.27, kz, 0.3 * sw, 0.34, 0.15, 0.9, 0.85, 0x7a6a4c, 0, [B.spine, B.chest, 0.7]);
    m.taper(0, 1.485, kz - 0.005, 0.38 * sw, 0.1, 0.12, 0.92, 0.8, 0x9a8a68, 0, B.chest);
    const pan: [number, number, number][] = [];
    for (let i = 0; i < 6; i++) pan.push([0.02 + Math.cos((i / 6) * TAU) * 0.105, 1.24 + Math.sin((i / 6) * TAU) * 0.105, kz - 0.085]);
    m.poly(pan.reverse(), 0x4a4a50, 0.8, [B.spine, B.chest, 0.7], true);
  } else if (look.pack === 'boiler') {
    // a riveted boiler on the back, its stack smoking over the shoulder
    const kz = -0.3 * dp;
    const iron = 0x2e2c30;
    m.loft(
      [
        { p: [0, 1.0, kz], rx: 0.12, rz: 0.11, col: shade(iron, 0.8), gloss: 0.5, skin: [B.spine, B.chest, 0.4] },
        { p: [0, 1.08, kz], rx: 0.175, rz: 0.15, col: iron, gloss: 0.6, skin: [B.spine, B.chest, 0.5] },
        { p: [0, 1.3, kz], rx: 0.18, rz: 0.155, col: BRASS, gloss: 0.8, skin: B.chest },
        { p: [0, 1.5, kz], rx: 0.175, rz: 0.15, col: iron, gloss: 0.6, skin: B.chest },
        { p: [0, 1.57, kz], rx: 0.11, rz: 0.1, col: shade(iron, 1.2), gloss: 0.6, skin: B.chest },
      ],
      8,
      true,
      true,
      0.5,
    );
    m.rod([-0.11, 1.5, kz - 0.02], [-0.13, 1.98, kz - 0.05], 0.045, 0.05, 6, iron, 0.6, B.chest);
    m.rod([-0.13, 1.98, kz - 0.05], [-0.132, 2.04, kz - 0.053], 0.066, 0.06, 6, shade(iron, 1.3), 0.6, B.chest);
    m.blob(-0.132, 2.05, kz - 0.053, 0.04, 0.02, 0.04, 5, 2, [5, 2, 0.4], 0, B.chest);
    // the firebox door glows
    m.box(0, 1.15, kz - 0.152, 0.11, 0.08, 0.012, [3.6, 1.3, 0.3], 0, [B.spine, B.chest, 0.5]);
  }
  if (look.rope) {
    // a lariat coil over the left shoulder
    const HEMP = 0xb89b68;
    for (let i = 0; i < 2; i++) {
      m.push().translate(-0.02, 1.3 + i * 0.012, 0).rotate(0, 0, 0.72 + i * 0.07);
      m.loft(
        [
          { p: [0, -0.028, 0.008], rx: (0.262 + i * 0.012) * sw, rz: (0.172 + i * 0.01) * dp, col: i ? shade(HEMP, 0.82) : HEMP, skin: B.chest },
          { p: [0, 0.028, 0.008], rx: (0.262 + i * 0.012) * sw, rz: (0.172 + i * 0.01) * dp, col: i ? HEMP : shade(HEMP, 0.82), skin: B.chest },
        ],
        8,
        false,
        false,
        0.5,
      );
      m.pop();
    }
  }
  if (look.stole !== undefined) {
    // two long bands from the neck to the knees, gold at the ends
    const sc = look.stole;
    for (const s of [1, -1]) {
      const cb = s > 0 ? B.coatL : B.coatR;
      const xs = [0.045, 0.115];
      const spec: [number, number, Col, Skin][] = [
        [1.52, 0.115, sc, B.chest],
        [1.36, 0.176, sc, B.chest],
        [1.05, 0.172, sc, [B.hips, B.spine, 0.4]],
        [0.68, 0.17, shade(sc, 0.9), [B.hips, cb, 0.7]],
        [0.6, 0.17, 0xd8b45a, [B.hips, cb, 0.8]],
      ];
      const rows: CV[][] = spec.map(([y, z, c, sk]) => {
        const a: CV = { p: [s * xs[0]!, y, z * dp], col: c, skin: sk };
        const b: CV = { p: [s * xs[1]!, y, z * dp - 0.012], col: c, skin: sk };
        // columns anticlockwise seen from above: across the front that is +x to -x
        return s > 0 ? [b, a] : [a, b];
      });
      cloth(m, rows, shade(sc, 0.6));
    }
  }
  if (look.noose) {
    // the rope they hanged him with: the loop, the knot under the ear, the cut end
    const HEMP = 0xa08a5c;
    m.loft(
      [
        { p: [0, 1.515, 0.004], rx: 0.098, rz: 0.1, col: shade(HEMP, 0.75), skin: [B.chest, B.neck, 0.6] },
        { p: [0, 1.548, 0.004], rx: 0.104, rz: 0.106, col: HEMP, skin: [B.chest, B.neck, 0.7] },
        { p: [0, 1.582, 0.002], rx: 0.09, rz: 0.094, col: shade(HEMP, 1.1), skin: [B.chest, B.neck, 0.8] },
      ],
      6,
      false,
      false,
    );
    // the hangman's knot, thirteen turns of it, standing up under the left ear
    m.push().translate(0.095, 1.6, 0.03).rotate(0, 0, -0.3);
    m.box(0, 0, 0, 0.06, 0.15, 0.06, HEMP, 0, [B.chest, B.neck, 0.7]);
    for (let i = 0; i < 3; i++) m.box(0, -0.05 + i * 0.05, 0, 0.068, 0.012, 0.068, shade(HEMP, 0.65), 0, [B.chest, B.neck, 0.7]);
    m.pop();
    m.rod([0.09, 1.53, 0.07], [0.12, 1.08, 0.175 * dp], 0.026, 0.022, 4, shade(HEMP, 0.9), 0, B.chest);
    m.rod([0.12, 1.08, 0.175 * dp], [0.105, 0.9, 0.17 * dp], 0.022, 0.034, 4, shade(HEMP, 1.15), 0, [B.spine, B.chest, 0.5]);
  }
  if (look.sticks) {
    // sticks of dynamite thrust through the belt
    for (let i = 0; i < 3; i++) {
      m.push().translate((0.07 + i * 0.042) * hw, 1.03, 0.128 * dp + 0.012).rotate(0.1, 0, -0.25 + i * 0.12);
      m.box(0, 0, 0, 0.032, 0.17, 0.032, 0xa3271d, 0.2, B.hips);
      m.box(0, 0.095, 0, 0.012, 0.03, 0.012, 0xd8c9a0, 0, B.hips);
      m.pop();
    }
  }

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
    // where a slung long gun hangs by its middle (see stowOnBack)
    back: socket(B.chest, 0.01, -0.13, -0.245),
    head: socket(B.head, 0, 0.1, 0),
  };
  const parts = {
    tails: duster,
    skirt: coat === 'dress' || coat === 'poncho' || coat === 'apron' || coat === 'cavalry' || look.stole !== undefined,
    scarf: scarf || look.mantle !== undefined,
    cape: look.mantle !== undefined,
    guns,
  };
  return { root, mesh, rig, material, sockets, look, parts };
}

/** The long coat: storm collar, shoulder cape, a body open down the front, and a tail split to the belt for the saddle. */
function buildDuster(m: MeshBuilder, look: HumanLook, sw: number, hw: number, dp: number, col: Col, trim: Col): void {
  const lining = shade(col, 0.4);
  // ---- body, collar base to the belt
  const N = 11;
  const ys = [1.505, 1.38, 1.2, 1.05, 0.975];
  const rx = [0.21, 0.23, 0.198, 0.2, 0.206];
  const rz = [0.125, 0.154, 0.14, 0.15, 0.158];
  const gaps = [0.5, 0.4, 0.33, 0.36, 0.6]; // radians of open front either side of +z
  const body: CV[][] = [];
  ys.forEach((y, k) => {
    const row: CV[] = [];
    const sk: Skin = k <= 1 ? B.chest : k === 2 ? [B.spine, B.chest, 0.5] : k === 3 ? [B.hips, B.spine, 0.4] : B.hips;
    const w = k <= 2 ? sw : hw;
    for (let i = 0; i < N; i++) {
      const a = Math.PI / 2 + gaps[k]! + (i / (N - 1)) * (TAU - gaps[k]! * 2);
      const edge = i === 0 || i === N - 1;
      row.push({ p: [Math.cos(a) * rx[k]! * w, y, Math.sin(a) * rz[k]! * dp + (k <= 1 ? 0.008 : 0) + (edge ? 0.006 : 0)], col: edge ? trim : k === 2 ? shade(col, 0.93) : col, skin: sk });
    }
    body.push(row);
  });
  cloth(m, body);

  // ---- tail: two panels from the small of the back round to the hip bones, parted up the middle
  const sy = [0.975, 0.85, 0.69, 0.52, 0.36];
  const srx = [0.206, 0.23, 0.255, 0.277, 0.295];
  const srz = [0.158, 0.185, 0.215, 0.24, 0.262];
  const vent = [0, 0.03, 0.06, 0.085, 0.11]; // the split opens toward the hem
  const front = [2.45, 2.36, 2.26, 2.16, 2.06]; // how far round from the back each panel reaches
  const M = 7;
  for (const side of [1, -1]) {
    const b1 = side > 0 ? B.tailL : B.tailR;
    const b2 = side > 0 ? B.tailL2 : B.tailR2;
    const rows: CV[][] = [];
    sy.forEach((y, k) => {
      const row: CV[] = [];
      const sk: Skin = k === 0 ? B.hips : k === 1 ? [B.hips, b1, 0.7] : k === 2 ? [b1, b2, 0.4] : b2;
      for (let j = 0; j < M; j++) {
        // columns must run anticlockwise: the left panel from the back forward, the right panel from the front back
        const t = side > 0 ? j / (M - 1) : 1 - j / (M - 1);
        const a = -Math.PI / 2 + side * (vent[k]! + t * (front[k]! - vent[k]!));
        const hemUp = k === sy.length - 1 ? 0.09 * t * t : 0;
        const edge = t === 0 || t === 1;
        row.push({
          p: [Math.cos(a) * srx[k]! * hw, y + hemUp, Math.sin(a) * srz[k]! * dp],
          col: k === sy.length - 1 || (edge && k > 0) ? trim : k === 1 ? shade(col, 0.92) : col,
          skin: sk,
        });
      }
      rows.push(row);
    });
    cloth(m, rows, lining);
  }

  // ---- storm collar: stands up round the back of the neck, points open at the throat
  const CN = 9;
  const cg = 0.62;
  const top: CV[] = [];
  const bot: CV[] = [];
  for (let i = 0; i < CN; i++) {
    const a = Math.PI / 2 + cg + (i / (CN - 1)) * (TAU - cg * 2);
    const backness = Math.max(0, -Math.sin(a));
    const edge = i === 0 || i === CN - 1;
    top.push({ p: [Math.cos(a) * (edge ? 0.145 : 0.128), 1.585 + 0.035 * backness - (edge ? 0.03 : 0), Math.sin(a) * 0.122 - 0.012 + (edge ? 0.02 : 0)], col: edge ? trim : col, skin: [B.chest, B.neck, 0.3] });
    bot.push({ p: [Math.cos(a) * 0.1, 1.5, Math.sin(a) * 0.092 - 0.006], col: shade(col, 0.9), skin: B.chest });
  }
  cloth(m, [top, bot], shade(trim, 0.8));

  // ---- shoulder cape
  if (look.yoke) {
    const YN = 11;
    const yg = 0.52;
    const rows: CV[][] = [[], [], []];
    for (let i = 0; i < YN; i++) {
      const a = Math.PI / 2 + yg + (i / (YN - 1)) * (TAU - yg * 2);
      const c = Math.cos(a);
      const s = Math.sin(a);
      const sideness = Math.abs(c);
      const arm = c > 0 ? B.armL : B.armR;
      const over = sideness > 0.75;
      rows[0]!.push({ p: [c * 0.125, 1.515, s * 0.1 - 0.006], col, skin: B.chest });
      rows[1]!.push({ p: [c * 0.262 * sw, 1.49 - 0.012 * sideness, s * 0.158 * dp], col, skin: over ? [B.chest, arm, 0.3] : B.chest });
      rows[2]!.push({
        p: [c * (0.262 + 0.052 * sideness) * sw, 1.355 + 0.045 * sideness, s * 0.184 * dp + (s > 0 ? -0.012 : 0)],
        col: trim,
        skin: over ? [B.chest, arm, 0.5] : B.chest,
      });
    }
    cloth(m, rows, lining);
  }
}

/** A tin helm: a riveted pot with one dark slit, and whatever its rank adds. */
function buildHelm(m: MeshBuilder, look: HumanLook, rng: Rng, tinCol: Col): void {
  const style = look.helm ?? 'bucket';
  m.skin = B.head;
  const dent = () => 1 + (rng.next() - 0.5) * 0.05;
  const kelly = style === 'kelly';
  // radius of the pot at the eye slit, and the height of its crown
  const er = kelly ? 0.137 : 0.129;
  const top = kelly ? 1.915 : 1.885;
  if (kelly) {
    m.loft(
      [
        { p: [0, 1.545, 0], rx: 0.132 * dent(), rz: 0.137 * dent(), col: shade(tinCol, 0.78), gloss: 0.75 },
        { p: [0, 1.7, 0], rx: 0.137 * dent(), rz: 0.142 * dent(), col: tinCol, gloss: 0.85 },
        { p: [0, 1.81, 0], rx: 0.138 * dent(), rz: 0.143 * dent(), col: shade(tinCol, 1.05), gloss: 0.85 },
        { p: [0, 1.915, 0], rx: 0.134 * dent(), rz: 0.139 * dent(), col: shade(tinCol, 0.88), gloss: 0.8 },
      ],
      8,
      true,
      true,
      0.5,
    );
    // a riveted browband over the slit
    m.loft(
      [
        { p: [0, 1.762, 0], rx: 0.147, rz: 0.152, col: shade(tinCol, 0.62), gloss: 0.7 },
        { p: [0, 1.806, 0], rx: 0.146, rz: 0.151, col: shade(tinCol, 0.72), gloss: 0.7 },
      ],
      8,
      false,
      false,
      0.5,
    );
  } else {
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
  }
  wrapBand(m, 1.722, 1.752, er, er * 1.045, 0, [32, 67.5, 112.5, 148], 0x050404, 0.1); // eye slit
  m.box(0, 1.68, er + 0.001, 0.022, 0.13, 0.016, shade(tinCol, 0.7), 0.7); // nose bar
  for (const sx of [-1, 1]) {
    m.box(sx * 0.1, 1.79, er * 0.66, 0.016, 0.016, 0.016, shade(tinCol, 1.2), 0.9);
    m.box(sx * 0.1, 1.61, er * 0.66, 0.016, 0.016, 0.016, shade(tinCol, 1.2), 0.9);
  }
  const plume = look.plume ?? 0x8a2f28;
  if (style === 'visor') {
    // a peak like a railroad man's cap, and his hatband
    m.taper(0, 1.776, 0.185, 0.21, 0.014, 0.13, 0.72, 1, shade(tinCol, 0.6), 0.7);
    if (look.hatBand !== undefined) {
      m.loft(
        [
          { p: [0, 1.79, 0], rx: 0.131, rz: 0.136, col: look.hatBand },
          { p: [0, 1.83, 0], rx: 0.127, rz: 0.132, col: look.hatBand },
        ],
        8,
        false,
        false,
        0.5,
      );
    }
  } else if (style === 'crown') {
    // a ring of points hammered up from the rim
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      m.poly(
        [
          [c * 0.12 - s * 0.034, 1.862, s * 0.125 + c * 0.034],
          [c * 0.12 + s * 0.034, 1.862, s * 0.125 - c * 0.034],
          [c * 0.142, 1.965, s * 0.148],
        ],
        shade(tinCol, 1.12),
        0.9,
        B.head,
        true,
      );
    }
  } else if (style === 'beak') {
    // a crow's bill hammered out of the face plate
    m.rod([0, 1.705, 0.105], [0, 1.6, 0.33], 0.075, 0.004, 4, shade(tinCol, 0.55), 0.8);
  }
  if (style === 'crest' || style === 'beak' || (look.plume !== undefined && style !== 'visor')) {
    // a comb of horsehair, front to back, with a tail down the neck
    m.push().rotate(Math.PI / 2, 0, 0);
    m.loft(
      [
        { p: [0, -0.25, -(top - 0.16)], rx: 0.012, rz: 0.05, col: shade(plume, 0.7) },
        { p: [0, -0.14, -(top + 0.03)], rx: 0.032, rz: 0.09, col: plume },
        { p: [0, 0.0, -(top + 0.06)], rx: 0.03, rz: 0.075, col: plume },
        { p: [0, 0.105, -(top - 0.01)], rx: 0.014, rz: 0.02, col: shade(plume, 0.8) },
      ],
      4,
      true,
      true,
      0.5,
    );
    m.pop();
  }
}

/** A cowl: the face is a dark hollow with a mask in it. */
function buildHood(m: MeshBuilder, look: HumanLook): void {
  const col = look.hatCol ?? look.coatCol ?? 0x24201f;
  m.skin = B.head;
  const rings: [number, number, number, number, Col][] = [
    [1.52, 0.15, 0.125, 0, shade(col, 0.85)],
    [1.63, 0.118, 0.122, 0.004, col],
    [1.77, 0.122, 0.132, 0, col],
    [1.87, 0.094, 0.118, -0.02, shade(col, 1.1)],
    [1.945, 0.03, 0.04, -0.075, shade(col, 0.9)],
  ];
  m.loft(
    rings.map(([y, rx, rz, z, c], k) => ({ p: [0, y, z] as [number, number, number], rx, rz, col: c, skin: (k === 0 ? [B.chest, B.head, 0.3] : B.head) as Skin })),
    8,
    false,
    true,
    0.5,
  );
  // the hollow, and what shows in it
  wrapBand(m, 1.625, 1.8, 0.119, 0.129, 0.002, [56, 67.5, 112.5, 124], 0x080606, 0);
  if (look.bandana !== undefined) wrapBand(m, 1.63, 1.705, 0.119, 0.126, 0.006, [62, 67.5, 112.5, 118], look.bandana, 0);
  else wrapBand(m, 1.63, 1.7, 0.119, 0.126, 0.006, [62, 67.5, 112.5, 118], shade(look.skin, 0.6), 0);
  for (const sx of [-1, 1]) m.box(sx * 0.03, 1.74, 0.128, 0.022, 0.01, 0.006, [1.5, 1.3, 0.9], 0);
}

/** Skull, face and hair. The head faces +z; everything rides the head bone. */
function buildHead(m: MeshBuilder, look: HumanLook): void {
  const skin = look.skin;
  const hair = look.hair ?? 0x3a2a1c;
  const fem = !!look.female;
  const bald = look.hairStyle === 'bald';
  const jaw: Col = look.stubble ? mixCol(skin, hair, 0.32) : skin;
  const top: Col = bald ? skin : hair;
  m.skin = B.head;
  m.loft(
    [
      { p: [0, 1.598, 0.018], rx: 0.056, rz: 0.064, col: jaw },
      { p: [0, 1.655, 0.012], rx: 0.085, rz: 0.096, col: jaw },
      { p: [0, 1.74, 0.002], rx: 0.097, rz: 0.108, col: skin },
      { p: [0, 1.815, -0.004], rx: 0.086, rz: 0.098, col: top },
      { p: [0, 1.85, -0.006], rx: 0.05, rz: 0.06, col: top },
    ],
    8,
    true,
    true,
    0.5,
  );
  // brow: a ridge the eyes sit under
  m.taper(0, 1.757, 0.095, 0.142, 0.022, 0.032, 0.92, 0.6, mixCol(skin, hair, 0.6), 0);
  // eyes: dark slits that wrap the corners of the face, with a fleck of light
  if (look.specs) {
    // round spectacles: two panes that catch the light, a wire across the nose
    wrapBand(m, 1.712, 1.75, 0.097, 0.108, 0.006, [52, 67.5, 84], 0xcfd8dc, 1);
    wrapBand(m, 1.712, 1.75, 0.097, 0.108, 0.006, [96, 112.5, 128], 0xcfd8dc, 1);
    wrapBand(m, 1.728, 1.737, 0.097, 0.108, 0.008, [84, 96], BRASS, 0.9);
  } else {
    if (look.patch) wrapBand(m, 1.703, 1.757, 0.097, 0.108, 0.006, [45, 67.5, 86], 0x0c0a09, 0.2);
    else wrapBand(m, 1.722, 1.744, 0.097, 0.108, 0.003, [50, 67.5, 83], 0x150f0b, 0.5);
    wrapBand(m, 1.722, 1.744, 0.097, 0.108, 0.003, [97, 112.5, 130], 0x150f0b, 0.5);
  }
  if (look.smoke) {
    // a cheroot in the corner of the mouth, lit
    m.box(-0.03, 1.652, 0.125, 0.012, 0.012, 0.06, 0x3a2a1c, 0);
    m.box(-0.03, 1.652, 0.158, 0.014, 0.014, 0.01, [5, 1.8, 0.4], 0);
  }
  // nose
  m.taper(0, 1.702, 0.11, fem ? 0.028 : 0.036, 0.062, fem ? 0.036 : 0.05, 0.5, 0.45, shade(skin, 0.92), 0);
  const covered = !!look.mask && look.bandana !== undefined;
  if (!covered && !look.beard) {
    // mouth, and a jaw with some corner to it
    wrapBand(m, 1.65, 1.66, 0.085, 0.096, 0.012, [74, 106], shade(skin, 0.5), 0);
    if (!fem) m.taper(0, 1.622, 0.042, 0.082, 0.05, 0.094, 1.32, 1.08, jaw, 0);
  }
  // ears
  for (const sx of [-1, 1]) m.taper(sx * 0.099, 1.715, -0.002, 0.02, 0.055, 0.032, 1, 0.7, shade(skin, 0.9), 0);
  if (!bald) {
    // hair at the back and sides
    m.loft(
      [
        { p: [0, 1.6, -0.05], rx: 0.058, rz: 0.05, col: shade(hair, 0.8) },
        { p: [0, 1.665, -0.034], rx: 0.097, rz: 0.088, col: shade(hair, 0.92) },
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
  if (covered) {
    const kc = look.bandana!;
    m.loft(
      [
        { p: [0, 1.585, 0.03], rx: 0.07, rz: 0.075, col: kc },
        { p: [0, 1.65, 0.022], rx: 0.096, rz: 0.104, col: kc },
        { p: [0, 1.712, 0.016], rx: 0.099, rz: 0.108, col: shade(kc, 0.85) },
      ],
      8,
      true,
      false,
      0.5,
    );
  }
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
  cloth(m, [top, bot]);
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
  /** A brim: `curl` lifts the sides, `dip` drops the front (and the back, less). */
  const brim = (r: number, rz: number, y: number, curl: number, sides = 10, dip = 0.004) => {
    const rows: CV[][] = [[], [], []];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU;
      const side = Math.abs(Math.cos(a));
      const s = Math.sin(a);
      const fall = dip * (s > 0 ? s * s : 0.5 * s * s);
      rows[0]!.push({ p: [Math.cos(a) * 0.095, y, s * 0.105 - 0.004], col: shade(col, 0.8) });
      rows[1]!.push({ p: [Math.cos(a) * r * 0.7, y - 0.006 - fall * 0.5 + curl * 0.12 * side, s * rz * 0.7 - 0.004], col });
      rows[2]!.push({ p: [Math.cos(a) * r * (1 - 0.06 * side * (curl > 0.05 ? 1 : 0)), y + curl * side * side - fall, s * rz - 0.004], col: shade(col, 0.9) });
    }
    cloth(m, rows, shade(col, 0.5), true);
  };
  /** A crown through rings [y, rx, rz, colour, front pinch, forward tilt], with a cap. */
  const crown = (rings: [number, number, number, Col, number?, number?][], cap: [number, Col], sides = 8) => {
    const rows: CV[][] = rings.map(([y, rx, rz, c, pinch = 0, tilt = 0]) => {
      const row: CV[] = [];
      for (let i = 0; i < sides; i++) {
        const a = ((i + 0.5) / sides) * TAU;
        const s = Math.sin(a);
        row.push({ p: [Math.cos(a) * rx * (1 - pinch * Math.max(0, s)), y + tilt * s, s * rz - 0.004], col: c });
      }
      return row;
    });
    shell(m, rows, { p: [0, cap[0], -0.006], col: cap[1] });
  };
  if (style === 'stetson') {
    // a cattleman's crown: creased down the middle, pinched at the front, the brim rolled at the sides
    brim(0.255, 0.285, 1.812, 0.075, 12, 0.022);
    crown(
      [
        [1.803, 0.1, 0.11, band],
        [1.838, 0.099, 0.109, band],
        [1.839, 0.098, 0.108, col],
        [1.895, 0.097, 0.11, col, 0.16, 0.004],
        [1.936, 0.084, 0.104, shade(col, 1.08), 0.38, 0.01],
        [1.908, 0.036, 0.072, shade(col, 0.7), 0.3],
      ],
      [1.902, shade(col, 0.62)],
    );
    // a concho on the band
    m.box(0.097, 1.821, 0.03, 0.012, 0.026, 0.026, 0xd8dde2, 1);
  } else if (style === 'gambler') {
    brim(0.23, 0.24, 1.812, 0.012);
    crown(
      [
        [1.805, 0.1, 0.108, band],
        [1.838, 0.1, 0.108, band],
        [1.84, 0.1, 0.108, col],
        [1.905, 0.104, 0.112, col],
        [1.895, 0.08, 0.088, shade(col, 0.8)],
      ],
      [1.893, shade(col, 0.75)],
    );
  } else if (style === 'bowler') {
    brim(0.15, 0.16, 1.812, 0.03, 10, 0);
    crown(
      [
        [1.805, 0.1, 0.108, band],
        [1.832, 0.1, 0.108, band],
        [1.834, 0.1, 0.108, col],
        [1.9, 0.09, 0.098, col],
        [1.935, 0.05, 0.056, shade(col, 1.1)],
      ],
      [1.942, shade(col, 1.1)],
    );
  } else if (style === 'cavalry') {
    crown(
      [
        [1.8, 0.102, 0.11, band],
        [1.83, 0.1, 0.108, col],
        [1.9, 0.085, 0.09, col, 0, 0.02],
      ],
      [1.9, shade(col, 0.9)],
    );
    m.taper(0, 1.805, 0.14, 0.17, 0.012, 0.09, 0.7, 1, shade(col, 0.5), 0.5);
    m.box(0, 1.84, 0.108, 0.04, 0.03, 0.012, BRASS, 0.9);
  } else if (style === 'sombrero') {
    brim(0.37, 0.37, 1.8, 0.07, 12);
    crown(
      [
        [1.8, 0.1, 0.108, band],
        [1.835, 0.098, 0.106, col],
        [1.96, 0.062, 0.066, col],
        [2.0, 0.03, 0.032, shade(col, 0.85)],
      ],
      [2.005, shade(col, 0.85)],
    );
  } else if (style === 'miner') {
    crown(
      [
        [1.795, 0.104, 0.114, shade(col, 0.7)],
        [1.84, 0.102, 0.11, col],
        [1.895, 0.07, 0.08, col],
      ],
      [1.9, col],
    );
    m.taper(0, 1.8, 0.13, 0.15, 0.012, 0.07, 0.75, 1, shade(col, 0.6), 0);
    // carbide lamp: glows (colour > 1 is emissive)
    m.box(0, 1.855, 0.112, 0.04, 0.045, 0.03, BRASS, 0.9);
    m.box(0, 1.855, 0.132, 0.026, 0.026, 0.012, [3.2, 2.2, 0.9], 0);
  } else if (style === 'top') {
    // an undertaker's stovepipe
    brim(0.165, 0.175, 1.812, 0.028, 10, 0);
    crown(
      [
        [1.805, 0.1, 0.108, band],
        [1.845, 0.099, 0.107, band],
        [1.847, 0.098, 0.106, col],
        [2.03, 0.106, 0.114, shade(col, 1.1)],
      ],
      [2.035, shade(col, 0.9)],
    );
  } else if (style === 'parson') {
    // a preacher's hat: a wide dead-flat brim and a low round crown
    brim(0.285, 0.285, 1.812, 0, 12, 0);
    crown(
      [
        [1.805, 0.1, 0.108, band],
        [1.835, 0.1, 0.108, band],
        [1.837, 0.1, 0.108, col],
        [1.89, 0.094, 0.102, col],
        [1.915, 0.06, 0.066, shade(col, 1.15)],
      ],
      [1.92, shade(col, 1.15)],
    );
  } else if (style === 'engineer') {
    // a railroad cap: a soft pleated crown and a short peak
    crown(
      [
        [1.798, 0.102, 0.11, band],
        [1.832, 0.103, 0.111, band],
        [1.834, 0.106, 0.114, col],
        [1.895, 0.118, 0.126, shade(col, 1.1)],
        [1.915, 0.085, 0.092, col],
      ],
      [1.918, shade(col, 0.92)],
    );
    m.taper(0, 1.803, 0.15, 0.16, 0.012, 0.09, 0.7, 1, shade(col, 0.45), 0.4);
  }
  if (look.plume !== undefined) {
    // a quill stuck in the band, raked back
    m.rod([0.094, 1.825, -0.02], [0.2, 2.07, -0.15], 0.036, 0.005, 3, look.plume, 0);
  }
}

export { mixCol };
