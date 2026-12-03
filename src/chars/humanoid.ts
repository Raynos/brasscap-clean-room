// People of the mesa: one skeleton, built in code into drifters, townsfolk,
// miners and the Tin Hand in their hammered plate.
import * as THREE from 'three';
import { Rng } from '../core/noise';
import { makeLit } from '../render/lit';
import { MeshBuilder, mixCol, shade, type Col, type Skin } from './build';
import { faceFor, type Face } from './face';
import { buildArm, buildBoot, buildHand, buildLeg, buildTorso, makeBody } from './figure';
import { apron, bandana, belt, coatCuff, dress, duster as dusterCoat, frock, gunbelt, poncho, shirtFront, star, vest } from './garb';
import { buildHat, buildHood } from './hats';
import { buildHead } from './head';
import { Rig } from './rig';
import { flesh } from './sculpt';
import { B, BONES, HUMAN } from './skeleton';
import type { WeaponModel } from './weapons';

export { B, HUMAN };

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
  /** 0 = twenty, 1 = seventy. Left out, it is read from the grey in the hair and the seed. */
  age?: number;
  /** Sleeves: to the wrist, rolled to the elbow, or none. Left out, the coat decides. */
  sleeves?: 'long' | 'rolled' | 'bare';
  /** Trousers tucked into tall boots (riders), or worn over them. */
  tucked?: boolean;
  /** This person's own face, laid over the one the seed deals (see face.ts). */
  face?: Partial<Face>;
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

/** The head is drawn this much larger than the skeleton's, about the top of the neck. */
export const HEAD_SCALE = 1.08;
const HEAD_PIVOT = 1.6;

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
  const skin: Col = flesh(look.skin);
  const shirt = look.shirt;
  const pants = look.pants;
  const boots = look.boots;
  const tin = look.tin ?? 0;
  const tinCol = look.tinCol ?? TIN;
  const coat = look.coat ?? 'none';
  const coatCol = look.coatCol ?? 0x6b4a2f;
  const duster = coat === 'duster';
  const sleeved = duster || coat === 'cavalry';
  const sleeveCol: Col = sleeved || coat === 'dress' ? coatCol : shirt;
  const sleeveFat = sleeved ? 1.16 : 1;
  const guns: 0 | 1 | 2 = look.gunbelt ? (look.holsters ?? 1) : 0;

  // ---------------------------------------------------------------- torso
  const body = makeBody(look, seed);
  buildTorso(m, body, look, skin);
  // a gun belt worn over a duster stands in for the trouser belt
  if (!(duster && guns) && coat !== 'dress' && coat !== 'poncho') belt(m, body);
  if (coat !== 'dress' && coat !== 'poncho' && tin < 1) shirtFront(m, body, look, look.bandana === undefined, coat === 'cavalry' ? 1.42 : 1.04);

  // ---------------------------------------------------------------- neck + head
  const helm = tin >= 3;
  // the head is a little larger than life so a face reads across a street; hats and helms grow with it
  const headK = HEAD_SCALE * ((look.height ?? 1) < 0.8 ? 1.2 : 1); // a child's head is big for the body
  m.push().translate(0, HEAD_PIVOT, 0).scale(headK).translate(0, -HEAD_PIVOT, 0);
  if (helm) buildHelm(m, look, rng, tinCol);
  else if (look.hat === 'hood') buildHood(m, look);
  else {
    buildHead(m, look, faceFor(look, seed), { hatted: (look.hat ?? 'none') !== 'none' });
    buildHat(m, look);
  }
  m.pop();

  // neckerchief
  const scarf = look.bandana !== undefined && !helm && look.hat !== 'hood' ? bandana(m, body, look) : false;

  // ---------------------------------------------------------------- arms
  for (const side of [1, -1]) {
    const arm = side > 0 ? B.armL : B.armR;
    const fore = side > 0 ? B.foreL : B.foreR;
    const hand = side > 0 ? B.handL : B.handR;
    const x = side * body.armX;
    const f = sleeveFat * bulk;
    // one arm all in plate: the Tin Hand's own mark
    const plated = look.tinArm === (side > 0 ? 'L' : 'R');
    buildArm(m, body, look, side, skin, sleeveCol, sleeveFat, plated ? { col: tinCol } : null);
    const hc: Col = plated ? shade(tinCol, 1.1) : (look.gloves ?? skin);
    if (plated) {
      m.blob(x + side * 0.012, 1.49, 0, 0.09, 0.062, 0.09, 6, 2, shade(tinCol, 1.08), 0.9, arm);
    } else if (sleeved) {
      coatCuff(m, body, side, look.coatTrim ?? shade(coatCol, 0.72), sleeveFat);
    }
    buildHand(m, body, side, hc, plated ? 0.85 : look.gloves !== undefined ? 0.08 : 0, look.gloves !== undefined && !plated && !sleeved);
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
    const x = side * body.legX;
    buildLeg(m, body, look, side);
    buildBoot(m, body, look, side);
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

  // ---------------------------------------------------------------- coats
  const trimCol: Col = look.coatTrim ?? shade(coatCol, 0.72);
  if (duster) dusterCoat(m, body, look, coatCol, trimCol);
  else if (coat === 'vest') vest(m, body, look, coatCol, trimCol);
  else if (coat === 'cavalry') frock(m, body, look, coatCol, trimCol);
  else if (coat === 'poncho') poncho(m, body, look, coatCol, look.coatTrim ?? 0xd9c9a3);
  else if (coat === 'apron') apron(m, body, look, coatCol, tin);
  else if (coat === 'dress') dress(m, body, look, look.coatCol ?? shirt, look.coatTrim ?? shade(look.coatCol ?? shirt, 0.75));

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
  if (guns) gunbelt(m, body, look, guns, duster ? 0.03 : coat === 'cavalry' ? 0.03 : coat === 'vest' ? 0.004 : 0);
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
  if (look.star) star(m, body, coat === 'none' ? 0.002 : coat === 'vest' ? 0.016 : 0.028);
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
  // the joints of a broad build sit where its shoulders and hips are, so hands still close on what they hold
  const rig = new Rig(
    BONES.map((d, i) => (i === B.armL || i === B.armR ? { ...d, pos: [Math.sign(d.pos[0]) * body.armX, d.pos[1], d.pos[2]] as [number, number, number] } : i === B.thighL || i === B.thighR ? { ...d, pos: [Math.sign(d.pos[0]) * body.legX, d.pos[1], d.pos[2]] as [number, number, number] } : d)),
  );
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

export { mixCol };
