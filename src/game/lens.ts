// Plants and the camera (rules in src/world/lens-logic.ts). Every plant the
// world draws, of every kind, instanced or modelled into the ground's cells,
// is a cylinder the camera's arm stops short of. A plant the drifter stands
// in, or one the lens still ends in, fades out while it is there, so his own
// juniper never fills the picture; only instances can fade (a cell is drawn
// whole), and the arm keeps the lens out of the rest.
import * as THREE from 'three';
import { makeLit } from '../render/lit';
import type { Dresser } from '../world/dress';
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
const canFade = (r: Ref | undefined) => !!r;
const _m = new THREE.Matrix4();
const _col = new THREE.Color();
const ZERO = new Float32Array(16);

/** Seconds to fade out and back in. */
const OUT_S = 0.16;
/** Plants lower than this, metres, are not the arm's business. */
const LOW = 0.9;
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
  ) {
    const tint = (m: THREE.ShaderMaterial, from: THREE.Material) => {
      const u = (from as THREE.ShaderMaterial).uniforms?.uTint?.value as THREE.Color | undefined;
      if (u) m.uniforms.uTint!.value.copy(u);
      return m;
    };
    // a see-through copy of each of the dresser's plant materials, made as they were
    this.mats = new Map<THREE.Material, () => THREE.ShaderMaterial>([
      [dresser.leafMat, () => tint(makeLit({ wind: 0.035, wrap: 0.35, rim: 0.3, side: THREE.DoubleSide, transparent: true }), dresser.leafMat)],
      [dresser.stiffMat, () => tint(makeLit({ wind: 0.006, wrap: 0.3, rim: 0.3, transparent: true }), dresser.stiffMat)],
      [dresser.propMat, () => tint(makeLit({ rim: 0.25, transparent: true }), dresser.propMat)],
    ]);
    for (const s of BUILT_PLANTS) this.grid.add(s);
    this.counts.built = BUILT_PLANTS.length;
    const fits = new Map<THREE.BufferGeometry, LensShape | null>();
    const seen = new Set<string>();
    world.traverse((o) => {
      const im = o as THREE.InstancedMesh;
      if (!im.isInstancedMesh) return;
      const cost = String(im.userData.cost ?? '');
      if (!cost.startsWith('kind:') || !PLANT_KIND.test(cost.slice(5))) return;
      let fit = fits.get(im.geometry);
      if (fit === undefined) {
        const p = im.geometry.attributes.position;
        fits.set(im.geometry, (fit = p ? fitShape(p.array) : null));
      }
      // (what is lower than a knee, sage and bunch grass, never reaches the arm: the lens looks over it)
      if (!fit || fit.hi < LOW) return;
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
    });
  }

  /**
   * How far a ball of radius `rad` goes from `o` along `d` (unit) before a
   * plant holds it, up to `len` (lens-logic.ts `holdAt`).
   */
  sweep(o: THREE.Vector3, d: THREE.Vector3, len: number, rad: number): number {
    const built = this.grid.sweep(o.x, o.y, o.z, d.x, d.y, d.z, len, rad, isBuilt);
    const fades = this.grid.sweep(o.x, o.y, o.z, d.x, d.y, d.z, len, rad, canFade);
    return holdAt(len, built, fades);
  }

  /**
   * Fade what stands round the lens or between it and the drifter (`a` his
   * hips, `b` his head): a plant the lens is in, one he is in, and one across
   * the line from the lens to him. Others come back.
   */
  update(dt: number, lens: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, on = true): void {
    const want = this.want;
    want.clear();
    if (on) {
      const g = this.grid;
      const x0 = Math.min(lens.x, a.x, b.x) - 0.5;
      const z0 = Math.min(lens.z, a.z, b.z) - 0.5;
      const x1 = Math.max(lens.x, a.x, b.x) + 0.5;
      const z1 = Math.max(lens.z, a.z, b.z) + 0.5;
      for (const i of g.near(x0, z0, x1, z1, this.tmp)) {
        if (!g.refs[i]) continue;
        const s = g.shapes[i]!;
        if (inShape(s, lens.x, lens.y, lens.z, 0.35) || inShape(s, b.x, b.y, b.z, 0.15) || this.across(s, lens, a) || this.across(s, lens, b)) want.add(i);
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
    return sweepShape(s, lens.x, lens.y, lens.z, dx / l, dy / l, dz / l, l, 0) < l - 0.05;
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

  /** How many plants are fading or faded now. */
  get fading(): number {
    return this.fades.size;
  }
}
