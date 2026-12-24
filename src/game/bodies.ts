// People and the camera. Townsfolk, named folk, riders on the roads and foes
// on their feet do not hold the camera's arm off: a passer-by at his back
// pumped the eye into the drifter's collar. Instead whoever stands at the lens,
// or across the line from the lens to him, fades out of the way and comes
// back once clear (rules in camera-logic.ts `bodyAlpha`). The dead are left
// alone: their own going is someone else's.

import * as THREE from 'three';
import { bodyAlpha, eyeAlpha, segDist, segSegDist } from './camera-logic';
import { foeAlpha } from './fightview-logic';
import type { Game } from './game';
import { thinLit } from '../render/lit';

/** Someone who can stand in the way: the body's root, its own materials, its feet and its height. */
interface Who {
  root: THREE.Object3D;
  mats: readonly THREE.Material[];
  x: number;
  y: number;
  z: number;
  h: number;
  r: number;
  /** Who can lean in: where the head is. */
  body: { head(out: THREE.Vector3): THREE.Vector3 } | null;
  /** A foe who shoots at the drifter now: he is to be seen, whoever the fight is with. */
  shoots: boolean;
}

/** The foes that do their harm from a way off. */
const FAR_OFF: ReadonlySet<string> = new Set(['gunner', 'thrower', 'rider', 'boss']);

interface Faded {
  who: Who;
  alpha: number;
  seen: boolean;
  hidden: boolean;
  see: boolean;
  /** Meshes drawn with a material not the body's own (a shared gun): out of the picture while faint. */
  others: THREE.Object3D[];
}

type Mat = THREE.Material & { uniforms?: { uOpacity?: { value: number } } };

/** Seconds to fade out, and to come back. */
const OUT_S = 0.14;
const IN_S = 0.4;
/** Only bodies this near the lens are asked about, metres. */
const NEAR = 9;

/** A steer of the ordinary size: from its middle to its tail and to its nose, half as thick as it is with its legs, and what a lens keeps off it, metres. */
const BEAST = { tail: 0.75, nose: 1.3, r: 0.6, lens: 0.4 } as const;
/** Half a hat brim. */
const HAT = 0.3;

const vacant = new THREE.Object3D();
const empty: readonly THREE.Material[] = [];
const _v = new THREE.Vector3();
const _p: number[] = [0, 0, 0, 0, 0, 0];
const _q: number[] = [0, 0, 0, 0, 0, 0];

const ones = new WeakMap<Mat, Mat[]>();
/** A material as a list of one, the same list each time. */
const one = (m: Mat): Mat[] => {
  let l = ones.get(m);
  if (!l) ones.set(m, (l = [m]));
  return l;
};

export class BodyLens {
  private faded = new Map<THREE.Object3D, Faded>();
  private list: Who[] = [];
  private frame = 0;

  constructor(private g: Game) {}

  private gathered = -1;
  private readonly from = new THREE.Vector3(Infinity, 0, 0);
  /** Rows to fill again. */
  private readonly rows: Who[] = [];
  private row(root: THREE.Object3D, mats: Mat[], p: { x: number; y: number; z: number }, h: number, r: number, body: Who['body'] = null, shoots = false): void {
    const w = this.rows.pop() ?? { root, mats, x: 0, y: 0, z: 0, h, r, body, shoots };
    w.body = body;
    w.shoots = shoots;
    w.root = root;
    w.mats = mats;
    w.x = p.x;
    w.y = p.y;
    w.z = p.z;
    w.h = h;
    w.r = r;
    this.list.push(w);
  }

  /** Everyone standing who could come between: built bodies near the lens. */
  private gather(lens: THREE.Vector3): Who[] {
    const g = this.g;
    const out = this.list;
    // (asked for each point of a shot, each frame: once will do for one frame and one place)
    if (this.gathered === g.frames && this.from.distanceToSquared(lens) < 0.25) return out;
    this.gathered = g.frames;
    this.from.copy(lens);
    // A row left over from a crowded fight can sit in the pool for hours.
    for (const w of out) {
      w.root = vacant;
      w.mats = empty;
      w.body = null;
      this.rows.push(w);
    }
    out.length = 0;
    const near = (x: number, z: number) => Math.abs(x - lens.x) < NEAR && Math.abs(z - lens.z) < NEAR;
    const rpg = g.rpg;
    if (rpg) {
      for (const a of rpg.npcs.list) {
        const h = a.human;
        if (!h || !h.root.visible || !h.root.parent || !near(a.pos.x, a.pos.z)) continue;
        this.row(h.root, one(h.material), a.pos, 1.85 * h.root.scale.y, 0.3);
      }
      for (const f of (rpg.town?.folk ?? [])) {
        const h = f.human;
        if (!h || !f.out || !h.root.visible || !h.root.parent || !near(f.pos.x, f.pos.z)) continue;
        this.row(h.root, one(h.material), f.pos, 1.85 * h.root.scale.y, 0.3);
      }
      for (const d of (rpg.town?.drifters ?? [])) {
        const h = d.human;
        const root = d.root ?? h?.root;
        if (!h || !root || !d.shown || !root.visible || !root.parent || !near(d.pos.x, d.pos.z)) continue;
        this.row(root, one(h.material), d.pos, d.steed ? 2.7 : 1.85, d.steed ? 0.6 : 0.3);
      }
    }
    for (const m of g.mobs?.list ?? []) {
      if (m.dead || m.burrowed || !near(m.wpos.x, m.wpos.z)) continue;
      const root = m.body.root;
      if (!root.visible || !root.parent) continue;
      this.row(root, m.body.materials, m.wpos, Math.max(0.6, m.height), Math.max(0.25, m.radius), m.body, m.aggro && FAR_OFF.has(m.def?.brain));
    }
    return out;
  }

  /** Does somebody stand across the line from `eye` to `p`, who is neither the one at `p` nor the drifter? (For set shots: on the arm they fade.) */
  between(eye: { x: number; y: number; z: number }, p: { x: number; y: number; z: number }, hero: { x: number; y: number; z: number }): boolean {
    _p[0] = eye.x;
    _p[1] = eye.y;
    _p[2] = eye.z;
    _p[3] = p.x;
    _p[4] = p.y;
    _p[5] = p.z;
    _v.set(eye.x, eye.y, eye.z);
    for (const w of this.gather(_v)) {
      if (Math.hypot(w.x - p.x, w.z - p.z) < w.r + 0.35 || Math.hypot(w.x - hero.x, w.z - hero.z) < 0.2) continue;
      _q[0] = _q[3] = w.x;
      _q[2] = _q[5] = w.z;
      _q[1] = w.y;
      _q[4] = w.y + w.h;
      if (segSegDist(_p, _q) < w.r) return true;
    }
    return false;
  }

  /**
   * Does an animal stand across the line from `eye` to `p`, or is the lens in one? (For set shots, which step round it:
   * Walt's thanks were spoken over the flank of a steer. The herd is one mesh, so none of them can fade by itself.)
   */
  beasts(eye: { x: number; y: number; z: number }, p: { x: number; y: number; z: number }): boolean {
    for (const s of this.g.world?.dresser?.stock ?? []) if (this.across(eye, p, s.x, s.y + (s.pose === 'lie' ? 0.45 : 0.95) * s.scale, s.z, s.yaw, s.scale)) return true;
    const h = this.g.horse;
    return !!h?.present && !h.mounted && this.across(eye, p, h.pos.x, h.pos.y + 1.15, h.pos.z, h.yaw, 1.05);
  }

  /** Four legs and a long back: from the tail to the nose `k` times a steer, `BEAST` thick. */
  private across(eye: { x: number; y: number; z: number }, p: { x: number; y: number; z: number }, x: number, y: number, z: number, yaw: number, k: number): boolean {
    if (Math.abs(x - eye.x) > NEAR || Math.abs(z - eye.z) > NEAR) return false;
    const s = Math.sin(yaw) * k;
    const c = Math.cos(yaw) * k;
    _q[0] = x - s * BEAST.tail;
    _q[2] = z - c * BEAST.tail;
    _q[3] = x + s * BEAST.nose;
    _q[5] = z + c * BEAST.nose;
    _q[1] = _q[4] = y;
    if (segDist(eye.x, eye.y, eye.z, _q[0], y, _q[2], _q[3], y, _q[5]) < BEAST.r * k + BEAST.lens) return true;
    _p[0] = eye.x;
    _p[1] = eye.y;
    _p[2] = eye.z;
    _p[3] = p.x;
    _p[4] = p.y;
    _p[5] = p.z;
    return segSegDist(_p, _q) < BEAST.r * k;
  }

  /** Where the foe the fight is with stands, or null (set by the rig each frame). */
  fight: { x: number; z: number } | null = null;

  private veiled = false;

  /** Keep the people's colliders, and the world's undrawn edge walls, out of the camera's arm (physics.ts `people`, `veils`). */
  private passPeople(): void {
    const ph = this.g.physics;
    if (!this.veiled) {
      // (the edge walls stand hundreds of metres high: nothing drawn is a box that tall; asked again
      // until the world has built them)
      ph.world.forEachCollider((c) => {
        const he = (c.shape as { halfExtents?: { y: number } }).halfExtents;
        if (he && he.y > 100) ph.veils.add(c.handle);
      });
      this.veiled = ph.veils.size > 0;
    }
    const rpg = this.g.rpg;
    if (!rpg) return;
    const set = ph.people;
    set.clear();
    for (const a of rpg.npcs.list) {
      const c = (a as unknown as { collider: { handle: number } | null }).collider;
      if (c) set.add(c.handle);
    }
  }

  /**
   * Fade whoever is at the lens or across the line from it to the drifter
   * (`a` his hips, `b` his head): `how` 'arm'. `'off'` fades nobody: a shot laid by hand. From his own `'eye'`, whoever is
   * up against it goes faint (camera-logic.ts `eyeAlpha`).
   * Only what is between the lens and him: whoever stands further off than he does is whole, and so is a foe who is
   * shooting at him. In a set shot `keep` are the points it is of: whoever stands at one is the picture and never fades.
   */
  update(dt: number, lens: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, how: 'arm' | 'eye' | 'off', keep: readonly { x: number; y: number; z: number }[] | null): void {
    if (this.frame++ % 30 === 0) this.passPeople();
    for (const f of this.faded.values()) f.seen = false;
    if (how === 'eye') {
      for (const w of this.gather(lens)) {
        let near = segDist(lens.x, lens.y, lens.z, w.x, w.y + w.r, w.z, w.x, w.y + w.h - w.r, w.z) - w.r;
        // (a blow leans his head and his hat in past where he stands)
        if (w.body && near < 2.5) near = Math.min(near, w.body.head(_v).distanceTo(lens) - HAT);
        this.toward(w, eyeAlpha(near), dt);
      }
    } else if (how === 'arm') {
      // the line from the lens to his chest
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const cz = (a.z + b.z) / 2;
      const him = Math.hypot(lens.x - cx, lens.y - cy, lens.z - cz);
      _p[0] = lens.x;
      _p[1] = lens.y;
      _p[2] = lens.z;
      _p[3] = cx;
      _p[4] = cy;
      _p[5] = cz;
      for (const w of this.gather(lens)) {
        if (keep?.some((k) => Math.hypot(w.x - k.x, w.z - k.z) < w.r + 0.4)) continue;
        if (Math.hypot(lens.x - w.x, lens.y - (w.y + Math.min(1.1, w.h * 0.6)), lens.z - w.z) >= him) continue;
        const surf = segDist(lens.x, lens.y, lens.z, w.x, w.y + w.r, w.z, w.x, w.y + w.h - w.r, w.z) - w.r;
        _q[0] = w.x;
        _q[1] = w.y + 0.2;
        _q[2] = w.z;
        _q[3] = w.x;
        _q[4] = w.y + w.h;
        _q[5] = w.z;
        // (not one he stands against: someone at his elbow is beside him in the picture, not in front)
        const toHim = Math.hypot(w.x - cx, w.z - cz);
        const across = toHim > w.r + 0.45 && segSegDist(_p, _q) < w.r + 0.12;
        // (whom he is fighting is the picture: the arm goes round him, he does not go to a ghost)
        const f = this.fight;
        const alpha = w.shoots || (f && Math.abs(w.x - f.x) + Math.abs(w.z - f.z) < 0.05) ? foeAlpha(surf) : bodyAlpha(surf, across);
        this.toward(w, alpha, dt);
      }
    }
    for (const [root, f] of this.faded) {
      if (!f.seen) f.alpha = Math.min(1, f.alpha + dt / IN_S);
      this.show(f);
      if (f.alpha >= 1) {
        this.show(f, true);
        this.faded.delete(root);
      }
    }
  }

  /** Ease one body toward how much of it is to be seen. */
  private toward(w: Who, want: number, dt: number): void {
    let f = this.faded.get(w.root);
    if (want >= 1 && !f) return;
    if (!f) {
      // (its own copy: the row is filled again next frame, with someone else)
      f = { who: { ...w }, alpha: 1, seen: true, hidden: false, see: false, others: [] };
      w.root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if ((o as THREE.Mesh).isMesh && m && !w.mats.includes(m)) f!.others.push(o);
      });
      this.faded.set(w.root, f);
    }
    f.seen = true;
    const rate = dt / (want < f.alpha ? OUT_S : IN_S);
    f.alpha = want < f.alpha ? Math.max(want, f.alpha - rate) : Math.min(want, f.alpha + rate);
  }

  /** Somebody who should have stood here all along: he comes out of nothing into the picture in `IN_S`. */
  comes(m: { body: { root: THREE.Object3D; materials: readonly THREE.Material[] }; wpos: { x: number; y: number; z: number }; height: number; radius: number }): void {
    this.toward({ root: m.body.root, mats: m.body.materials, x: m.wpos.x, y: m.wpos.y, z: m.wpos.z, h: m.height, r: m.radius, body: null, shoots: false }, 0, OUT_S);
    this.show(this.faded.get(m.body.root)!);
  }

  private show(f: Faded, done = false): void {
    const a = done ? 1 : f.alpha;
    const hide = a < 0.04;
    if (hide !== f.hidden) {
      f.hidden = hide;
      f.who.root.traverse((o) => {
        if (hide) o.layers.disable(0);
        else o.layers.enable(0);
      });
    }
    // what is not the body's own (a gun from a shared rack) goes while the body is faint
    const faint = a < 0.6;
    for (const o of f.others) {
      if (faint) o.layers.disable(0);
      else if (!hide) o.layers.enable(0);
    }
    const see = !hide && a < 0.98;
    if (see !== f.see) {
      f.see = see;
      for (const m of f.who.mats as Mat[]) {
        if (!m.uniforms?.uOpacity) continue;
        thinLit(m, see);
      }
    }
    for (const m of f.who.mats as Mat[]) if (m.uniforms?.uOpacity) m.uniforms.uOpacity.value = see ? a : 1;
  }

  /** How many people are faded now. */
  get fading(): number {
    return this.faded.size;
  }
}
