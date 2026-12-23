// Sculpting in code. A shape is a function that says how far a point is from
// its surface (under 0: inside); `net` skins it with triangles whose normals
// come from the shape itself, so a hand or a kettle seen from a hand's breadth
// is round, not faceted. (Naive surface nets, over the cells near the surface.)
import * as THREE from 'three';

export type Field = (x: number, y: number, z: number) => number;
export type V3 = readonly [number, number, number];

/** Two shapes as one, with a fillet of about `k` where they meet. */
export const smin = (a: number, b: number, k: number): number => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** `b` cut out of `a`, the edge rounded by `k`. */
export const carve = (a: number, b: number, k: number): number => -smin(-a, b, k);

/** A rod from `a` to `b`, `ra` thick at one end and `rb` at the other. */
export function rod(x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const l2 = dx * dx + dy * dy + dz * dz || 1e-9;
  const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l2));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t);
}
/** An egg: centre and half widths (the distance is near enough for skinning). */
export function egg(x: number, y: number, z: number, c: V3, r: V3): number {
  const px = (x - c[0]) / r[0];
  const py = (y - c[1]) / r[1];
  const pz = (z - c[2]) / r[2];
  const k = Math.hypot(px, py, pz);
  return (k - 1) * Math.min(r[0], r[1], r[2]);
}
/** A slab with rounded edges. */
export function slab(x: number, y: number, z: number, c: V3, h: V3, r: number): number {
  const qx = Math.abs(x - c[0]) - h[0] + r;
  const qy = Math.abs(y - c[1]) - h[1] + r;
  const qz = Math.abs(z - c[2]) - h[2] + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

export interface Skin {
  /** Vertex colour (linear) and gloss for a point on the surface with this normal. */
  paint(x: number, y: number, z: number, nx: number, ny: number, nz: number, out: number[]): void;
  /** Bones and weights (two), for a body that bends. */
  bones?(x: number, y: number, z: number, out: number[]): void;
}

/** The surface of `f` inside the box, in cells of `cell` metres. */
export function net(f: Field, lo: V3, hi: V3, cell: number, skin: Skin, mirror = false): THREE.BufferGeometry {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1;
  const ny = Math.ceil((hi[1] - lo[1]) / cell) + 1;
  const nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const d = new Float32Array(nx * ny * nz).fill(1);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // coarse first: a block whose middle is further from the surface than its corner is empty or full
  const B = 4;
  const half = (B * cell * Math.sqrt(3)) / 2 + cell;
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const c = f(lo[0] + (i0 + (B - 1) / 2) * cell, lo[1] + (j0 + (B - 1) / 2) * cell, lo[2] + (k0 + (B - 1) / 2) * cell);
        // (an egg's distance is a guess, never more than half out)
        const far = Math.abs(c) > half * 1.6;
        for (let k = k0; k < Math.min(nz, k0 + B); k++)
          for (let j = j0; j < Math.min(ny, j0 + B); j++)
            for (let i = i0; i < Math.min(nx, i0 + B); i++) d[at(i, j, k)] = far ? c : f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
      }
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const si: number[] = [];
  const sw: number[] = [];
  const idx: number[] = [];
  const c4 = [0, 0, 0, 0];
  const b4 = [0, 0, 1, 0];
  const e = cell * 0.35;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let n = 0;
        const v = (a: number, b: number, c: number) => d[at(i + a, j + b, k + c)]!;
        const edge = (a0: number, b0: number, c0: number, a1: number, b1: number, c1: number) => {
          const p = v(a0, b0, c0);
          const q = v(a1, b1, c1);
          if (p < 0 === q < 0) return;
          const t = p / (p - q);
          sx += a0 + (a1 - a0) * t;
          sy += b0 + (b1 - b0) * t;
          sz += c0 + (c1 - c0) * t;
          n++;
        };
        edge(0, 0, 0, 1, 0, 0);
        edge(0, 1, 0, 1, 1, 0);
        edge(0, 0, 1, 1, 0, 1);
        edge(0, 1, 1, 1, 1, 1);
        edge(0, 0, 0, 0, 1, 0);
        edge(1, 0, 0, 1, 1, 0);
        edge(0, 0, 1, 0, 1, 1);
        edge(1, 0, 1, 1, 1, 1);
        edge(0, 0, 0, 0, 0, 1);
        edge(1, 0, 0, 1, 0, 1);
        edge(0, 1, 0, 0, 1, 1);
        edge(1, 1, 0, 1, 1, 1);
        if (!n) continue;
        const x = lo[0] + (i + sx / n) * cell;
        const y = lo[1] + (j + sy / n) * cell;
        const z = lo[2] + (k + sz / n) * cell;
        let gx = f(x + e, y, z) - f(x - e, y, z);
        let gy = f(x, y + e, z) - f(x, y - e, z);
        let gz = f(x, y, z + e) - f(x, y, z - e);
        const l = Math.hypot(gx, gy, gz) || 1;
        gx /= l;
        gy /= l;
        gz /= l;
        id[at(i, j, k)] = pos.length / 3;
        pos.push(mirror ? -x : x, y, z);
        nrm.push(mirror ? -gx : gx, gy, gz);
        skin.paint(x, y, z, gx, gy, gz, c4);
        col.push(c4[0]!, c4[1]!, c4[2]!, c4[3]!);
        if (skin.bones) {
          skin.bones(x, y, z, b4);
          si.push(b4[0]!, b4[1]!, 0, 0);
          sw.push(b4[2]!, b4[3]!, 0, 0);
        }
      }
  const quad = (a: number, b: number, c: number, e2: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || e2 < 0) return;
    if (flip !== mirror) idx.push(a, c, b, a, e2, c);
    else idx.push(a, b, c, a, c, e2);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = d[at(i, j, k)]! < 0;
        if (o !== d[at(i + 1, j, k)]! < 0) quad(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!, !o);
        if (o !== d[at(i, j + 1, k)]! < 0) quad(id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!, !o);
        if (o !== d[at(i, j, k + 1)]! < 0) quad(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!, !o);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  if (skin.bones) {
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  }
  g.setIndex(idx);
  return g;
}
