// What is drawn, for rays. The camera used to trust colliders, and a tent's
// canvas stands a hand outside its box: the lens stood in the cloth. This
// casts rays at the triangles themselves, only those in cells near the lens:
// each mesh is cut once into clumps of a few dozen triangles with a box round
// each, so a ray meets a handful of them. Nothing is copied but the boxes.
import * as THREE from 'three';
import { tier } from '../base/tier';
import { ownRange } from '../world/blocks';
import { PLANT_KIND } from '../world/lens-logic';

/** Triangles to a clump (they are laid down object by object, so a clump is a small thing or part of one). */
const CLUMP = 32;
/** And to a pinch, a quarter of a clump, with a box of its own: most rays that enter a clump's box miss most of what is in it. */
const PINCH = 8;

interface Drawn {
  mesh: THREE.Mesh;
  pos: Float32Array;
  index: ArrayLike<number> | null;
  /** Where its own corners begin in the list (a piece of a block has the whole block's: world/blocks.ts), and how many triangles they make. */
  from: number;
  tris: number;
  /** Clump boxes, six numbers each; made the first time the lens comes near while it is shown. */
  boxes: Float32Array | null;
  /** The boxes of its pinches, and how many of them are made. */
  fine: Float32Array | null;
  done: number;
  /** The whole mesh, in its own space. */
  centre: THREE.Vector3;
  radius: number;
  double: boolean;
  /** It moves (a train car): its place is read each time. */
  moves: boolean;
}

/** A thing near the lens: how it lies, and which of its clumps are near (`clumps` of them; -1: ask them all). */
interface Near {
  d: Drawn;
  at: THREE.Matrix4;
  copy: boolean;
  which: number[];
  clumps: number;
}
const nearOf = (): Near => ({ d: null as unknown as Drawn, at: new THREE.Matrix4(), copy: false, which: [], clumps: -1 });

/** How much further than asked the zone reaches, metres, and for how many askings it is good. */
const ZONE = { room: 1.5, asks: 40 } as const;

/** What is cut ahead of the lens: triangles a frame, how far off, metres, and how far it goes before it is looked for again. */
const AHEAD = { tris: 4000, reach: 30, step: 3 } as const;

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
  private moving: Drawn[] = [];
  private many: THREE.InstancedMesh[] = [];
  /** Rays being cast, in the mesh's own space: direction, and the nearest hit so far. */
  private dir = new Float32Array(3 * 64);
  /** One over each direction, for the boxes. */
  private inv = new Float64Array(3 * 64);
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
      const [from, count] = ownRange(g);
      const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material;
      this.list.push({
        mesh,
        pos: p.array,
        index: g.index ? g.index.array : null,
        from,
        tris: count / 3,
        boxes: null,
        fine: null,
        done: 0,
        centre: g.boundingSphere!.center,
        radius: g.boundingSphere!.radius,
        double: mat.side === THREE.DoubleSide,
        moves,
      });
      if (moves) this.moving.push(this.list[this.list.length - 1]!);
      else if ((mesh as THREE.InstancedMesh).isInstancedMesh) this.many.push(mesh as THREE.InstancedMesh);
    });
  }

  /** What stood under `root` is gone. */
  drop(root: THREE.Object3D): void {
    const gone = new Set<THREE.Object3D>();
    root.traverse((o) => void gone.add(o));
    this.list = this.list.filter((d) => !gone.has(d.mesh));
  }

  /** Something of what is drawn has been folded away or put back (world/dress.ts `staged`): its boxes are cut again when next asked for. */
  recut(): void {
    for (const d of this.list) (d.boxes = d.fine = null), (d.done = 0);
    this.job = null;
    this.seenAll = -1;
    this.wide = -1;
    this.cuts++;
  }

  get meshes(): number {
    return this.list.length;
  }

  /** What is being cut ahead, and where the lens was when nothing near it was left to cut. */
  private job: Drawn | null = null;
  private readonly done = new THREE.Vector3();
  /** (of how many meshes; -1: look again) */
  private seenAll = -1;

  /**
   * Cut a little of what the lens may come near next, the nearest first: a house is some 50,000 triangles, 12 ms on a
   * phone in the frame he walked up to it. (Whatever is not cut when it is asked for is cut then, whole.)
   */
  ahead(eye: THREE.Vector3): void {
    if (this.job?.boxes) this.job = null;
    if (!this.job) {
      if (this.seenAll === this.list.length && this.done.distanceToSquared(eye) < AHEAD.step ** 2) return;
      let best = Infinity;
      for (let q = 0; q < this.list.length; q++) {
        const d = this.list[q]!;
        if (d.boxes || !shown(d.mesh)) continue;
        // (copies and cars are small shapes: soon done, wherever they stand)
        const off = d.moves || (d.mesh as THREE.InstancedMesh).isInstancedMesh ? AHEAD.reach / 2 : _c.copy(d.centre).applyMatrix4(d.mesh.matrixWorld).distanceTo(eye) - d.radius;
        if (off < AHEAD.reach && off < best) (best = off), (this.job = d);
      }
      if (!this.job) {
        this.done.copy(eye);
        this.seenAll = this.list.length;
        return;
      }
    }
    const d = this.job;
    this.pinches(d, d.done + AHEAD.tris / PINCH);
    if (d.done * PINCH >= d.tris) {
      this.cut(d);
      this.job = null;
    }
  }

  private cut(d: Drawn): Float32Array {
    const f = this.pinches(d, Infinity);
    // (a clump is four pinches, and its box the box of theirs)
    const each = (CLUMP / PINCH) * 6;
    const b = new Float32Array(Math.ceil(f.length / each) * 6);
    for (let c = 0, k = 0; k < f.length; c += 6, k += each) {
      for (let j = 0; j < 6; j++) b[c + j] = f[k + j]!;
      for (let q = k + 6, to = Math.min(f.length, k + each); q < to; q += 6)
        for (let j = 0; j < 3; j++) {
          if (f[q + j]! < b[c + j]!) b[c + j] = f[q + j]!;
          if (f[q + j + 3]! > b[c + j + 3]!) b[c + j + 3] = f[q + j + 3]!;
        }
    }
    return (d.boxes = b);
  }

  /** The boxes of its pinches up to `most` of them, going on from where it was left. */
  private pinches(d: Drawn, most: number): Float32Array {
    const all = Math.ceil(d.tris / PINCH);
    const n = Math.min(all, most);
    const b = (d.fine ??= new Float32Array(all * 6));
    const ix = d.index;
    const p = d.pos;
    for (let c = d.done; c < n; c++) {
      let x0 = Infinity;
      let y0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      let z1 = -Infinity;
      const to = d.from + Math.min(d.tris, (c + 1) * PINCH) * 3;
      for (let i = d.from + c * PINCH * 3; i < to; i++) {
        const v = (ix ? ix[i]! : i) * 3;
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
      const k = c * 6;
      b[k] = x0;
      b[k + 1] = y0;
      b[k + 2] = z0;
      b[k + 3] = x1;
      b[k + 4] = y1;
      b[k + 5] = z1;
    }
    d.done = Math.max(d.done, n);
    return b;
  }

  /** What stands within `reach` of `held`, found once for several casts from one spot; `n` of them. */
  private near: Near[] = [];
  private n = 0;
  private readonly held = new THREE.Vector3();
  private reach = -1;

  /**
   * What stands within `wide` of `middle`, shown or not, with the clumps of each that do: good for every spot in there
   * until something in it changes, so a lens that walks along does not ask the whole town anew at every step.
   */
  private zone: Near[] = [];
  private zoned = 0;
  private readonly middle = new THREE.Vector3();
  private wide = -1;
  private asked = 0;
  private sum = -1;
  private cuts = 0;
  private readonly trains: Near[] = [];

  /**
   * Find what stands within `far` of `eye` now, for the casts from there that follow, until `letGo`. (A picture is
   * judged with some ten casts, and each asked every mesh in the world whether it was near.)
   */
  hold(eye: THREE.Vector3, far: number): void {
    this.n = 0;
    this.held.copy(eye);
    this.reach = far;
    this.left = tier.cutMost;
    this.short = false;
    if (++this.asked > ZONE.asks || this.middle.distanceTo(eye) + far > this.wide || this.sum !== this.copies() || this.stirred()) this.survey(eye, far + ZONE.room);
    for (let i = 0; i < this.zoned; i++) {
      const z = this.zone[i]!;
      if (touches(z.d, z.at, eye, far) && shown(z.d.mesh)) this.near[this.n++] = z;
    }
    let t = 0;
    for (let q = 0; q < this.moving.length; q++) {
      const d = this.moving[q]!;
      const m = d.mesh;
      // (the whole train is asked for its place only when it was near by when last drawn)
      const e = m.matrixWorld.elements;
      const far2 = far + d.radius * 2 + 40;
      if ((e[12]! - eye.x) ** 2 + (e[13]! - eye.y) ** 2 + (e[14]! - eye.z) ** 2 > far2 * far2 || !shown(m)) continue;
      m.updateWorldMatrix(true, false);
      const im = m as THREE.InstancedMesh;
      for (let i = 0, k = im.isInstancedMesh ? im.count : 1; i < k; i++) {
        const z = (this.trains[t] ??= nearOf());
        z.d = d;
        z.clumps = -1;
        z.at.copy(m.matrixWorld);
        if (im.isInstancedMesh) z.at.multiply(_m.fromArray(im.instanceMatrix.array, i * 16));
        if (!touches(d, z.at, eye, far) || !this.mayCut(d)) continue;
        this.near[this.n++] = z;
        t++;
      }
    }
    // (asked again next time, for those that were left)
    if (this.short) this.wide = -1;
  }

  /** Copies are laid out afresh now and then: one number for all of them. */
  private copies(): number {
    let sum = this.list.length;
    for (let i = 0; i < this.many.length; i++) sum += this.many[i]!.instanceMatrix.version * 1024 + this.many[i]!.count;
    return sum;
  }

  /** Has any of the zone been moved or made anew? */
  private stirred(): boolean {
    for (let i = 0; i < this.zoned; i++) {
      const z = this.zone[i]!;
      if (!z.copy && !z.at.equals(z.d.mesh.matrixWorld)) return true;
    }
    return false;
  }

  private survey(eye: THREE.Vector3, far: number): void {
    this.middle.copy(eye);
    this.wide = far;
    this.asked = 0;
    this.sum = this.copies();
    this.zoned = 0;
    for (let q = 0; q < this.list.length; q++) {
      const d = this.list[q]!;
      if (d.moves) continue;
      const m = d.mesh;
      const im = m as THREE.InstancedMesh;
      if (im.isInstancedMesh) {
        const a = im.instanceMatrix.array;
        const r = far + d.radius * 3 + 4;
        for (let i = 0; i < im.count; i++) {
          const k = i * 16;
          // (near enough by its own origin, before anything is worked out)
          const dx = a[k + 12]! - eye.x;
          const dy = a[k + 13]! - eye.y;
          const dz = a[k + 14]! - eye.z;
          if (dx * dx + dy * dy + dz * dz > r * r) continue;
          this.take(d, _m.fromArray(a, k).premultiply(m.matrixWorld), true, eye, far);
        }
      } else this.take(d, m.matrixWorld, false, eye, far);
    }
  }

  /** Triangles that may still be cut into boxes in this asking, and whether something was left for the next. */
  private left = 0;
  private short = false;
  private mayCut(d: Drawn): boolean {
    if (d.boxes) return true;
    if (this.left <= 0) {
      this.short = true;
      return false;
    }
    this.left -= d.tris;
    return true;
  }

  private take(d: Drawn, at: THREE.Matrix4, copy: boolean, eye: THREE.Vector3, far: number): void {
    if (!touches(d, at, eye, far) || !this.mayCut(d)) return;
    const z = (this.zone[this.zoned] ??= nearOf());
    z.d = d;
    z.copy = copy;
    z.at.copy(at);
    const e = at.elements;
    const reach = far / (Math.sqrt(e[0]! * e[0]! + e[1]! * e[1]! + e[2]! * e[2]!) || 1);
    _o.copy(eye);
    if (!at.equals(IDENTITY)) _o.applyMatrix4(_inv.copy(at).invert());
    // (what is not shown is cut when it is: a house of another chapter, a far block with the lens among its pieces)
    const b = d.boxes ?? (shown(d.mesh) ? this.cut(d) : null);
    if (!b) {
      z.clumps = -1;
      this.zoned++;
      return;
    }
    let n = 0;
    for (let c = 0, k = 0; k < b.length; c++, k += 6) if (within(b, k, _o.x, _o.y, _o.z, reach)) z.which[n++] = c;
    z.clumps = n;
    if (n) this.zoned++;
  }

  /** What is held, as one number: the same one again while the same things stand there in the same shape. NaN with something near that moves. */
  standing(): number {
    let sum = this.n + this.cuts * 977;
    for (let i = 0; i < this.n; i++) {
      const { d } = this.near[i]!;
      if (d.moves) return NaN;
      const g = d.mesh.geometry;
      const copies = (d.mesh as THREE.InstancedMesh).instanceMatrix;
      sum = (sum * 31 + d.mesh.id * 7 + g.id * 3 + (g.attributes.position as THREE.BufferAttribute).version + (copies ? copies.version : 0)) % 9007199254740881;
    }
    return sum;
  }

  letGo(): void {
    this.reach = -1;
  }

  /**
   * How far each ray goes before it meets something drawn: `n` rays from `eye`
   * along `dirs` (unit, three numbers each), up to `far`. Written to `out`;
   * a ray that met nothing reads `far` as `out` can hold it: ask `clear`.
   */
  cast(eye: THREE.Vector3, dirs: ArrayLike<number>, n: number, far: number, out: Float32Array): void {
    if (n > this.best.length) {
      this.dir = new Float32Array(3 * n);
      this.inv = new Float64Array(3 * n);
      this.best = new Float32Array(n);
    }
    for (let i = 0; i < n; i++) out[i] = far;
    this.looked = 0;
    const own = far > this.reach || !this.held.equals(eye);
    if (own) this.hold(eye, far);
    for (let i = 0; i < this.n; i++) this.castAt(this.near[i]!, eye, dirs, n, out);
    if (own) this.letGo();
  }

  private castAt(near: Near, eye: THREE.Vector3, dirs: ArrayLike<number>, n: number, out: Float32Array): void {
    const { d, at, which } = near;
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
    for (let i = 0; i < n * 3; i++) this.inv[i] = 1 / (q[i]! || 1e-12);
    for (let i = 0; i < n; i++) best[i] = out[i]! / scale;
    const reach = far / scale;
    const b = d.boxes ?? this.cut(d);
    const all = near.clumps < 0;
    const clumps = all ? b.length / 6 : near.clumps;
    const ox = _o.x;
    const oy = _o.y;
    const oz = _o.z;
    this.from[0] = ox;
    this.from[1] = oy;
    this.from[2] = oz;
    // (many rays are a picture's: a clump that is all behind the middle one, when every other goes its way too, is met by none)
    let mx = 0;
    let my = 0;
    let mz = 0;
    for (let i = 0; i < n; i++) {
      mx += q[i * 3]!;
      my += q[i * 3 + 1]!;
      mz += q[i * 3 + 2]!;
    }
    let ahead = n > 1;
    for (let i = 0; ahead && i < n; i++) if (q[i * 3]! * mx + q[i * 3 + 1]! * my + q[i * 3 + 2]! * mz <= 0) ahead = false;
    for (let j = 0; j < clumps; j++) {
      const c = all ? j : which[j]!;
      const k = c * 6;
      // the clump's box against the ball of everything the rays can reach
      if (!within(b, k, ox, oy, oz, reach)) continue;
      if (ahead && ((mx > 0 ? b[k + 3]! : b[k]!) - ox) * mx + ((my > 0 ? b[k + 4]! : b[k + 1]!) - oy) * my + ((mz > 0 ? b[k + 5]! : b[k + 2]!) - oz) * mz < 0) continue;
      // and against each ray
      for (let i = 0; i < n; i++) {
        if (this.hitsBox(i, b, k)) this.clump(d, c, i);
      }
    }
    // (only what was met: `far` taken into a scaled mesh's space and back comes out a hair short, and a clear ray read as stopped)
    for (let i = 0; i < n; i++) if (best[i]! < Math.fround(out[i]! / scale)) out[i] = Math.min(out[i]!, best[i]! * scale);
  }

  /** Ray `i` against the triangles of clump `c` (Moller and Trumbore; a face turned away is not drawn). */
  private clump(d: Drawn, c: number, i: number): void {
    const f = d.fine!;
    const last = Math.min(f.length / 6, ((c + 1) * CLUMP) / PINCH);
    for (let q = (c * CLUMP) / PINCH; q < last; q++) if (this.hitsBox(i, f, q * 6)) this.pinch(d, q, i);
  }

  private pinch(d: Drawn, c: number, i: number): void {
    const ox = this.from[0]!;
    const oy = this.from[1]!;
    const oz = this.from[2]!;
    const p = d.pos;
    const ix = d.index;
    const dx = this.dir[i * 3]!;
    const dy = this.dir[i * 3 + 1]!;
    const dz = this.dir[i * 3 + 2]!;
    const to = d.from + Math.min(d.tris, (c + 1) * PINCH) * 3;
    for (let t = d.from + c * PINCH * 3; t < to; t += 3) {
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
    let t0 = 0;
    let t1 = this.best[i]!;
    const ix = this.inv[i * 3]!;
    let a = (b[k]! - ox) * ix;
    let c = (b[k + 3]! - ox) * ix;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
    if (t0 > t1) return false;
    const iy = this.inv[i * 3 + 1]!;
    a = (b[k + 1]! - oy) * iy;
    c = (b[k + 4]! - oy) * iy;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
    if (t0 > t1) return false;
    const iz = this.inv[i * 3 + 2]!;
    a = (b[k + 2]! - oz) * iz;
    c = (b[k + 5]! - oz) * iz;
    return Math.max(t0, Math.min(a, c)) <= Math.min(t1, Math.max(a, c));
  }
}

/** Is box `k` of `b` within `reach` of a spot? */
function within(b: Float32Array, k: number, x: number, y: number, z: number, reach: number): boolean {
  const dx = Math.max(b[k]! - x, 0, x - b[k + 3]!);
  const dy = Math.max(b[k + 1]! - y, 0, y - b[k + 4]!);
  const dz = Math.max(b[k + 2]! - z, 0, z - b[k + 5]!);
  return dx * dx + dy * dy + dz * dz <= reach * reach;
}

/** Is any of it within `far` of `eye`, by its ball? */
function touches(d: Drawn, at: THREE.Matrix4, eye: THREE.Vector3, far: number): boolean {
  const e = at.elements;
  const c = d.centre;
  const dx = e[0]! * c.x + e[4]! * c.y + e[8]! * c.z + e[12]! - eye.x;
  const dy = e[1]! * c.x + e[5]! * c.y + e[9]! * c.z + e[13]! - eye.y;
  const dz = e[2]! * c.x + e[6]! * c.y + e[10]! * c.z + e[14]! - eye.z;
  const r = d.radius * (Math.sqrt(e[0]! * e[0]! + e[1]! * e[1]! + e[2]! * e[2]!) || 1) + far;
  return dx * dx + dy * dy + dz * dz <= r * r;
}

function shown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
