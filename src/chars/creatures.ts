// Everything that isn't a person: coyotes, cougars, horses and cattle;
// rattlers and the dust wyrms; vultures and bats; scorpions and the silver
// crawlers of the deep mines. Each is one skinned mesh on a small skeleton
// whose bones all rest unrotated (so a pose is plain pitch / yaw / roll in
// model axes), animated in code. Creatures face +z, left is +x.
import * as THREE from 'three';
import { makeLit } from '../render/lit';
import { MeshBuilder, mixCol, shade, type Col, type Skin } from './build';
import { Rig, type BoneDef } from './rig';

export type CreatureAct = 'bite' | 'claw' | 'sting' | 'tail' | 'leap' | 'slam' | 'spit' | 'roar' | 'swoop' | 'rear';

export interface Creature {
  readonly root: THREE.Group;
  readonly mesh: THREE.SkinnedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly rig: Rig;
  /** Unscaled hit capsule: feet at the root, this tall, this wide. */
  readonly height: number;
  readonly radius: number;
  /** Where a rider sits (horses). */
  readonly seat?: THREE.Object3D;
  /** Horizontal speed, m/s (unscaled world speed). */
  speed: number;
  /** Yaw rate, rad/s: bodies bend and bank into turns. */
  turn: number;
  /** Off the ground (leaping, flying). */
  airborne: boolean;
  /** 0 above ground .. 1 fully under (wyrms). */
  sunk: number;
  /** Per-creature phase offset so packs don't move in step. */
  seed: number;
  dead: boolean;
  /** Play a one-shot: anticipate for `windup`, strike, settle for `recover`. */
  act(name: CreatureAct, windup: number, recover: number): void;
  flinch(strength: number): void;
  die(): void;
  update(dt: number): void;
  /** World position of the head / mouth. */
  head(out: THREE.Vector3): THREE.Vector3;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Loft along z: rings are [z, y, halfWidth, halfHeight]. */
function zloft(m: MeshBuilder, rings: { z: number; y: number; w: number; h: number; col: Col; skin: Skin; gloss?: number }[], sides = 6, phase = 0): void {
  m.push().rotate(Math.PI / 2, 0, 0);
  m.loft(
    rings.map((r) => ({ p: [0, r.z, -r.y] as [number, number, number], rx: r.w, rz: r.h, col: r.col, skin: r.skin, gloss: r.gloss ?? 0 })),
    sides,
    true,
    true,
    phase,
  );
  m.pop();
}

/**
 * A hide along z: like zloft, but each ring carries three colours, the back, the
 * flank and the belly, so an animal is darker above and pale below without a
 * second piece. Rings run tail to head; the ends should be small (they are open).
 */
function hide(m: MeshBuilder, rings: { z: number; y: number; w: number; h: number; col: Col; back?: Col; belly?: Col; skin: Skin; gloss?: number }[], sides = 8): void {
  m.push().rotate(Math.PI / 2, 0, 0);
  const rows = rings.map((r) => {
    const row: { p: [number, number, number]; col: Col; gloss: number; skin: Skin }[] = [];
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.5) / sides) * Math.PI * 2;
      const dn = Math.sin(a); // +1 is straight down
      const col = dn > 0.6 ? (r.belly ?? r.col) : dn < -0.6 ? (r.back ?? r.col) : r.col;
      row.push({ p: [Math.cos(a) * r.w, r.z, -r.y + dn * r.h], col, gloss: r.gloss ?? 0, skin: r.skin });
    }
    return row;
  });
  m.grid(rows, true, false);
  m.pop();
}

abstract class Base implements Creature {
  root = new THREE.Group();
  mesh!: THREE.SkinnedMesh;
  material!: THREE.ShaderMaterial;
  rig!: Rig;
  height = 1;
  radius = 0.4;
  seat?: THREE.Object3D;
  speed = 0;
  turn = 0;
  airborne = false;
  sunk = 0;
  seed = 0;
  dead = false;
  protected t = 0;
  protected phase = 0;
  protected actName: CreatureAct | null = null;
  protected actT = 0;
  protected actWind = 0.4;
  protected actRec = 0.4;
  protected flinchV = 0;
  protected flinchX = 0;
  protected deadT = 0;
  protected headBone = 0;
  protected headOff = new THREE.Vector3();

  protected finish(m: MeshBuilder, bones: BoneDef[], tint = 0.7): void {
    this.rig = new Rig(bones);
    this.material = makeLit({ wrap: 0.2, rim: 0.4, side: THREE.DoubleSide });
    this.material.uniforms.uTint!.value.setScalar(tint);
    this.mesh = new THREE.SkinnedMesh(m.geometry({ skinned: true }), this.material);
    this.mesh.frustumCulled = false;
    this.root.add(this.rig.root);
    this.root.add(this.mesh);
    this.mesh.bind(this.rig.skeleton);
  }

  act(name: CreatureAct, windup: number, recover: number): void {
    this.actName = name;
    this.actT = 0;
    this.actWind = Math.max(0.05, windup);
    this.actRec = Math.max(0.1, recover);
  }

  flinch(strength: number): void {
    this.flinchV += 9 * strength;
  }

  die(): void {
    this.dead = true;
    this.deadT = 0;
    this.actName = null;
  }

  head(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.headOff).applyMatrix4(this.rig.bones[this.headBone]!.matrixWorld);
  }

  /** Anticipation `a` (0..1 through the windup) and strike `s` (snaps to 1, settles through the recover). */
  protected curve(dt: number): { name: CreatureAct | null; a: number; s: number; u: number } {
    if (!this.actName) return { name: null, a: 0, s: 0, u: 0 };
    this.actT += dt;
    const t = this.actT;
    const name = this.actName;
    if (t < this.actWind) {
      const k = t / this.actWind;
      return { name, a: k * k * (3 - 2 * k), s: 0, u: k * 0.5 };
    }
    const v = (t - this.actWind) / this.actRec;
    if (v >= 1) {
      this.actName = null;
      return { name: null, a: 0, s: 0, u: 1 };
    }
    return { name, a: 0, s: Math.min(1, (t - this.actWind) / 0.06) * (1 - smooth(0.2, 1, v)), u: 0.5 + v * 0.5 };
  }

  protected common(dt: number): void {
    this.t += dt;
    // a kicked spring for flinches
    this.flinchV += (-this.flinchX * 160 - this.flinchV * 14) * dt;
    this.flinchX += this.flinchV * dt;
    if (this.dead) this.deadT += dt;
    const f = this.material.uniforms.uFlash!;
    f.value = Math.max(0, f.value - dt * 7);
  }

  abstract update(dt: number): void;
}

// ====================================================================== quadrupeds

export interface QuadSpec {
  /** Shoulder to hip. */
  len: number;
  /** Height of the back. */
  height: number;
  /** Barrel radius. */
  girth: number;
  neck: number;
  /** 0 = neck carried level, 1 = straight up. */
  neckUp: number;
  head: number;
  headW: number;
  leg: number;
  ear: 'point' | 'round' | 'horse' | 'horn';
  tail: 'brush' | 'long' | 'horse' | 'cow';
  col: Col;
  belly: Col;
  dark: Col;
  mane?: Col;
  saddle?: Col;
  /** White on the face. */
  blaze?: boolean;
  /** Darker fur along the spine. */
  back?: Col;
  /** How far the belly draws up toward the hips (a running dog's waist), 0..1. */
  tuck?: number;
  /** Ear size, 1 = as drawn. */
  earSize?: number;
  /** A hunter's head: 'dog' a long narrow snout with a dark nose, 'cat' a short broad face with a pale muzzle. */
  face?: 'dog' | 'cat';
  /** Eyes that burn (rares and elites): an emissive colour. */
  eyes?: Col;
  /** A ridge of raised fur from the poll to the rump: the mark of a rare or an old one. */
  hackles?: Col;
  /** Old wounds: a torn ear and pale scars across the flank and muzzle. */
  scarred?: boolean;
  /** Top speed, for picking the gait. */
  run: number;
}

const Q = { body: 0, chest: 1, neck: 2, head: 3, tail1: 4, tail2: 5, flu: 6, fll: 7, fru: 8, frl: 9, blu: 10, bll: 11, bru: 12, brl: 13 };

export class Quadruped extends Base {
  private legU: number;
  private legL: number;
  private H: number;
  /** Where the head is looking relative to the body (set by whoever drives it). */
  lookYaw = 0;
  lookPitch = 0;

  constructor(
    readonly spec: QuadSpec,
    seed = 1,
  ) {
    super();
    this.seed = seed;
    const s = spec;
    const g = s.girth;
    const H = s.height - g;
    this.H = H;
    const legLen = H - g * 0.35;
    const lu = legLen * 0.52;
    const ll = legLen * 0.48;
    this.legU = lu;
    this.legL = ll;
    const hl = s.len / 2;
    const m = new MeshBuilder();
    const neckDir: [number, number] = [Math.sin((s.neckUp * Math.PI) / 2), Math.cos((s.neckUp * Math.PI) / 2)]; // [up, fwd]
    const neckBase: [number, number, number] = [0, H + g * 0.35, hl + g * 0.35];
    const headPos: [number, number, number] = [0, neckBase[1] + neckDir[0] * s.neck, neckBase[2] + neckDir[1] * s.neck];
    const legX = g * 0.62;

    // ---- barrel: deep at the chest, drawn up at the waist, dark along the spine and pale underneath
    const tuck = s.tuck ?? 0;
    const back = s.back ?? s.col;
    const under = s.belly;
    hide(
      m,
      [
        { z: -hl - g * 0.8, y: H + g * 0.25, w: g * 0.12, h: g * 0.14, col: s.col, back, skin: Q.body },
        { z: -hl - g * 0.45, y: H + g * 0.08, w: g * 0.66, h: g * 0.72, col: s.col, back, skin: Q.body },
        { z: -hl * 0.55, y: H + g * (0.02 + tuck * 0.12), w: g * 0.9, h: g * (0.9 - tuck * 0.14), col: s.col, back, belly: under, skin: Q.body },
        { z: -hl * 0.05, y: H + g * (tuck * 0.1 - 0.02), w: g * (0.88 - tuck * 0.1), h: g * (0.86 - tuck * 0.12), col: s.col, back, belly: under, skin: [Q.body, Q.chest, 0.3] },
        { z: hl * 0.55, y: H - g * (0.06 + tuck * 0.06), w: g * 1.0, h: g * (1.02 + tuck * 0.08), col: s.col, back, belly: under, skin: [Q.body, Q.chest, 0.8] },
        { z: hl + g * 0.3, y: H + g * 0.04, w: g * 0.9, h: g * 0.98, col: s.col, back, belly: under, skin: Q.chest },
        { z: hl + g * 0.75, y: H + g * 0.22, w: g * 0.5, h: g * 0.6, col: s.col, back, skin: Q.chest },
        { z: hl + g * 0.95, y: H + g * 0.3, w: g * 0.1, h: g * 0.12, col: s.col, skin: Q.chest },
      ],
      8,
    );

    // ---- neck and head
    const nr = g * (s.ear === 'horse' ? 0.78 : 0.62);
    m.rod([neckBase[0], neckBase[1] - g * 0.35, neckBase[2] - g * 0.35], [headPos[0], headPos[1], headPos[2]], nr, Math.max(nr * 0.5, s.headW * 0.9), 6, s.col, 0, Q.neck);
    if (s.mane !== undefined) {
      const steps = 5;
      for (let i = 0; i < steps; i++) {
        const k = (i + 0.3) / steps;
        const y = lerp(neckBase[1], headPos[1], k) + nr * 0.75 * neckDir[1] + 0.02;
        const z = lerp(neckBase[2], headPos[2], k) - nr * 0.75 * neckDir[0];
        m.box(0, y, z, 0.05, s.neck / steps + 0.07, 0.16, s.mane, 0, Q.neck);
      }
      m.box(0, headPos[1] + s.headW * 0.9, headPos[2] + 0.03, 0.06, 0.1, 0.16, s.mane, 0, Q.head); // forelock
    }
    const hw = s.headW;
    const droop = s.ear === 'horse' ? 0.55 : 0.18; // how far the nose hangs below the poll
    const hx = headPos[2];
    const hy = headPos[1];
    // where the eyes sit: [x in head widths, y, z]
    let eye: [number, number, number] = [hw * 0.82, hy + hw * 0.22, hx + hw * 0.5];
    if (s.face === 'dog') {
      // a wedge of skull with cheek ruffs, a clear stop, then a long narrow snout to a dark nose
      hide(
        m,
        [
          { z: hx - hw * 0.95, y: hy + hw * 0.1, w: hw * 0.5, h: hw * 0.6, col: s.col, back: s.back, skin: Q.head },
          { z: hx - hw * 0.1, y: hy, w: hw * 1.02, h: hw * 0.92, col: s.col, back: s.back, belly: s.belly, skin: Q.head },
          { z: hx + hw * 0.7, y: hy - hw * 0.08, w: hw * 0.8, h: hw * 0.74, col: s.col, back: s.back, belly: s.belly, skin: Q.head },
          { z: hx + hw * 1.05, y: hy - hw * 0.34, w: hw * 0.44, h: hw * 0.42, col: mixCol(s.col, s.belly, 0.35), belly: s.belly, skin: Q.head },
          { z: hx + s.head * 0.94, y: hy - hw * 0.44, w: hw * 0.3, h: hw * 0.3, col: mixCol(s.col, s.belly, 0.5), belly: s.belly, skin: Q.head },
          { z: hx + s.head * 1.02, y: hy - hw * 0.38, w: hw * 0.16, h: hw * 0.16, col: s.dark, skin: Q.head },
        ],
        6,
      );
      for (const sx of [-1, 1]) m.taper(sx * hw * 0.92, hy - hw * 0.35, hx - hw * 0.05, hw * 0.34, hw * 0.9, hw * 0.75, 0.3, 0.45, s.belly, 0, Q.head);
      eye = [hw * 0.66, hy + hw * 0.3, hx + hw * 0.62];
    } else if (s.face === 'cat') {
      // a round broad skull, wide cheeks, a short pale muzzle
      hide(
        m,
        [
          { z: hx - hw * 0.95, y: hy + hw * 0.05, w: hw * 0.55, h: hw * 0.6, col: s.col, back: s.back, skin: Q.head },
          { z: hx - hw * 0.15, y: hy, w: hw * 1.06, h: hw * 0.96, col: s.col, back: s.back, belly: s.belly, skin: Q.head },
          { z: hx + hw * 0.7, y: hy - hw * 0.06, w: hw * 0.98, h: hw * 0.86, col: s.col, back: s.back, belly: s.belly, skin: Q.head },
          { z: hx + hw * 1.0, y: hy - hw * 0.32, w: hw * 0.62, h: hw * 0.52, col: s.belly, back: mixCol(s.col, s.dark, 0.3), skin: Q.head },
          { z: hx + s.head * 0.98, y: hy - hw * 0.36, w: hw * 0.5, h: hw * 0.42, col: s.belly, back: s.dark, skin: Q.head },
          { z: hx + s.head * 1.03, y: hy - hw * 0.3, w: hw * 0.2, h: hw * 0.16, col: s.dark, skin: Q.head },
        ],
        6,
      );
      eye = [hw * 0.74, hy + hw * 0.3, hx + hw * 0.66];
    } else {
      zloft(
        m,
        [
          { z: headPos[2] - hw * 0.9, y: headPos[1] + hw * 0.1, w: hw * 0.6, h: hw * 0.7, col: s.col, skin: Q.head },
          { z: headPos[2], y: headPos[1], w: hw, h: hw * 0.95, col: s.col, skin: Q.head },
          { z: headPos[2] + s.head * 0.45, y: headPos[1] - s.head * droop * 0.45, w: hw * 0.72, h: hw * 0.7, col: s.col, skin: Q.head },
          { z: headPos[2] + s.head * 0.9, y: headPos[1] - s.head * droop * 0.9, w: hw * 0.46, h: hw * 0.44, col: s.blaze ? 0xd9d2c4 : mixCol(s.col, s.belly, 0.5), skin: Q.head },
          { z: headPos[2] + s.head, y: headPos[1] - s.head * droop, w: hw * 0.34, h: hw * 0.32, col: s.dark, skin: Q.head },
        ],
        6,
        0.5,
      );
    }
    // eyes: a dark facet each side
    for (const sx of [-1, 1]) {
      if (s.eyes !== undefined && !(s.scarred && sx < 0)) m.box(sx * (eye[0] + 0.004), eye[1], eye[2], 0.03, hw * 0.26, hw * 0.34, s.eyes, 0, Q.head);
      else m.box(sx * eye[0], eye[1], eye[2], 0.025, hw * 0.24, hw * 0.3, s.scarred ? 0xd8d0c0 : 0x14100c, 0.9, Q.head);
    }
    if (s.hackles !== undefined) {
      // raised fur: a row of blades along the neck and back, tallest over the shoulders
      const n = 7;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const onNeck = k < 0.3;
        const kn = k / 0.3;
        const y = onNeck ? lerp(headPos[1] + hw * 0.5, neckBase[1] + g * 0.5, kn) : H + g * (0.95 - (k - 0.3) * 0.25);
        const z = onNeck ? lerp(headPos[2] - hw * 0.6, neckBase[2] - g * 0.5, kn) : lerp(hl * 0.75, -hl * 0.95, (k - 0.3) / 0.7);
        const tall = g * (0.75 - Math.abs(k - 0.32) * 0.7);
        m.push().translate(0, y, z).rotate(-0.55, 0, 0);
        m.taper(0, tall * 0.5, 0, g * 0.16, tall, g * 0.5, 0.2, 0.15, s.hackles, 0, onNeck ? Q.neck : k < 0.6 ? Q.chest : Q.body);
        m.pop();
      }
    }
    if (s.scarred) {
      // three pale claw lines down the near flank, one across the muzzle
      for (let i = 0; i < 3; i++) {
        m.push().translate(g * 0.93, H + g * 0.1, hl * (0.25 - i * 0.22)).rotate(0.5, 0, 0);
        m.box(0, 0, 0, g * 0.08, g * 0.9, g * 0.07, 0xe0c8b8, 0, Q.body);
        m.pop();
      }
      m.box(0, headPos[1] - s.head * droop * 0.5 + hw * 0.5, headPos[2] + s.head * 0.5, hw * 1.2, hw * 0.08, hw * 0.12, 0xe0c8b8, 0, Q.head);
    }
    // ears / horns
    for (const sx of [-1, 1]) {
      const E = s.earSize ?? 1;
      const ex = sx * hw * (s.face === 'cat' ? 0.78 : 0.6);
      const ey = headPos[1] + hw * (s.face === 'cat' ? 0.7 : 0.8);
      const ez = headPos[2] - hw * 0.25;
      if (s.ear === 'point') {
        const torn = !!s.scarred && sx < 0;
        const tall = hw * 1.1 * E * (torn ? 0.5 : 1);
        m.taper(ex, ey + tall * 0.45, ez, hw * 0.6 * E, tall, hw * 0.26, torn ? 0.7 : 0.1, 0.5, s.back ?? s.dark, 0, Q.head, sx * hw * 0.12 * E);
        // the pale inside of the ear faces forward
        if (!torn) m.taper(ex, ey + tall * 0.38, ez + hw * 0.1, hw * 0.34 * E, tall * 0.7, hw * 0.1, 0.1, 0.5, mixCol(s.belly, 0xc98a6a, 0.4), 0, Q.head, sx * hw * 0.1 * E);
      }
      else if (s.ear === 'round') m.blob(ex, ey + hw * 0.12 * E, ez, hw * 0.32 * E, hw * 0.36 * E, hw * 0.14, 5, 2, s.dark, 0, Q.head);
      else if (s.ear === 'horse') m.taper(ex * 0.8, ey + hw * 0.45, ez, hw * 0.4, hw * 0.9, hw * 0.2, 0.15, 0.6, s.col, 0, Q.head);
      else {
        // longhorn
        m.rod([sx * hw * 0.7, ey - hw * 0.1, ez], [sx * hw * 2.8, ey + hw * 0.3, ez + hw * 0.2], hw * 0.2, hw * 0.12, 5, 0xd9d0bb, 0.3, Q.head);
        m.rod([sx * hw * 2.8, ey + hw * 0.3, ez + hw * 0.2], [sx * hw * 3.5, ey + hw * 1.2, ez + hw * 0.5], hw * 0.12, 0.01, 5, 0xbfb49c, 0.3, Q.head);
        m.taper(sx * hw * 1.1, ey - hw * 0.5, ez, hw * 0.7, hw * 0.3, hw * 0.3, 0.6, 0.6, s.col, 0, Q.head);
      }
    }

    // ---- legs
    const leg = (u: number, l: number, x: number, z: number, hind: boolean) => {
      const top = H - g * 0.35;
      const t = s.leg;
      const knee = top - lu; // where the lower bone turns
      const foot = top - lu - ll;
      const sock = s.face ? mixCol(s.col, s.belly, 0.35) : mixCol(s.col, s.dark, 0.6);
      // one skin from the paw to the haunch, so the joints bend instead of sliding: a hind leg goes
      // forward to the stifle and back to the hock; a fore leg drops straight from an elbow set back
      const bend = s.face ? 1 : 0.4; // a hoofed leg is straighter than a hunter's
      if (hind) {
        m.loft(
          [
            { p: [x, foot + t * 0.5, z], rx: t * 0.66, rz: t * 0.72, col: sock, skin: l },
            { p: [x, foot + ll * 0.56, z - ll * 0.3 * bend], rx: t * 0.74, rz: t * 0.95, col: sock, skin: l },
            { p: [x, knee + lu * 0.1, z + lu * 0.2 * bend], rx: t * 1.25, rz: t * 1.75, col: s.col, skin: [l, u, 0.6] },
            { p: [x * 0.96, top - lu * 0.1, z + g * 0.05], rx: t * 1.75, rz: t * 3.0, col: s.col, skin: u },
            { p: [x * 0.86, top + g * 0.75, z + g * 0.1], rx: t * 1.2, rz: t * 2.3, col: s.back ?? s.col, skin: u },
          ],
          5,
          true,
          true,
        );
      } else {
        m.loft(
          [
            { p: [x, foot + t * 0.5, z + 0.004], rx: t * 0.66, rz: t * 0.7, col: sock, skin: l },
            { p: [x, knee - ll * 0.08, z - 0.004], rx: t * 0.82, rz: t * 0.88, col: sock, skin: l },
            { p: [x, knee + lu * 0.12, z - lu * 0.14 * bend], rx: t * 1.1, rz: t * 1.4, col: s.col, skin: [l, u, 0.6] },
            { p: [x * 0.96, top - lu * 0.05, z + g * 0.06], rx: t * 1.45, rz: t * 2.2, col: s.col, skin: u },
            { p: [x * 0.86, top + g * 0.7, z], rx: t * 1.1, rz: t * 1.9, col: s.back ?? s.col, skin: u },
          ],
          5,
          true,
          true,
        );
      }
      if (s.face) m.taper(x, foot + t * 0.45, z + t * 0.5, t * 1.8, t * 0.9, t * 2.5, 0.7, 0.7, sock, 0, l);
      else m.box(x, foot + t * 0.5, z + t * 0.25, t * 1.5, t * 1.0, t * 1.9, s.dark, 0.2, l);
    };
    leg(Q.flu, Q.fll, legX, hl * 0.92, false);
    leg(Q.fru, Q.frl, -legX, hl * 0.92, false);
    leg(Q.blu, Q.bll, legX, -hl * 0.95, true);
    leg(Q.bru, Q.brl, -legX, -hl * 0.95, true);

    // ---- tail
    const tb: [number, number, number] = [0, H + g * 0.4, -hl - g * 0.6];
    if (s.tail === 'brush') {
      // a full brush, carried low, black at the tip
      m.rod(tb, [0, tb[1] - 0.11, tb[2] - 0.2], g * 0.3, g * 0.5, 5, s.back ?? s.col, 0, Q.tail1);
      m.rod([0, tb[1] - 0.11, tb[2] - 0.2], [0, tb[1] - 0.27, tb[2] - 0.42], g * 0.5, g * 0.4, 5, s.col, 0, Q.tail2);
      m.rod([0, tb[1] - 0.27, tb[2] - 0.42], [0, tb[1] - 0.36, tb[2] - 0.54], g * 0.4, 0.015, 5, s.dark, 0, Q.tail2);
    } else if (s.tail === 'long') {
      // a heavy rope of a tail that hangs, then lifts again at its dark tip
      m.rod(tb, [0, tb[1] - 0.2, tb[2] - 0.24], g * 0.34, g * 0.27, 5, s.col, 0, Q.tail1);
      m.rod([0, tb[1] - 0.2, tb[2] - 0.24], [0, tb[1] - 0.36, tb[2] - 0.56], g * 0.27, g * 0.24, 5, s.col, 0, Q.tail2);
      m.rod([0, tb[1] - 0.36, tb[2] - 0.56], [0, tb[1] - 0.29, tb[2] - 0.84], g * 0.24, g * 0.17, 5, s.dark, 0, Q.tail2);
    } else if (s.tail === 'horse') {
      m.rod(tb, [0, tb[1] - 0.2, tb[2] - 0.16], 0.07, 0.1, 5, s.mane ?? s.dark, 0, Q.tail1);
      m.rod([0, tb[1] - 0.2, tb[2] - 0.16], [0, tb[1] - 0.85, tb[2] - 0.22], 0.11, 0.03, 5, s.mane ?? s.dark, 0, Q.tail2);
    } else {
      m.rod(tb, [0, tb[1] - 0.35, tb[2] - 0.08], 0.035, 0.03, 4, s.col, 0, Q.tail1);
      m.rod([0, tb[1] - 0.35, tb[2] - 0.08], [0, tb[1] - 0.75, tb[2] - 0.1], 0.03, 0.06, 4, s.dark, 0, Q.tail2);
    }

    // ---- tack
    if (s.saddle !== undefined) {
      const sy = H + g * 0.92;
      m.box(0, sy - 0.03, -0.02, g * 2.1, 0.05, 0.72, 0x8c3a2a, 0, Q.body); // blanket
      m.box(0, sy - g * 0.5, -0.02, g * 2.08, g * 0.9, 0.7, 0x8c3a2a, 0, Q.body);
      zloft(
        m,
        [
          { z: -0.32, y: sy + 0.13, w: 0.17, h: 0.07, col: s.saddle, skin: Q.body },
          { z: -0.22, y: sy + 0.05, w: 0.2, h: 0.06, col: s.saddle, skin: Q.body },
          { z: 0.1, y: sy + 0.04, w: 0.17, h: 0.05, col: shade(s.saddle, 1.15), skin: Q.body },
          { z: 0.24, y: sy + 0.1, w: 0.1, h: 0.07, col: s.saddle, skin: Q.body },
        ],
        6,
      );
      m.cyl(0, sy + 0.12, sy + 0.24, 0.24, 0.03, 0.045, 5, 0xc9973a, 0.8, Q.body); // horn
      for (const sx of [-1, 1]) {
        m.box(sx * (g + 0.02), sy - 0.3, 0.02, 0.03, 0.52, 0.09, shade(s.saddle, 0.8), 0, Q.body); // fender
        m.box(sx * (g + 0.04), sy - 0.6, 0.04, 0.05, 0.1, 0.15, 0x6c747c, 0.7, Q.body); // stirrup
        m.box(sx * (g + 0.01), sy - 0.12, -0.38, 0.12, 0.3, 0.34, shade(s.saddle, 0.7), 0, Q.body); // saddlebag
      }
      // bridle and reins
      m.box(0, headPos[1] - s.head * droop * 0.55, headPos[2] + s.head * 0.55, hw * 1.5, 0.03, 0.03, 0x2a1c14, 0, Q.head);
      for (const sx of [-1, 1]) m.rod([sx * hw * 0.5, headPos[1] - s.head * droop * 0.6, headPos[2] + s.head * 0.6], [sx * 0.12, sy + 0.2, 0.26], 0.012, 0.012, 3, 0x2a1c14, 0, [Q.head, Q.body, 0.5]);
    }

    const bones: BoneDef[] = [
      { name: 'body', parent: -1, pos: [0, H, 0] },
      { name: 'chest', parent: Q.body, pos: [0, 0, hl * 0.5] },
      { name: 'neck', parent: Q.chest, pos: [0, neckBase[1] - H - g * 0.1, neckBase[2] - hl * 0.5 - g * 0.15] },
      { name: 'head', parent: Q.neck, pos: [0, headPos[1] - neckBase[1] + g * 0.1, headPos[2] - neckBase[2] + g * 0.15] },
      { name: 'tail1', parent: Q.body, pos: [tb[0], tb[1] - H, tb[2]] },
      { name: 'tail2', parent: Q.tail1, pos: [0, -0.12, -0.2] },
      { name: 'flu', parent: Q.chest, pos: [legX, -g * 0.1, hl * 0.42] },
      { name: 'fll', parent: Q.flu, pos: [0, -lu - g * 0.25, 0.02] },
      { name: 'fru', parent: Q.chest, pos: [-legX, -g * 0.1, hl * 0.42] },
      { name: 'frl', parent: Q.fru, pos: [0, -lu - g * 0.25, 0.02] },
      { name: 'blu', parent: Q.body, pos: [legX, -g * 0.1, -hl * 0.95] },
      { name: 'bll', parent: Q.blu, pos: [0, -lu - g * 0.25, -0.03] },
      { name: 'bru', parent: Q.body, pos: [-legX, -g * 0.1, -hl * 0.95] },
      { name: 'brl', parent: Q.bru, pos: [0, -lu - g * 0.25, -0.03] },
    ];
    this.finish(m, bones);
    this.height = s.height + (s.neckUp > 0.5 ? s.neck * 0.5 : 0.05);
    this.radius = Math.max(g * 1.5, s.len * 0.42);
    this.headBone = Q.head;
    this.headOff.set(0, 0, s.head * 0.6);
    if (s.saddle !== undefined) {
      this.seat = new THREE.Object3D();
      this.seat.position.set(0, g * 0.92 + 0.09, -0.06);
      this.rig.bones[Q.body]!.add(this.seat);
    }
  }

  update(dt: number): void {
    this.common(dt);
    const r = this.rig;
    const R = r.rot;
    const O = r.off;
    r.clear();
    const s = this.spec;
    const sp = this.speed;
    const run = smooth(s.run * 0.34, s.run * 0.8, sp);
    const moving = smooth(0.05, 0.7, sp);
    const stride = (this.legU + this.legL) * lerp(1.5, 3.4, run);
    this.phase += (dt * sp * Math.PI * 2) / Math.max(0.3, stride);
    const ph = this.phase + this.seed * 1.7;
    const amp = moving * lerp(0.42, 0.78, run);
    // leg phase offsets: a trot (diagonal pairs) melting into a gallop (pairs fore and aft)
    const offs = [0, lerp(Math.PI, 0.7, run), lerp(Math.PI, Math.PI + 0.3, run), lerp(0, Math.PI + 1.0, run)];
    const legs: [number, number][] = [
      [Q.flu, Q.fll],
      [Q.fru, Q.frl],
      [Q.blu, Q.bll],
      [Q.bru, Q.brl],
    ];
    const air = this.airborne ? 1 : 0;
    legs.forEach(([u, l], i) => {
      const a = ph + offs[i]!;
      const hind = i >= 2;
      let ux = -amp * Math.sin(a) * (hind ? 0.85 : 1);
      let lx = Math.max(0, Math.cos(a)) * amp * (hind ? 1.0 : 1.25);
      if (air) {
        // stretched out in flight
        ux = hind ? 0.9 : -1.1;
        lx = hind ? 0.2 : 0.15;
      }
      R[u * 3] = ux;
      R[l * 3] = hind ? lx * 0.8 : lx;
    });
    // the barrel rocks at a gallop, bobs at a trot
    const rock = Math.sin(ph + 0.6) * 0.1 * run * moving;
    R[Q.body * 3] = rock - air * 0.25;
    O[Q.body * 3 + 1] = (Math.abs(Math.sin(ph)) * 0.035 * moving + Math.sin(this.t * 1.7 + this.seed) * 0.006) * (1 + run) * (this.H / 0.5) * 0.5;
    R[Q.chest * 3] = -rock * 0.6;
    R[Q.body * 3 + 2] = THREE.MathUtils.clamp(-this.turn * 0.06 * run, -0.25, 0.25);
    R[Q.chest * 3 + 1] = THREE.MathUtils.clamp(this.turn * 0.12, -0.35, 0.35);
    // head carriage: reaches forward at speed, looks around at rest
    const idle = 1 - moving;
    R[Q.neck * 3] = run * 0.35 - rock * 0.8 + Math.sin(this.t * 0.6 + this.seed * 3) * 0.05 * idle + this.lookPitch * 0.5;
    R[Q.neck * 3 + 1] = Math.sin(this.t * 0.37 + this.seed * 5) * 0.3 * idle + this.lookYaw * 0.5 + THREE.MathUtils.clamp(this.turn * 0.15, -0.4, 0.4);
    R[Q.head * 3] = -run * 0.2 + Math.sin(this.t * 0.9 + this.seed) * 0.04 + this.lookPitch * 0.5;
    R[Q.head * 3 + 1] = this.lookYaw * 0.5;
    // tail streams out behind at a run
    const wag = Math.sin(this.t * (2 + run * 9) + this.seed) * (0.14 + run * 0.1);
    R[Q.tail1 * 3] = s.tail === 'horse' || s.tail === 'cow' ? -run * 0.9 : -0.2 - run * 0.5;
    R[Q.tail1 * 3 + 1] = wag;
    R[Q.tail2 * 3] = s.tail === 'horse' ? -run * 0.5 : -run * 0.3;
    R[Q.tail2 * 3 + 1] = wag * 1.2;

    // ---- one-shots
    const c = this.curve(dt);
    if (c.name === 'bite') {
      R[Q.body * 3] += c.a * -0.12 + c.s * 0.14;
      O[Q.body * 3 + 2] += -c.a * 0.14 + c.s * 0.3;
      O[Q.body * 3 + 1] -= c.a * 0.06;
      R[Q.neck * 3] += -c.a * 0.5 + c.s * 0.6;
      R[Q.head * 3] += c.a * 0.3 - c.s * 0.5;
      R[Q.flu * 3] += c.a * 0.3;
      R[Q.fru * 3] += c.a * 0.3;
    } else if (c.name === 'claw' || c.name === 'slam' || c.name === 'rear') {
      // rear and strike with the forefeet
      const up = c.a * 0.55 + (c.name === 'rear' ? c.s * 0.5 : 0);
      R[Q.body * 3] += -up + c.s * 0.25;
      O[Q.body * 3 + 1] += up * this.spec.len * 0.3;
      R[Q.blu * 3] += up * 0.9;
      R[Q.bru * 3] += up * 0.9;
      R[Q.flu * 3] += -c.a * 1.1 + c.s * 0.7 + Math.sin(this.t * 22) * 0.2 * c.a;
      R[Q.fru * 3] += -c.a * 0.8 + c.s * 0.9 - Math.sin(this.t * 22) * 0.2 * c.a;
      R[Q.fll * 3] += c.a * 0.9;
      R[Q.frl * 3] += c.a * 0.9;
      R[Q.neck * 3] += up * 0.4;
    } else if (c.name === 'leap') {
      // coil like a spring through the windup
      O[Q.body * 3 + 1] -= c.a * this.H * 0.3;
      R[Q.body * 3] += c.a * 0.16;
      for (const [u, l] of legs) {
        R[u * 3] += c.a * (u >= Q.blu ? -0.6 : 0.5);
        R[l * 3] += c.a * 0.9;
      }
      R[Q.neck * 3] += -c.a * 0.3;
    } else if (c.name === 'roar') {
      R[Q.neck * 3] += -c.a * 0.5 - c.s * 0.3;
      R[Q.head * 3] += -c.a * 0.3;
    }
    // ---- reactions
    R[Q.body * 3] += this.flinchX * 0.6;
    R[Q.neck * 3] -= this.flinchX * 1.2;
    R[Q.body * 3 + 2] += this.flinchX * 0.5;
    if (this.dead) {
      const k = smooth(0, 0.45, this.deadT);
      const fall = k * k;
      R[Q.body * 3 + 2] = (this.seed % 2 ? 1 : -1) * fall * 1.5;
      O[Q.body * 3 + 1] = -fall * (this.H - s.girth * 0.9) + Math.sin(Math.min(1, this.deadT / 0.6) * Math.PI) * 0.06;
      R[Q.body * 3] = 0;
      legs.forEach(([u, l], i) => {
        R[u * 3] = lerp(R[u * 3]!, (i >= 2 ? 0.5 : -0.4) + (i % 2) * 0.2, k);
        R[l * 3] = lerp(R[l * 3]!, 0.5, k);
      });
      R[Q.neck * 3] = lerp(R[Q.neck * 3]!, 0.5, k);
      R[Q.neck * 3 + 1] = 0;
    }
    r.apply();
  }
}

// A rare or elite keeps the len, height and girth of the animal it is drawn from: the hit capsule comes from them.
export const QUADS: Record<string, QuadSpec> = {
  // a coyote: grey-backed and rust-legged so it stands off the sand, all ears and snout, a waist like a greyhound's
  coyote: { len: 0.62, height: 0.62, girth: 0.14, neck: 0.17, neckUp: 0.3, head: 0.21, headW: 0.08, leg: 0.034, ear: 'point', earSize: 1.75, face: 'dog', tail: 'brush', col: 0x8f7450, back: 0x4a4038, belly: 0xdccdb0, dark: 0x241c16, tuck: 0.85, run: 8 },
  ghost_coyote: { len: 0.62, height: 0.62, girth: 0.14, neck: 0.18, neckUp: 0.3, head: 0.22, headW: 0.082, leg: 0.034, ear: 'point', earSize: 1.75, face: 'dog', tail: 'brush', col: 0xd8d4cc, back: 0xa6a3a0, belly: 0xf2efe8, dark: 0x6a6866, tuck: 0.85, eyes: [1.4, 2.4, 3.4], hackles: 0xf2efe8, run: 8 },
  // Old Scratch: black, lean, one eye gone and the other like a coal
  elite_old_scratch: { len: 0.62, height: 0.62, girth: 0.14, neck: 0.19, neckUp: 0.26, head: 0.23, headW: 0.084, leg: 0.034, ear: 'point', earSize: 1.75, face: 'dog', tail: 'brush', col: 0x34302c, back: 0x141210, belly: 0x5a5048, dark: 0x0c0a08, tuck: 1, eyes: [3.6, 0.7, 0.2], hackles: 0x0c0a08, scarred: true, run: 8 },
  // a cougar: long, low and heavy in the shoulder, the head carried level, a tail as long as the body
  cougar: { len: 0.95, height: 0.72, girth: 0.17, neck: 0.18, neckUp: 0.14, head: 0.15, headW: 0.112, leg: 0.052, ear: 'round', earSize: 1.25, face: 'cat', tail: 'long', col: 0xa86c38, back: 0x7e4e28, belly: 0xead9b6, dark: 0x2e1c12, tuck: 0.4, run: 9 },
  painted_cougar: { len: 0.95, height: 0.72, girth: 0.17, neck: 0.18, neckUp: 0.14, head: 0.15, headW: 0.112, leg: 0.052, ear: 'round', earSize: 1.25, face: 'cat', tail: 'long', col: 0x2f2a2a, back: 0x161212, belly: 0x6a5850, dark: 0x0e0a0a, tuck: 0.4, eyes: [3.2, 2.4, 0.5], hackles: 0x8a2f28, run: 9 },
  horse_bay: { len: 1.15, height: 1.52, girth: 0.35, neck: 0.66, neckUp: 0.55, head: 0.5, headW: 0.125, leg: 0.07, ear: 'horse', tail: 'horse', col: 0x6e4226, belly: 0x7a4c2e, dark: 0x1d1512, mane: 0x18120f, saddle: 0x5a3a22, blaze: true, run: 13 },
  horse_palomino: { len: 1.15, height: 1.52, girth: 0.35, neck: 0.66, neckUp: 0.55, head: 0.5, headW: 0.125, leg: 0.07, ear: 'horse', tail: 'horse', col: 0xc9a05c, belly: 0xd4ae6c, dark: 0x8a6a3a, mane: 0xe9dcc0, saddle: 0x4a2a1a, run: 13 },
  horse_black: { len: 1.15, height: 1.55, girth: 0.35, neck: 0.66, neckUp: 0.55, head: 0.5, headW: 0.125, leg: 0.07, ear: 'horse', tail: 'horse', col: 0x231c1a, belly: 0x2a2220, dark: 0x0e0b0a, mane: 0x0c0a09, saddle: 0x3a2618, run: 13 },
  horse_grey: { len: 1.15, height: 1.5, girth: 0.35, neck: 0.66, neckUp: 0.55, head: 0.5, headW: 0.125, leg: 0.07, ear: 'horse', tail: 'horse', col: 0x9a958c, belly: 0xa8a39a, dark: 0x3a3836, mane: 0x4a4744, saddle: 0x5a3a22, blaze: true, run: 13 },
  horse_wild: { len: 1.15, height: 1.5, girth: 0.35, neck: 0.66, neckUp: 0.55, head: 0.5, headW: 0.125, leg: 0.07, ear: 'horse', tail: 'horse', col: 0x8a5a34, belly: 0x94643c, dark: 0x2a1c14, mane: 0x2a1c14, run: 13 },
  longhorn: { len: 1.25, height: 1.3, girth: 0.34, neck: 0.36, neckUp: 0.12, head: 0.38, headW: 0.13, leg: 0.065, ear: 'horn', tail: 'cow', col: 0x8a4e2c, belly: 0xd8ccb4, dark: 0x3a2618, blaze: true, run: 7 },
  longhorn_pale: { len: 1.25, height: 1.3, girth: 0.34, neck: 0.36, neckUp: 0.12, head: 0.38, headW: 0.13, leg: 0.065, ear: 'horn', tail: 'cow', col: 0xcbbda0, belly: 0xe2d8c2, dark: 0x5a4632, run: 7 },
};

// ====================================================================== snakes

const SNAKE_N = 12;

/** A rattlesnake: coiled and still, then very fast. Root is mid-body so the coil sits on its spot. */
export class Snake extends Base {
  /** 0 coiled .. 1 stretched out and travelling. */
  private uncoil = 0;
  private seg: number;
  constructor(
    length = 1.5,
    col: Col = 0xa08a5a,
    seed = 1,
    /** A king among snakes: horned brows, a crest of raised scales, a rattle twice the size. */
    king: Col | null = null,
  ) {
    super();
    this.seed = seed;
    const m = new MeshBuilder();
    const seg = length / SNAKE_N;
    this.seg = seg;
    const r0 = length * 0.04;
    // modelled straight along z, head at +z; bone i sits at z = (N/2 - i) * seg
    const rings = [];
    const dark = shade(col, 0.3);
    const pale = mixCol(col, 0xf0e4c4, 0.5);
    for (let i = 0; i <= SNAKE_N * 2; i++) {
      const k = i / (SNAKE_N * 2);
      const z = length / 2 - k * length;
      const fat = Math.sin(Math.min(1, k * 1.2 + 0.12) * Math.PI) ** 0.5;
      const bi = Math.min(SNAKE_N - 1, Math.floor(i / 2));
      rings.push({ z, y: r0 * 0.8, w: r0 * (0.5 + fat * 0.75), h: r0 * (0.45 + fat * 0.5), col: i % 4 === 0 ? dark : i % 4 === 2 ? pale : col, skin: (i % 2 && bi < SNAKE_N - 1 ? [bi, bi + 1, 0.5] : bi) as Skin });
    }
    rings.reverse();
    zloft(m, rings, 5, 0.5);
    // head: a wedge
    zloft(
      m,
      [
        { z: length / 2 - 0.02, y: r0 * 0.9, w: r0 * 1.1, h: r0 * 0.7, col, skin: 0 },
        { z: length / 2 + r0 * 1.6, y: r0 * 0.85, w: r0 * 1.7, h: r0 * 0.8, col: shade(col, 0.8), skin: 0 },
        { z: length / 2 + r0 * 3.6, y: r0 * 0.7, w: r0 * 0.7, h: r0 * 0.4, col: dark, skin: 0 },
      ],
      5,
      0.5,
    );
    for (const sx of [-1, 1]) m.box(sx * r0 * 1.2, r0 * 1.35, length / 2 + r0 * 2.0, r0 * 0.3, r0 * 0.3, r0 * 0.5, king ? [3.4, 0.8, 0.3] : [2.6, 1.6, 0.2], 0, 0);
    // brow ridges, so the head reads as a viper's from above
    for (const sx of [-1, 1]) m.taper(sx * r0 * 1.15, r0 * 1.6, length / 2 + r0 * 1.7, r0 * 0.5, r0 * 0.3, r0 * 1.3, 0.5, 0.4, shade(col, 0.7), 0, 0);
    // a pale belly line under the chin, and the tongue
    m.box(0, r0 * 0.5, length / 2 + r0 * 3.9, r0 * 0.12, r0 * 0.06, r0 * 0.9, 0x7a1c1c, 0, 0);
    if (king) {
      // horns over the eyes and a crest of raised scales down the neck
      for (const sx of [-1, 1]) {
        m.push().translate(sx * r0 * 1.2, r0 * 1.7, length / 2 + r0 * 1.4).rotate(-0.7, 0, sx * -0.35);
        m.taper(0, r0 * 0.7, 0, r0 * 0.4, r0 * 1.5, r0 * 0.4, 0.1, 0.1, king, 0.5, 0);
        m.pop();
      }
      for (let i = 0; i < 5; i++) {
        const bi = Math.min(SNAKE_N - 1, Math.floor(i * 0.9));
        m.push().translate(0, r0 * 1.6, length / 2 - 0.05 - i * seg * 0.9).rotate(-0.6, 0, 0);
        m.taper(0, r0 * 0.5, 0, r0 * 0.3, r0 * (1.3 - i * 0.15), r0 * 0.8, 0.2, 0.15, king, 0.4, bi);
        m.pop();
      }
    }
    // rattle
    const rs = king ? 1.7 : 1.15;
    for (let i = 0; i < (king ? 6 : 4); i++) m.box(0, r0 * 0.8, -length / 2 - i * r0 * 0.9 * rs, r0 * (1.0 - i * 0.12) * rs, r0 * (1.0 - i * 0.12) * rs, r0 * 0.7 * rs, i % 2 ? 0xbfae84 : 0xd8c9a0, 0.3, SNAKE_N - 1);
    const bones: BoneDef[] = [];
    // chain from the head back; the Rig wants parents first
    for (let i = 0; i < SNAKE_N; i++) bones.push({ name: `s${i}`, parent: i - 1, pos: i === 0 ? [0, 0, length / 2] : [0, 0, -seg] });
    this.finish(m, bones, 0.75);
    this.height = 0.45;
    this.radius = 0.4;
    this.headBone = 0;
    this.headOff.set(0, r0, r0 * 2);
  }

  update(dt: number): void {
    this.common(dt);
    const r = this.rig;
    const R = r.rot;
    const O = r.off;
    r.clear();
    const c = this.curve(dt);
    const want = this.speed > 0.4 || c.s > 0 ? 1 : 0;
    this.uncoil += (want - this.uncoil) * Math.min(1, dt * (want ? 9 : 2.5));
    const u = this.uncoil;
    const coil = 1 - u;
    this.phase += dt * (2 + this.speed * 5);
    // coiled: head reared over a spiral of body; the root (head) is lifted and pulled to the middle
    const rear = coil * (0.3 + c.a * 0.25) ;
    O[1] = rear * 0.9 + (this.dead ? 0 : 0);
    O[2] = -coil * this.seg * 4.2 - c.a * 0.12 + c.s * this.seg * 5;
    R[0] = -coil * 0.25 + c.s * 0.3;
    for (let i = 1; i < SNAKE_N; i++) {
      const k = i / SNAKE_N;
      // the neck drops back to the ground in the first joints
      const pitch = coil * (i === 1 ? -0.75 : i === 2 ? -0.5 : i === 3 ? 0.9 : i === 4 ? 0.6 : 0) * (0.5 + rear);
      const spiral = coil * (i >= 3 ? 0.62 + k * 0.25 : 0.25);
      const wave = u * Math.sin(this.phase - i * 0.9) * 0.42;
      R[i * 3] = pitch;
      R[i * 3 + 1] = spiral + wave + this.flinchX * 0.4;
    }
    // rattle shivers when it is about to strike
    R[(SNAKE_N - 1) * 3] = -coil * 1.1;
    R[(SNAKE_N - 1) * 3 + 1] += Math.sin(this.t * 60) * 0.3 * Math.max(c.a, coil * 0.15);
    if (this.dead) {
      const k = smooth(0, 0.4, this.deadT);
      for (let i = 0; i < SNAKE_N; i++) {
        R[i * 3] *= 1 - k;
        R[i * 3 + 2] = k * 0.5;
      }
      O[1] *= 1 - k;
    }
    r.apply();
  }
}

// ====================================================================== wyrms

export interface WyrmSpec {
  /** Body radius and the length that stands out of the ground. */
  radius: number;
  length: number;
  col: Col;
  plate: Col;
  maw: Col;
  /** Silver crystals along the back (the deep ones, and the Queen). */
  crystals?: Col;
  gloss?: number;
  /** A crown of swept-back horns behind the jaws: this many, this long (in head radii). Rares, elites, Old Thunder. */
  horns?: number;
  hornLen?: number;
  hornCol?: Col;
  /** Eyes: a pair of lit pits each side of the head. */
  eyes?: Col;
}

const WYRM_N = 9;

/**
 * A dust wyrm: a plated column that bursts out of the ground, arcs over and
 * bites down. Bone 0 is the hole; the chain climbs from it.
 */
export class Wyrm extends Base {
  private seg: number;
  /** Lean toward where it is travelling / who it is watching, radians. */
  lean = 0.5;
  private sunkNow = 1;

  constructor(
    readonly spec: WyrmSpec,
    seed = 1,
  ) {
    super();
    this.seed = seed;
    const s = spec;
    const m = new MeshBuilder();
    const seg = s.length / (WYRM_N - 1);
    this.seg = seg;
    const gl = s.gloss ?? 0.15;
    // the column: plated rings, each segment a little barrel
    const rings = [];
    for (let i = 0; i < WYRM_N - 1; i++) {
      const k = i / (WYRM_N - 1);
      const rad = s.radius * (1.0 - k * 0.3);
      const y0 = i * seg;
      const b = i + 1; // bone that owns this segment
      rings.push({ p: [0, y0, 0] as [number, number, number], rx: rad * 0.86, rz: rad * 0.86, col: shade(s.col, 0.7), gloss: gl, skin: [Math.max(1, b - 1), b, 0.5] as Skin });
      rings.push({ p: [0, y0 + seg * 0.3, 0] as [number, number, number], rx: rad * 1.08, rz: rad * 1.08, col: s.plate, gloss: gl, skin: b as Skin });
      rings.push({ p: [0, y0 + seg * 0.8, 0] as [number, number, number], rx: rad * 1.0, rz: rad * 1.0, col: s.col, gloss: gl, skin: b as Skin });
    }
    // sink a skirt of body below the hole so nothing shows when it leans
    m.loft(
      [
        { p: [0, -s.length * 0.4, 0], rx: s.radius * 0.8, rz: s.radius * 0.8, col: shade(s.col, 0.5), skin: 1 },
        { p: [0, 0, 0], rx: s.radius * 0.9, rz: s.radius * 0.9, col: shade(s.col, 0.6), skin: 1 },
      ],
      8,
      false,
      false,
    );
    m.loft(rings, 8, false, false, 0.5);
    // belly: a pale strip down the front
    for (let i = 1; i < WYRM_N - 1; i++) {
      const rad = s.radius * (1.0 - (i / (WYRM_N - 1)) * 0.3);
      // belly scutes: broad shingles that overlap downward, not tiles
      m.taper(0, i * seg + seg * 0.5, rad * 0.97, rad * 1.25, seg * 0.86, rad * 0.26, 0.62, 0.5, mixCol(s.col, 0xe8d8b8, i % 2 ? 0.42 : 0.5), gl, i + 1);
    }
    // back spines / crystals
    for (let i = 1; i < WYRM_N - 1; i++) {
      const rad = s.radius * (1.0 - (i / (WYRM_N - 1)) * 0.3);
      const c: Col = s.crystals ?? shade(s.plate, 0.6);
      m.push().translate(0, i * seg + seg * 0.4, -rad * 0.95).rotate(-0.9, 0, 0);
      m.taper(0, rad * 0.4, 0, rad * 0.45, rad * (s.crystals ? 1.5 : 0.9), rad * 0.3, 0.1, 0.1, c, s.crystals ? 0.9 : 0.2, i + 1);
      m.pop();
      if (s.crystals && i % 2) {
        for (const sx of [-1, 1]) {
          m.push().translate(sx * rad * 0.8, i * seg + seg * 0.5, -rad * 0.4).rotate(-0.5, 0, sx * -0.9);
          m.taper(0, rad * 0.35, 0, rad * 0.3, rad * 1.0, rad * 0.26, 0.1, 0.1, c, 0.9, i + 1);
          m.pop();
        }
      }
    }
    // the head: a blunt cap that splits into four toothed petals
    const H = WYRM_N - 1;
    const hy = (WYRM_N - 1) * seg;
    const hr = s.radius * 0.74;
    m.loft(
      [
        { p: [0, hy - seg * 0.2, 0], rx: hr * 1.0, rz: hr * 1.0, col: s.col, gloss: gl, skin: H },
        { p: [0, hy + hr * 0.5, 0], rx: hr * 1.16, rz: hr * 1.16, col: s.plate, gloss: gl, skin: H },
        { p: [0, hy + hr * 1.1, 0], rx: hr * 0.95, rz: hr * 0.95, col: s.maw, gloss: 0.3, skin: H },
      ],
      8,
      false,
      true,
      0.5,
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      m.push().translate(Math.cos(a) * hr * 0.7, hy + hr * 1.0, Math.sin(a) * hr * 0.7).rotate(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      m.taper(0, hr * 0.7, 0, hr * 0.9, hr * 1.5, hr * 0.5, 0.15, 0.3, s.plate, gl, H);
      // teeth
      m.taper(-Math.cos(a) * hr * 0.2, hr * 1.2, -Math.sin(a) * hr * 0.2, hr * 0.22, hr * 0.55, hr * 0.22, 0.05, 0.05, 0xe8dcc0, 0.6, H);
      m.pop();
    }
    // a glow down the gullet
    m.blob(0, hy + hr * 1.0, 0, hr * 0.5, hr * 0.3, hr * 0.5, 6, 2, s.crystals ? [1.6, 2.2, 3.4] : [3.2, 1.0, 0.3], 0, H);
    // a heavy brow plate over the front of the head, and under it the eye pits
    m.push().translate(0, hy + hr * 0.35, hr * 0.98).rotate(0.25, 0, 0);
    m.taper(0, 0, 0, hr * 1.5, hr * 0.5, hr * 0.5, 0.7, 0.6, shade(s.plate, 0.85), gl, H);
    m.pop();
    for (const sx of [-1, 1]) m.box(sx * hr * 0.72, hy + hr * 0.02, hr * 0.86, hr * 0.26, hr * 0.14, hr * 0.14, s.eyes ?? [3.0, 1.5, 0.3], 0, H);
    if (s.horns) {
      // swept back and up from the collar, longest at the back
      const hl = s.hornLen ?? 1.6;
      const hc: Col = s.hornCol ?? 0xd8ccb0;
      for (let i = 0; i < s.horns; i++) {
        const a = Math.PI * (1.5 + ((i + 0.5) / s.horns - 0.5) * 1.5);
        const back = Math.abs(Math.sin(a));
        const len = hr * hl * (0.55 + back * 0.45);
        m.push().translate(Math.cos(a) * hr * 1.05, hy + hr * 0.2, Math.sin(a) * hr * 1.05).rotate(Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0);
        m.taper(0, len * 0.5, 0, hr * 0.34, len, hr * 0.34, 0.08, 0.08, hc, 0.5, H);
        m.pop();
      }
    }
    // the broken ground around the hole
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.2;
      const d = s.radius * (1.25 + (i % 3) * 0.2);
      m.push().translate(Math.cos(a) * d, 0, Math.sin(a) * d).rotate(Math.sin(a) * 0.7, a, -Math.cos(a) * 0.7);
      m.taper(0, s.radius * 0.2, 0, s.radius * 0.8, s.radius * (0.5 + (i % 3) * 0.25), s.radius * 0.5, 0.4, 0.5, i % 2 ? 0x9a5a3a : 0x7a4630, 0, 0);
      m.pop();
    }
    const bones: BoneDef[] = [{ name: 'hole', parent: -1, pos: [0, 0, 0] }];
    for (let i = 1; i < WYRM_N; i++) bones.push({ name: `w${i}`, parent: i - 1, pos: i === 1 ? [0, 0, 0] : [0, seg, 0] });
    this.finish(m, bones, 0.72);
    this.height = s.length * 0.82;
    this.radius = s.radius * 1.25;
    this.headBone = WYRM_N - 1;
    this.headOff.set(0, seg * 0.6, 0);
    this.sunk = 1;
  }

  update(dt: number): void {
    this.common(dt);
    const r = this.rig;
    const R = r.rot;
    const O = r.off;
    r.clear();
    const s = this.spec;
    // rise and sink: fast out, slower in
    this.sunkNow += (this.sunk - this.sunkNow) * Math.min(1, dt * (this.sunk < this.sunkNow ? 9 : 3.2));
    const c = this.curve(dt);
    const sway = Math.sin(this.t * 1.3 + this.seed) * 0.05;
    const swayZ = Math.sin(this.t * 0.9 + this.seed * 2.1) * 0.06;
    // arc: gentle S when watching, a full hook on the strike
    let bend = 0.03 + this.lean * 0.07;
    let top = 0.15 + this.lean * 0.1;
    if (c.name === 'bite' || c.name === 'slam') {
      bend += -c.a * 0.2 + c.s * 0.26;
      top += -c.a * 0.3 + c.s * 0.34;
    } else if (c.name === 'spit' || c.name === 'roar') {
      bend += -c.a * 0.12;
      top += -c.a * 0.34 + c.s * 0.2;
    }
    for (let i = 1; i < WYRM_N; i++) {
      const k = i / (WYRM_N - 1);
      R[i * 3] = lerp(bend, top, k) + sway * (1 - k) + this.flinchX * 0.25 * k;
      R[i * 3 + 2] = swayZ * (0.4 + k) + Math.sin(this.t * 2.1 + i * 0.8 + this.seed) * 0.03;
      R[i * 3 + 1] = THREE.MathUtils.clamp(this.turn * 0.05, -0.2, 0.2);
    }
    if (c.name === 'tail') {
      // lay over and scythe around the hole
      const sweep = c.s > 0 ? (1 - c.s) * Math.PI * 2 : 0;
      R[3 + 1] += sweep;
      for (let i = 1; i < 4; i++) R[i * 3] += (c.a + (c.s > 0 ? 1 : 0)) * 0.3;
    }
    O[3 + 1] = -this.sunkNow * (s.length * 1.25) + (this.dead ? 0 : Math.sin(this.t * 1.1 + this.seed) * s.radius * 0.06);
    R[3] += this.sunkNow * 0.2;
    if (this.dead) {
      const k = smooth(0, 0.9, this.deadT);
      for (let i = 1; i < WYRM_N; i++) {
        R[i * 3] = lerp(R[i * 3]!, i < 3 ? 0.5 : 0.16, k);
        R[i * 3 + 2] = lerp(R[i * 3 + 2]!, 0.1, k);
      }
    }
    r.apply();
  }
}

export const WYRMS: Record<string, WyrmSpec> = {
  wyrmling: { radius: 0.3, length: 2.6, col: 0xb07a4a, plate: 0x8a5632, maw: 0x6a1c14 },
  albino_wyrmling: { radius: 0.3, length: 2.6, col: 0xe2d6c0, plate: 0xbfae94, maw: 0x8a2a24, horns: 3, hornLen: 1.2, hornCol: 0xa8483a, eyes: [3.4, 0.6, 0.4] },
  dust_wyrm: { radius: 0.34, length: 3.2, col: 0xa8663a, plate: 0x7a4426, maw: 0x5a1410 },
  red_wyrm: { radius: 0.34, length: 3.2, col: 0x9a2a1c, plate: 0x5a1410, maw: 0x2a0806, horns: 4, hornLen: 1.5, hornCol: 0x1c1210 },
  canyon_wyrm: { radius: 0.34, length: 3.4, col: 0x8a6a52, plate: 0x5a4636, maw: 0x5a1410 },
  river_wyrm: { radius: 0.34, length: 3.4, col: 0x4a6a62, plate: 0x2f4a44, maw: 0x5a1410, horns: 4, hornLen: 1.5, hornCol: 0xc8d8c8, eyes: [1.0, 3.0, 2.2] },
  tunnel_wyrm: { radius: 0.34, length: 3.2, col: 0x6a6470, plate: 0x45404c, maw: 0x3a1420, crystals: 0xb8c4d8 },
  blind_wyrm: { radius: 0.34, length: 3.2, col: 0xbcb4b0, plate: 0x8f8884, maw: 0x3a1420, crystals: 0xd8e4f4, horns: 5, hornLen: 1.3, hornCol: 0xd8e4f4, eyes: 0x8f8884 },
  silverback_wyrm: { radius: 0.32, length: 3.2, col: 0x5a5a66, plate: 0xa8b0bc, maw: 0x2a1420, crystals: 0xdfe8f4, gloss: 0.7 },
  mirror_wyrm: { radius: 0.32, length: 3.2, col: 0x9aa4b4, plate: 0xdfe6f0, maw: 0x2a1420, crystals: [2.2, 2.6, 3.2], gloss: 0.9, horns: 5, hornLen: 1.7, hornCol: [2.2, 2.6, 3.2], eyes: [1.6, 2.4, 3.6] },
  // the Widowmaker: a silverback gone black, its crystals blood red
  elite_widowmaker: { radius: 0.32, length: 3.2, col: 0x2a2630, plate: 0x4a4654, maw: 0x5a1010, crystals: [3.4, 0.5, 0.3], gloss: 0.7, horns: 6, hornLen: 2.0, hornCol: [3.4, 0.5, 0.3], eyes: [3.6, 0.6, 0.3] },
  // Old Thunder: storm-dark, crowned with a rack of horns the colour of old bone, lightning in the spines
  boss_old_thunder: { radius: 0.34, length: 3.4, col: 0x4a3a34, plate: 0x2a2220, maw: 0x7a1c10, crystals: [3.0, 1.6, 0.4], horns: 7, hornLen: 2.4, hornCol: 0xe0d4b4, eyes: [3.4, 2.4, 0.6] },
  boss_silver_queen: { radius: 0.36, length: 3.6, col: 0x70788a, plate: 0xd0d8e6, maw: 0x2a1028, crystals: [2.0, 2.6, 3.6], gloss: 0.85, horns: 8, hornLen: 1.5, hornCol: [2.0, 2.6, 3.6], eyes: [2.6, 1.2, 3.6] },
};

// ====================================================================== flyers

const F = { body: 0, head: 1, wl1: 2, wl2: 3, wr1: 4, wr2: 5, tail: 6 };

export class Flyer extends Base {
  constructor(
    readonly kind: 'vulture' | 'bat',
    col: Col,
    seed = 1,
    /** Rares: eyes that burn. */
    eyes: Col | null = null,
  ) {
    super();
    this.seed = seed;
    const m = new MeshBuilder();
    const bat = kind === 'bat';
    const span = bat ? 0.55 : 1.15; // half span
    const bl = bat ? 0.2 : 0.5;
    const br = bat ? 0.07 : 0.15;
    const dark = shade(col, 0.55);
    zloft(
      m,
      [
        { z: -bl * 0.55, y: 0, w: br * 0.4, h: br * 0.4, col: dark, skin: F.body },
        { z: -bl * 0.1, y: 0, w: br, h: br * 0.9, col, skin: F.body },
        { z: bl * 0.35, y: 0.01, w: br * 0.9, h: br * 0.85, col, skin: F.body },
        { z: bl * 0.55, y: 0.03, w: br * 0.5, h: br * 0.5, col: bat ? col : 0xe8e0d0, skin: F.body },
      ],
      6,
      0.5,
    );
    if (bat) {
      m.blob(0, 0.04, bl * 0.62, br * 0.75, br * 0.7, br * 0.8, 5, 2, col, 0, F.head);
      for (const sx of [-1, 1]) {
        m.taper(sx * br * 0.5, br * 1.2, bl * 0.6, br * 0.6, br * 1.3, br * 0.15, 0.1, 0.5, dark, 0, F.head);
        m.box(sx * br * 0.3, 0.05, bl * 0.62 + br * 0.7, eyes ? 0.02 : 0.012, eyes ? 0.02 : 0.012, 0.012, eyes ?? [3, 0.6, 0.3], 0, F.head);
      }
    } else {
      // a bare red neck and a hooked beak
      m.rod([0, 0.03, bl * 0.5], [0, 0.07, bl * 0.82], br * 0.3, br * 0.26, 5, 0xa0483a, 0, F.head);
      m.blob(0, 0.08, bl * 0.9, br * 0.42, br * 0.4, br * 0.5, 5, 2, 0xa0483a, 0, F.head);
      m.taper(0, 0.05, bl * 0.9 + br * 0.62, br * 0.24, br * 0.3, br * 0.6, 0.3, 0.2, 0xd8c690, 0.4, F.head);
      for (const sx of [-1, 1]) m.box(sx * br * 0.36, 0.11, bl * 0.95, 0.012, eyes ? 0.03 : 0.022, eyes ? 0.03 : 0.022, eyes ?? 0x100c0a, eyes ? 0 : 0.9, F.head);
      // ruff
      m.cyl(0, 0, 0, 0, 0, 0, 3, col, 0, F.body);
      m.blob(0, 0.03, bl * 0.5, br * 0.7, br * 0.6, br * 0.3, 6, 2, 0xe8e0d0, 0, F.body);
    }
    // wings: an inner and an outer panel each side, feathered trailing edge
    for (const sx of [-1, 1]) {
      const b1 = sx > 0 ? F.wl1 : F.wr1;
      const b2 = sx > 0 ? F.wl2 : F.wr2;
      const x0 = sx * br * 0.6;
      const x1 = sx * span * 0.5;
      const x2 = sx * span;
      const chord = bat ? bl * 1.5 : bl * 0.95;
      m.poly(
        [
          [x0, 0.02, bl * 0.3],
          [x1, 0.03, bl * 0.42],
          [x1, 0.02, bl * 0.42 - chord],
          [x0, 0.01, bl * 0.3 - chord * 0.8],
        ],
        col,
        0,
        b1,
        true,
      );
      m.poly(
        [
          [x1, 0.03, bl * 0.42],
          [x2, 0.03, bl * 0.2],
          [x2 * 0.96, 0.02, bl * 0.2 - chord * 0.5],
          [x1, 0.02, bl * 0.42 - chord],
        ],
        dark,
        0,
        b2,
        true,
      );
      if (bat) {
        m.rod([x0, 0.03, bl * 0.3], [x1, 0.04, bl * 0.42], 0.012, 0.01, 3, dark, 0, b1);
        m.rod([x1, 0.04, bl * 0.42], [x2, 0.04, bl * 0.2], 0.01, 0.004, 3, dark, 0, b2);
      } else {
        // primaries: fingers at the tip
        for (let i = 0; i < 4; i++) {
          m.poly(
            [
              [x2 * (0.8 + i * 0.05), 0.03, bl * 0.25 - i * 0.07],
              [x2 * (1.12 - i * 0.02), 0.03, bl * 0.1 - i * 0.14],
              [x2 * (0.82 + i * 0.04), 0.02, bl * 0.12 - i * 0.1],
            ],
            shade(col, 0.4),
            0,
            b2,
            true,
          );
        }
      }
    }
    if (!bat) {
      m.poly(
        [
          [-br * 0.3, 0, -bl * 0.5],
          [br * 0.3, 0, -bl * 0.5],
          [br * 0.9, 0, -bl * 1.0],
          [-br * 0.9, 0, -bl * 1.0],
        ],
        dark,
        0,
        F.tail,
        true,
      );
    }
    const bones: BoneDef[] = [
      { name: 'body', parent: -1, pos: [0, 0, 0] },
      { name: 'head', parent: 0, pos: [0, 0.03, bl * 0.5] },
      { name: 'wl1', parent: 0, pos: [br * 0.6, 0.02, 0] },
      { name: 'wl2', parent: F.wl1, pos: [span * 0.5 - br * 0.6, 0, 0] },
      { name: 'wr1', parent: 0, pos: [-br * 0.6, 0.02, 0] },
      { name: 'wr2', parent: F.wr1, pos: [-(span * 0.5 - br * 0.6), 0, 0] },
      { name: 'tail', parent: 0, pos: [0, 0, -bl * 0.5] },
    ];
    this.finish(m, bones, 0.7);
    this.height = bat ? 0.4 : 0.7;
    this.radius = bat ? 0.4 : 0.6;
    this.headBone = F.head;
    this.headOff.set(0, 0.05, bl * 0.4);
  }

  update(dt: number): void {
    this.common(dt);
    const r = this.rig;
    const R = r.rot;
    const O = r.off;
    r.clear();
    const bat = this.kind === 'bat';
    const c = this.curve(dt);
    const glide = bat ? 0 : smooth(4, 9, this.speed) * (c.name ? 0 : 1);
    const rate = bat ? 17 : lerp(7.5, 2.2, glide);
    this.phase += dt * rate;
    const a = this.phase + this.seed * 2.3;
    const amp = bat ? 0.95 : lerp(0.75, 0.14, glide);
    const flap = Math.sin(a) * amp + (bat ? 0 : 0.12);
    const tip = Math.sin(a - 0.9) * amp * 0.9;
    // +z roll raises the left side
    R[F.wl1 * 3 + 2] = flap;
    R[F.wl2 * 3 + 2] = tip;
    R[F.wr1 * 3 + 2] = -flap;
    R[F.wr2 * 3 + 2] = -tip;
    O[F.body * 3 + 1] = -Math.sin(a) * (bat ? 0.05 : 0.07 * (1 - glide));
    R[F.body * 3 + 2] = THREE.MathUtils.clamp(-this.turn * 0.35, -0.7, 0.7);
    R[F.body * 3] = 0.08;
    R[F.head * 3] = 0.3;
    R[F.tail * 3] = Math.sin(a + 1) * 0.1;
    if (c.name === 'swoop' || c.name === 'bite' || c.name === 'claw') {
      // fold and dive, then flare
      const fold = c.a;
      R[F.body * 3] += fold * 0.7 - c.s * 0.6;
      R[F.wl1 * 3 + 2] = lerp(R[F.wl1 * 3 + 2]!, 0.5, fold);
      R[F.wr1 * 3 + 2] = lerp(R[F.wr1 * 3 + 2]!, -0.5, fold);
      R[F.wl2 * 3 + 2] = lerp(R[F.wl2 * 3 + 2]!, -1.3, fold);
      R[F.wr2 * 3 + 2] = lerp(R[F.wr2 * 3 + 2]!, 1.3, fold);
      R[F.head * 3] += fold * 0.3;
    }
    R[F.body * 3] += this.flinchX * 1.2;
    R[F.body * 3 + 2] += this.flinchX * 0.9;
    if (this.dead) {
      const k = smooth(0, 0.3, this.deadT);
      R[F.wl1 * 3 + 2] = lerp(R[F.wl1 * 3 + 2]!, 1.2, k);
      R[F.wr1 * 3 + 2] = lerp(R[F.wr1 * 3 + 2]!, -0.4, k);
      R[F.wl2 * 3 + 2] = k * -0.9;
      R[F.wr2 * 3 + 2] = k * 0.5;
      R[F.body * 3 + 2] = this.deadT * 5 * (1 - smooth(0.6, 1.4, this.deadT));
    }
    r.apply();
  }
}

// ====================================================================== crawlers

export interface CrawlerSpec {
  /** Body length (without tail or claws). */
  len: number;
  col: Col;
  dark: Col;
  crystals?: Col;
  gloss?: number;
}

const LEGS = 8;
const C = { body: 0, leg0: 1, clawL: 9, clawR: 10, tail0: 11 };
const TAIL_N = 5;

export class Crawler extends Base {
  constructor(
    readonly spec: CrawlerSpec,
    seed = 1,
  ) {
    super();
    this.seed = seed;
    const s = spec;
    const L = s.len;
    const m = new MeshBuilder();
    const gl = s.gloss ?? 0.45;
    const by = L * 0.2;
    // carapace: overlapping plates
    zloft(
      m,
      [
        { z: -L * 0.5, y: by, w: L * 0.14, h: L * 0.08, col: s.dark, skin: C.body, gloss: gl },
        { z: -L * 0.3, y: by + L * 0.02, w: L * 0.25, h: L * 0.13, col: s.col, skin: C.body, gloss: gl },
        { z: 0, y: by + L * 0.04, w: L * 0.3, h: L * 0.15, col: s.col, skin: C.body, gloss: gl },
        { z: L * 0.3, y: by + L * 0.02, w: L * 0.27, h: L * 0.13, col: shade(s.col, 0.85), skin: C.body, gloss: gl },
        { z: L * 0.5, y: by, w: L * 0.18, h: L * 0.08, col: s.dark, skin: C.body, gloss: gl },
      ],
      6,
      0.5,
    );
    for (let i = 0; i < 4; i++) m.box(0, by + L * 0.17, -L * 0.3 + i * L * 0.2, L * 0.5 - Math.abs(i - 1.5) * L * 0.06, L * 0.03, L * 0.05, s.dark, gl, C.body);
    for (const sx of [-1, 1]) m.box(sx * L * 0.08, by + L * 0.1, L * 0.5, L * 0.03, L * 0.03, L * 0.03, s.crystals ? [1.4, 2.2, 3.4] : [3.2, 0.5, 0.2], 0, C.body);
    if (s.crystals) {
      for (let i = 0; i < 5; i++) {
        m.push().translate((i % 2 ? 1 : -1) * L * 0.1, by + L * 0.16, -L * 0.3 + i * L * 0.15).rotate(-0.3 + (i % 3) * 0.2, 0, (i % 2 ? -1 : 1) * 0.4);
        m.taper(0, L * 0.12, 0, L * 0.09, L * (0.2 + (i % 3) * 0.08), L * 0.08, 0.1, 0.1, s.crystals, 0.95, C.body);
        m.pop();
      }
    }
    // legs: knee up, foot down
    const bones: BoneDef[] = [{ name: 'body', parent: -1, pos: [0, 0, 0] }];
    for (let i = 0; i < LEGS; i++) {
      const sx = i % 2 ? -1 : 1;
      const row = Math.floor(i / 2);
      const z = L * 0.26 - row * L * 0.17;
      const x0 = sx * L * 0.24;
      const fan = (row - 1.5) * -0.5; // legs splay fore and aft
      const kx = x0 + sx * L * 0.34 * Math.cos(fan);
      const kz = z + L * 0.34 * Math.sin(-fan);
      const fx = x0 + sx * L * 0.74 * Math.cos(fan);
      const fz = z + L * 0.74 * Math.sin(-fan);
      m.rod([x0, by, z], [kx, by + L * 0.26, kz], L * 0.055, L * 0.044, 4, s.dark, gl, C.leg0 + i);
      m.rod([kx, by + L * 0.26, kz], [fx, 0, fz], L * 0.046, L * 0.014, 4, s.col, gl, C.leg0 + i);
      // a knuckle at the knee
      m.blob(kx, by + L * 0.26, kz, L * 0.05, L * 0.05, L * 0.05, 4, 2, shade(s.col, 0.8), gl, C.leg0 + i);
      bones.push({ name: `leg${i}`, parent: 0, pos: [x0, by, z] });
    }
    // claws
    for (const sx of [-1, 1]) {
      const b = sx > 0 ? C.clawL : C.clawR;
      const sh: [number, number, number] = [sx * L * 0.2, by, L * 0.42];
      const el: [number, number, number] = [sx * L * 0.42, by + L * 0.04, L * 0.7];
      const hand: [number, number, number] = [sx * L * 0.3, by + L * 0.02, L * 0.98];
      m.rod(sh, el, L * 0.045, L * 0.04, 5, s.dark, gl, b);
      m.rod(el, hand, L * 0.05, L * 0.085, 5, s.col, gl, b);
      m.taper(hand[0] + sx * L * 0.03, hand[1], hand[2] + L * 0.12, L * 0.06, L * 0.06, L * 0.26, 0.2, 0.2, s.col, gl, b);
      m.taper(hand[0] - sx * L * 0.05, hand[1], hand[2] + L * 0.1, L * 0.04, L * 0.045, L * 0.22, 0.2, 0.2, s.dark, gl, b);
      bones.push({ name: sx > 0 ? 'clawL' : 'clawR', parent: 0, pos: sh });
    }
    // tail: segments arching up and over, a hooked sting at the end
    const ts = L * 0.2;
    for (let i = 0; i < TAIL_N; i++) {
      const y = by + i * ts;
      const b = C.tail0 + i;
      if (i < TAIL_N - 1) {
        m.blob(0, y + ts * 0.5, -L * 0.5, L * (0.075 - i * 0.008), ts * 0.56, L * (0.075 - i * 0.008), 5, 2, i % 2 ? s.col : s.dark, gl, b);
      } else {
        m.blob(0, y + ts * 0.4, -L * 0.5, L * 0.07, ts * 0.5, L * 0.07, 5, 2, s.crystals ?? 0x8a2a1a, gl, b);
        m.push().translate(0, y + ts * 0.8, -L * 0.5).rotate(0.9, 0, 0);
        m.taper(0, L * 0.1, 0, L * 0.05, L * 0.24, L * 0.05, 0.05, 0.05, 0x1c1410, 0.8, b);
        m.pop();
      }
      bones.push({ name: `tail${i}`, parent: i === 0 ? 0 : b - 1, pos: i === 0 ? [0, by, -L * 0.5] : [0, ts, 0] });
    }
    this.finish(m, bones, 0.72);
    this.height = L * 0.75;
    this.radius = L * 0.55;
    this.headBone = C.body;
    this.headOff.set(0, by, L * 0.6);
  }

  update(dt: number): void {
    this.common(dt);
    const r = this.rig;
    const R = r.rot;
    const O = r.off;
    r.clear();
    const L = this.spec.len;
    const moving = smooth(0.1, 1.2, this.speed);
    this.phase += dt * (3 + this.speed * 6.5);
    const ph = this.phase + this.seed;
    for (let i = 0; i < LEGS; i++) {
      // alternating tetrapod: neighbours out of step
      const a = ph + ((i + Math.floor(i / 2)) % 2) * Math.PI;
      const sx = i % 2 ? -1 : 1;
      R[(C.leg0 + i) * 3 + 1] = Math.sin(a) * 0.38 * moving * sx;
      R[(C.leg0 + i) * 3 + 2] = Math.max(0, Math.cos(a)) * 0.3 * moving * sx + Math.sin(this.t * 2 + i) * 0.015;
    }
    O[1] = Math.sin(ph * 2) * L * 0.012 * moving + Math.sin(this.t * 1.6 + this.seed) * L * 0.012;
    R[2] = Math.sin(ph) * 0.04 * moving;
    R[1] = THREE.MathUtils.clamp(this.turn * 0.04, -0.2, 0.2);
    const c = this.curve(dt);
    // tail: carried in a hook over the back
    const curl = 0.5 + Math.sin(this.t * 1.2 + this.seed) * 0.04;
    for (let i = 0; i < TAIL_N; i++) {
      let x = i === 0 ? -0.5 : curl;
      if (c.name === 'sting') x += i === 0 ? -c.a * 0.3 + c.s * 0.9 : -c.a * 0.22 + c.s * 0.32;
      R[(C.tail0 + i) * 3] = x;
      R[(C.tail0 + i) * 3 + 2] = Math.sin(this.t * 1.7 + i * 0.6) * 0.04;
    }
    // claws: held open and wide, snap shut on the strike
    let open = 0.25 + Math.sin(this.t * 1.1 + this.seed) * 0.06;
    let reach = 0;
    if (c.name === 'claw' || c.name === 'bite') {
      open += c.a * 0.5 - c.s * 0.75;
      reach = -c.a * 0.12 + c.s * 0.22;
    }
    R[C.clawL * 3 + 1] = open;
    R[C.clawR * 3 + 1] = -open;
    R[C.clawL * 3] = -c.a * 0.3;
    R[C.clawR * 3] = -c.a * 0.3;
    O[2] = reach * L;
    if (c.name === 'leap') O[1] -= c.a * L * 0.14;
    if (c.name === 'sting') R[0] += c.a * -0.12 + c.s * 0.2;
    R[0] += this.flinchX * 0.6;
    O[1] += Math.abs(this.flinchX) * L * 0.1;
    if (this.dead) {
      const k = smooth(0, 0.5, this.deadT);
      // on its back, legs curling in
      R[2] = k * Math.PI;
      O[1] = Math.sin(Math.min(1, this.deadT / 0.5) * Math.PI) * L * 0.5 + k * L * 0.42;
      for (let i = 0; i < LEGS; i++) R[(C.leg0 + i) * 3 + 2] = (i % 2 ? 1 : -1) * k * 0.9;
      for (let i = 0; i < TAIL_N; i++) R[(C.tail0 + i) * 3] = lerp(R[(C.tail0 + i) * 3]!, 0.1, k);
    }
    r.apply();
  }
}

export const CRAWLERS: Record<string, CrawlerSpec> = {
  scorpion: { len: 0.9, col: 0x9a6a2a, dark: 0x5a3a16 },
  emperor_scorpion: { len: 0.9, col: 0x2a2420, dark: 0x100c0a, gloss: 0.7 },
  lode_crawler: { len: 1.0, col: 0x5a5a66, dark: 0x34343e, crystals: 0xc8d4e4, gloss: 0.6 },
  gilded_crawler: { len: 1.0, col: 0xb8893a, dark: 0x6a4a1a, crystals: [3.2, 2.4, 0.8], gloss: 0.8 },
  deep_crawler: { len: 1.05, col: 0x3a3a48, dark: 0x1c1c26, crystals: [1.6, 2.2, 3.2], gloss: 0.7 },
  queensguard_crawler: { len: 1.05, col: 0xb0b8c8, dark: 0x6a7080, crystals: [2.2, 2.8, 3.6], gloss: 0.9 },
};

// ====================================================================== factory

/** Build the body for an enemy look key (non-humanoid). Returns null if the key is not a creature. */
export function buildCreature(look: string, seed = 1): Creature | null {
  if (QUADS[look]) return new Quadruped(QUADS[look]!, seed);
  if (look === 'rattler') return new Snake(2.0, 0x94783e, seed);
  if (look === 'diamondback_king') return new Snake(2.3, 0x8a6a3a, seed, 0x2a1c12);
  if (look === 'elite_grandfather_rattler') return new Snake(2.6, 0xd0c4a4, seed, 0x7a2a1c);
  if (WYRMS[look]) return new Wyrm(WYRMS[look]!, seed);
  if (look === 'vulture') return new Flyer('vulture', 0x3a302a, seed);
  if (look === 'bone_picker') return new Flyer('vulture', 0xcfc6b4, seed, [3.4, 0.7, 0.3]);
  if (look === 'cave_bat') return new Flyer('bat', 0x4a3a44, seed);
  if (look === 'ghost_bat') return new Flyer('bat', 0xd4d0dc, seed, [1.4, 2.4, 3.6]);
  if (CRAWLERS[look]) return new Crawler(CRAWLERS[look]!, seed);
  return null;
}
