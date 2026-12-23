// What is drawn, for rays. The camera used to trust colliders, and a tent's
// canvas stands a hand outside its box: the lens stood in the cloth. This
// casts rays at the triangles themselves, only those in cells near the lens:
// each mesh is cut once into clumps of a few dozen triangles with a box round
// each, so a ray meets a handful of them. Nothing is copied but the boxes.
import * as THREE from 'three';
import { PLANT_KIND } from '../world/lens-logic';

/** Triangles to a clump (they are laid down object by object, so a clump is a small thing or part of one). */
const CLUMP = 32;

interface Drawn {
  mesh: THREE.Mesh;
  pos: Float32Array;
  index: ArrayLike<number> | null;
  tris: number;
  /** Clump boxes, six numbers each; made the first time the lens comes near. */
  boxes: Float32Array | null;
  /** The whole mesh, in its own space. */
  centre: THREE.Vector3;
  radius: number;
  double: boolean;
  /** It moves (a train car): its place is read each time. */
  moves: boolean;
}

const _inv = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _o = new THREE.Vector3();
const _c = new THREE.Vector3();
const IDENTITY = new THREE.Matrix4();

/** Built things a camera can be too near to: not plants (they fade), nor what lies about on the ground. */
export function built(m: THREE.Mesh): boolean {
  const kind = String(m.userData.cost ?? '').replace(/^kind:/, '');
  // (the packs' own mesh is rewritten as the camera moves; a still twin of it stands in, props/field.ts)
  if (m.userData.twin) return true;
  return !!m.geometry.attributes.grain && !m.userData.rewritten && !PLANT_KIND.test(kind) && !/^(grass|stones|pebbles|tie|skull)/.test(kind);
}

/** Did a ray cast up to `far` meet nothing? (32-bit numbers hold `far` a hair short half the time.) */
export function clear(hit: number, far: number): boolean {
  return hit >= Math.fround(far);
}

export class DrawnNear {
  private list: Drawn[] = [];
  /** Rays being cast, in the mesh's own space: direction, and the nearest hit so far. */
  private dir = new Float32Array(3 * 64);
  private best = new Float32Array(64);
  /** Where they set out, in the mesh's space (kept in an array: a number with a fraction handed from function to function is a thing thrown away, and this ran to 48 KB a frame in town). */
  private from = new Float64Array(3);
  /** Triangles looked at by the last cast (for the cost). */
  looked = 0;

  /** Every mesh under `root` that `want` takes. */
  add(root: THREE.Object3D, want: (m: THREE.Mesh) => boolean, moves = false): void {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !want(mesh)) return;
      const g = mesh.geometry;
      const p = g.attributes.position as THREE.BufferAttribute | undefined;
      if (!p || !(p.array instanceof Float32Array) || (p as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material;
      this.list.push({
        mesh,
        pos: p.array,
        index: g.index ? g.index.array : null,
        tris: (g.index ? g.index.count : p.count) / 3,
        boxes: null,
        centre: g.boundingSphere!.center,
        radius: g.boundingSphere!.radius,
        double: mat.side === THREE.DoubleSide,
        moves,
      });
    });
  }

  get meshes(): number {
    return this.list.length;
  }

  private cut(d: Drawn): Float32Array {
    const n = Math.ceil(d.tris / CLUMP);
    const b = new Float32Array(n * 6);
    const p = d.pos;
    for (let c = 0; c < n; c++) {
      let x0 = Infinity;
      let y0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      let z1 = -Infinity;
      const to = Math.min(d.tris, (c + 1) * CLUMP) * 3;
      for (let i = c * CLUMP * 3; i < to; i++) {
        const v = (d.index ? d.index[i]! : i) * 3;
        const x = p[v]!;
        const y = p[v + 1]!;
        const z = p[v + 2]!;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
      }
      b.set([x0, y0, z0, x1, y1, z1], c * 6);
    }
    return (d.boxes = b);
  }

  /**
   * How far each ray goes before it meets something drawn: `n` rays from `eye`
   * along `dirs` (unit, three numbers each), up to `far`. Written to `out`;
   * a ray that met nothing reads `far` as `out` can hold it: ask `clear`.
   */
  cast(eye: THREE.Vector3, dirs: ArrayLike<number>, n: number, far: number, out: Float32Array): void {
    if (n > this.best.length) {
      this.dir = new Float32Array(3 * n);
      this.best = new Float32Array(n);
    }
    for (let i = 0; i < n; i++) out[i] = far;
    this.looked = 0;
    for (const d of this.list) {
      const m = d.mesh;
      if (!shown(m)) continue;
      if (d.moves) m.updateWorldMatrix(true, false);
      const im = m as THREE.InstancedMesh;
      if (im.isInstancedMesh) {
        const a = im.instanceMatrix.array;
        for (let i = 0; i < im.count; i++) {
          const k = i * 16;
          // (near enough by its own origin, before anything is worked out)
          const dx = a[k + 12]! - eye.x;
          const dy = a[k + 13]! - eye.y;
          const dz = a[k + 14]! - eye.z;
          const r = far + d.radius * 3 + 4;
          if (dx * dx + dy * dy + dz * dz > r * r) continue;
          _m.fromArray(a, k).premultiply(m.matrixWorld);
          this.castAt(d, _m, eye, dirs, n, out);
        }
      } else this.castAt(d, m.matrixWorld, eye, dirs, n, out);
    }
  }

  private castAt(d: Drawn, at: THREE.Matrix4, eye: THREE.Vector3, dirs: ArrayLike<number>, n: number, out: Float32Array): void {
    const e = at.elements;
    // (even scale: the builders use no other)
    const scale = Math.sqrt(e[0]! * e[0]! + e[1]! * e[1]! + e[2]! * e[2]!) || 1;
    let far = 0;
    for (let i = 0; i < n; i++) if (out[i]! > far) far = out[i]!;
    _c.copy(d.centre).applyMatrix4(at);
    if (_c.distanceTo(eye) > d.radius * scale + far) return;
    const q = this.dir;
    const best = this.best;
    if (at.equals(IDENTITY)) {
      _o.copy(eye);
      for (let i = 0; i < n * 3; i++) q[i] = dirs[i]!;
    } else {
      _inv.copy(at).invert();
      _o.copy(eye).applyMatrix4(_inv);
      const v = _inv.elements;
      for (let i = 0; i < n; i++) {
        const x = dirs[i * 3]!;
        const y = dirs[i * 3 + 1]!;
        const z = dirs[i * 3 + 2]!;
        q[i * 3] = (v[0]! * x + v[4]! * y + v[8]! * z) * scale;
        q[i * 3 + 1] = (v[1]! * x + v[5]! * y + v[9]! * z) * scale;
        q[i * 3 + 2] = (v[2]! * x + v[6]! * y + v[10]! * z) * scale;
      }
    }
    for (let i = 0; i < n; i++) best[i] = out[i]! / scale;
    const reach = far / scale;
    const b = d.boxes ?? this.cut(d);
    const clumps = b.length / 6;
    const ox = _o.x;
    const oy = _o.y;
    const oz = _o.z;
    this.from[0] = ox;
    this.from[1] = oy;
    this.from[2] = oz;
    for (let c = 0; c < clumps; c++) {
      const k = c * 6;
      // the clump's box against the ball of everything the rays can reach
      const dx = Math.max(b[k]! - ox, 0, ox - b[k + 3]!);
      const dy = Math.max(b[k + 1]! - oy, 0, oy - b[k + 4]!);
      const dz = Math.max(b[k + 2]! - oz, 0, oz - b[k + 5]!);
      if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
      // and against each ray
      for (let i = 0; i < n; i++) {
        if (this.hitsBox(i, b, k)) this.clump(d, c, i);
      }
    }
    for (let i = 0; i < n; i++) out[i] = Math.min(out[i]!, best[i]! * scale);
  }

  /** Ray `i` against the triangles of clump `c` (Moller and Trumbore; a face turned away is not drawn). */
  private clump(d: Drawn, c: number, i: number): void {
    const ox = this.from[0]!;
    const oy = this.from[1]!;
    const oz = this.from[2]!;
    const p = d.pos;
    const ix = d.index;
    const dx = this.dir[i * 3]!;
    const dy = this.dir[i * 3 + 1]!;
    const dz = this.dir[i * 3 + 2]!;
    const to = Math.min(d.tris, (c + 1) * CLUMP) * 3;
    for (let t = c * CLUMP * 3; t < to; t += 3) {
      this.looked++;
      const a = (ix ? ix[t]! : t) * 3;
      const u = (ix ? ix[t + 1]! : t + 1) * 3;
      const v = (ix ? ix[t + 2]! : t + 2) * 3;
      const ax = p[a]!;
      const ay = p[a + 1]!;
      const az = p[a + 2]!;
      const e1x = p[u]! - ax;
      const e1y = p[u + 1]! - ay;
      const e1z = p[u + 2]! - az;
      const e2x = p[v]! - ax;
      const e2y = p[v + 1]! - ay;
      const e2z = p[v + 2]! - az;
      const px = dy * e2z - dz * e2y;
      const py = dz * e2x - dx * e2z;
      const pz = dx * e2y - dy * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (d.double ? Math.abs(det) < 1e-9 : det < 1e-9) continue;
      const inv = 1 / det;
      const tx = ox - ax;
      const ty = oy - ay;
      const tz = oz - az;
      const uu = (tx * px + ty * py + tz * pz) * inv;
      if (uu < 0 || uu > 1) continue;
      const qx = ty * e1z - tz * e1y;
      const qy = tz * e1x - tx * e1z;
      const qz = tx * e1y - ty * e1x;
      const vv = (dx * qx + dy * qy + dz * qz) * inv;
      if (vv < 0 || uu + vv > 1) continue;
      const h = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (h > 0 && h < this.best[i]!) this.best[i] = h;
    }
  }

  /** Does ray `i` pass through box `k` of `b` before its nearest hit so far? */
  private hitsBox(i: number, b: Float32Array, k: number): boolean {
    const ox = this.from[0]!;
    const oy = this.from[1]!;
    const oz = this.from[2]!;
    const dx = this.dir[i * 3]!;
    const dy = this.dir[i * 3 + 1]!;
    const dz = this.dir[i * 3 + 2]!;
    let t0 = 0;
    let t1 = this.best[i]!;
    const ix = 1 / (dx || 1e-12);
    let a = (b[k]! - ox) * ix;
    let c = (b[k + 3]! - ox) * ix;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
    if (t0 > t1) return false;
    const iy = 1 / (dy || 1e-12);
    a = (b[k + 1]! - oy) * iy;
    c = (b[k + 4]! - oy) * iy;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
    if (t0 > t1) return false;
    const iz = 1 / (dz || 1e-12);
    a = (b[k + 2]! - oz) * iz;
    c = (b[k + 5]! - oz) * iz;
    return Math.max(t0, Math.min(a, c)) <= Math.min(t1, Math.max(a, c));
  }
}

function shown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
