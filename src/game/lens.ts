// Plants and the camera (rules in src/world/lens-logic.ts). Every plant the
// world draws, of every kind, instanced or modelled into the ground's cells,
// is a cylinder the camera's arm stops short of. A plant the drifter stands
// in, or one the lens still ends in, fades out while it is there, so his own
// juniper never fills the picture; only instances can fade (a cell is drawn
// whole), and the arm keeps the lens out of the rest.
import * as THREE from 'three';
import { atmo } from '../render/atmosphere';
import { makeLit } from '../render/lit';
import type { Dresser } from '../world/dress';
import { atOnce, type Slices } from '../world/slices';
import { BUILT_PLANTS, fitShape, holdAt, inShape, placeShape, PLANT_KIND, ShapeGrid, sweepShape, type LensShape } from '../world/lens-logic';

interface Ref {
  mesh: THREE.InstancedMesh;
  index: number;
}

interface Fade {
  ref: Ref;
  alpha: number;
  saved: Float32Array;
  proxy: THREE.InstancedMesh;
  mat: THREE.ShaderMaterial;
  pool: THREE.ShaderMaterial[];
}

const isBuilt = (r: Ref | undefined) => !r;
const _m = new THREE.Matrix4();
const _col = new THREE.Color();
const ZERO = new Float32Array(16);

/**
 * A plant this near the lens fades, metres: the arm no longer stops at one, so
 * the lens may come up to a crown or into it, and it must be gone by then.
 */
const LENS_PAD = 0.9;
/** How near the line from the lens to him a plant may come before it fades, metres. */
const ACROSS_PAD = 0.4;
/** Seconds to fade out and back in. */
const OUT_S = 0.16;
/**
 * Plants lower than this, metres, are not the lens's business. (Sage and bunch
 * grass to the knee are: none holds the arm, but one at the lens filled the
 * bottom of a phone's picture, and they fade there like the rest.)
 */
const LOW = 0.45;
const IN_S = 0.45;

export class PlantLens {
  readonly grid = new ShapeGrid<Ref>(8);
  private fades = new Map<number, Fade>();
  private pools = new Map<THREE.Material, THREE.ShaderMaterial[]>();
  private mats: Map<THREE.Material, () => THREE.ShaderMaterial>;
  private want = new Set<number>();
  private tmp: number[] = [];
  /** How many plants are shapes (instanced, built into cells). */
  readonly counts = { instanced: 0, built: 0 };

  constructor(
    private world: THREE.Object3D,
    dresser: Dresser,
    /** Its plants are still to be counted, by `counting` (game/late-world.ts). */
    later = false,
  ) {
    const tint = (m: THREE.ShaderMaterial, from: THREE.Material) => {
      const u = (from as THREE.ShaderMaterial).uniforms?.uTint?.value as THREE.Color | undefined;
      if (u) m.uniforms.uTint!.value.copy(u);
      return m;
    };
    // a see-through copy of each of the dresser's plant materials, made as they were
    this.mats = new Map<THREE.Material, () => THREE.ShaderMaterial>([
      [dresser.leafMat, () => tint(makeLit({ wind: 0.035, wrap: 0.35, rim: 0.3, side: THREE.DoubleSide, transparent: true }), dresser.leafMat)],
      [dresser.grassMat, () => tint(makeLit({ wind: 0.5, wrap: 0.35, rim: 0.3, side: THREE.DoubleSide, transparent: true }), dresser.grassMat)],
      [dresser.stiffMat, () => tint(makeLit({ wind: 0.006, wrap: 0.3, rim: 0.3, transparent: true }), dresser.stiffMat)],
      [dresser.propMat, () => tint(makeLit({ rim: 0.25, transparent: true }), dresser.propMat)],
    ]);
    if (!later) atOnce(this.counting());
  }

  /** Note every plant there is, a batch at a time. */
  *counting(): Slices<void> {
    for (const s of BUILT_PLANTS) this.grid.add(s);
    this.counts.built = BUILT_PLANTS.length;
    const fits = new Map<THREE.BufferGeometry, LensShape | null>();
    const seen = new Set<string>();
    const all: THREE.InstancedMesh[] = [];
    this.world.traverse((o) => void ((o as THREE.InstancedMesh).isInstancedMesh && all.push(o as THREE.InstancedMesh)));
    for (const im of all) {
      const cost = String(im.userData.cost ?? '');
      if (!cost.startsWith('kind:') || !PLANT_KIND.test(cost.slice(5))) continue;
      // (a made plant is known by its near shape, whichever level it is drawn at: world/dress.ts)
      const geo = (im.geometry.userData.near as THREE.BufferGeometry | undefined) ?? im.geometry;
      let fit = fits.get(geo);
      if (fit === undefined) {
        const p = geo.attributes.position;
        fits.set(geo, (fit = p ? fitShape(p.array) : null));
      }
      // (a tuft lower than this is never in the way: the lens looks over it)
      if (!fit || fit.hi < LOW) continue;
      const a = im.instanceMatrix.array;
      for (let i = 0; i < im.count; i++) {
        const s = placeShape(fit, a.subarray(i * 16, i * 16 + 16));
        // (a far block holds the same instances again: the first, the near piece, is the one drawn near)
        const key = `${cost}:${Math.round(s.x * 20)},${Math.round(s.z * 20)},${Math.round(s.lo * 20)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        this.grid.add(s, { mesh: im, index: i });
        this.counts.instanced++;
      }
      yield;
    }
  }

  /**
   * How far a ball of radius `rad` goes from `o` along `d` (unit) before a
   * plant holds it, up to `len` (lens-logic.ts `holdAt`). Only a plant built
   * into the cells holds it: one that can fade fades out of the way instead
   * (`update`). Held by every yucca and juniper it passed, the arm pumped in
   * and out across open country.
   */
  sweep(o: THREE.Vector3, d: THREE.Vector3, len: number, rad: number): number {
    const built = this.grid.sweep(o.x, o.y, o.z, d.x, d.y, d.z, len, rad, isBuilt);
    return holdAt(len, built, len);
  }

  /**
   * Fade what stands round the lens or between it and the drifter (`a` his
   * hips, `b` his head): a plant the lens is in, one he is in, and one across
   * the line from the lens to him. Others come back.
   */
  update(dt: number, lens: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, on = true): void {
    const want = this.want;
    want.clear();
    // what is built into the ground's cells cannot be faded here (a cell is one draw): the material
    // is told where the lens and his chest are, and leaves out the timbers on the line between them
    atmo.uLensAt.value.set(lens.x, lens.y, lens.z, on ? 1 : 0);
    atmo.uLensTo.value.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    if (on) {
      const g = this.grid;
      const x0 = Math.min(lens.x, a.x, b.x) - 1.0;
      const z0 = Math.min(lens.z, a.z, b.z) - 1.0;
      const x1 = Math.max(lens.x, a.x, b.x) + 1.0;
      const z1 = Math.max(lens.z, a.z, b.z) + 1.0;
      for (const i of g.near(x0, z0, x1, z1, this.tmp)) {
        if (!g.refs[i]) continue;
        const s = g.shapes[i]!;
        if (inShape(s, lens.x, lens.y, lens.z, LENS_PAD) || inShape(s, b.x, b.y, b.z, 0.15) || this.across(s, lens, a) || this.across(s, lens, b)) want.add(i);
      }
    }
    for (const i of want) if (!this.fades.has(i)) this.start(i);
    for (const [i, f] of this.fades) {
      const goal = want.has(i) ? 0 : 1;
      const rate = dt / (goal < f.alpha ? OUT_S : IN_S);
      f.alpha = goal < f.alpha ? Math.max(goal, f.alpha - rate) : Math.min(goal, f.alpha + rate);
      f.mat.uniforms.uOpacity!.value = f.alpha;
      f.proxy.visible = f.alpha > 0.01;
      if (f.alpha >= 1) this.stop(i, f);
    }
  }

  /** Does the line from the lens to `p` pass through the plant (the lens itself outside it)? */
  private across(s: LensShape, lens: THREE.Vector3, p: THREE.Vector3): boolean {
    const dx = p.x - lens.x;
    const dy = p.y - lens.y;
    const dz = p.z - lens.z;
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-3) return false;
    // (a hand either side of the line too: a trunk beside it stands across a narrow phone picture)
    return sweepShape(s, lens.x, lens.y, lens.z, dx / l, dy / l, dz / l, l, ACROSS_PAD) < l - 0.05;
  }

  private start(i: number): void {
    const ref = this.grid.refs[i]!;
    const im = ref.mesh;
    const make = this.mats.get(im.material as THREE.Material);
    if (!make) return;
    let pool = this.pools.get(im.material as THREE.Material);
    if (!pool) this.pools.set(im.material as THREE.Material, (pool = []));
    const mat = pool.pop() ?? make();
    const proxy = new THREE.InstancedMesh(im.geometry, mat, 1);
    const arr = im.instanceMatrix.array as Float32Array;
    const saved = arr.slice(ref.index * 16, ref.index * 16 + 16);
    proxy.setMatrixAt(0, _m.fromArray(saved));
    if (im.instanceColor) {
      const c = im.instanceColor.array;
      proxy.setColorAt(0, _col.setRGB(c[ref.index * 3]!, c[ref.index * 3 + 1]!, c[ref.index * 3 + 2]!));
    }
    proxy.layers.mask = im.layers.mask;
    proxy.frustumCulled = false;
    proxy.renderOrder = 1;
    this.world.add(proxy);
    // the instance itself folds to nothing while its see-through copy stands in for it
    arr.set(ZERO, ref.index * 16);
    im.instanceMatrix.needsUpdate = true;
    mat.uniforms.uOpacity!.value = 1;
    this.fades.set(i, { ref, alpha: 1, saved, proxy, mat, pool });
  }

  private stop(i: number, f: Fade): void {
    const im = f.ref.mesh;
    (im.instanceMatrix.array as Float32Array).set(f.saved, f.ref.index * 16);
    im.instanceMatrix.needsUpdate = true;
    this.world.remove(f.proxy);
    f.proxy.dispose();
    f.pool.push(f.mat);
    this.fades.delete(i);
  }

  /** One see-through copy of each kind of plant, not shown, for their programs to be made ahead of the first (samples.ts). */
  *samples(): Generator<THREE.Object3D> {
    const done = new Set<THREE.Material>();
    for (const ref of this.grid.refs) {
      if (!ref) continue;
      const im = ref.mesh;
      const m = im.material as THREE.Material;
      const make = this.mats.get(m);
      if (!make || done.has(m)) continue;
      done.add(m);
      const mat = make();
      this.pools.set(m, [mat]);
      const one = new THREE.InstancedMesh(im.geometry, mat, 1);
      if (im.instanceColor) one.setColorAt(0, _col.setRGB(1, 1, 1));
      yield one;
    }
  }

  /** How many plants are fading or faded now. */
  get fading(): number {
    return this.fades.size;
  }
}
