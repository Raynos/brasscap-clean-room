// Inside the rock or not, from the baked rock itself (docs/SAVES.md).
//
// The rock is a surface (a trimesh, streamed in around the drifter), so Rapier
// cannot say whether a point is inside it: a capsule wholly inside a mesa
// touches no triangle. The bake winds every triangle with its face to the air
// (the shading reads the same winding), so the first surface straight above a
// point says it: an underside (facing down: a cave's roof, an overhang) has
// air under it, a top (facing up) has rock under it. This reads the baked
// triangles directly, every chunk, built or not, so it never depends on what
// has streamed in.

/** One baked chunk: positions (x, y, z) and triangle indices. */
export interface RockMesh {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
}

/** Triangles of one chunk bucketed by 4 m columns, made on first use. */
interface Col {
  m: RockMesh;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  /** The triangles of every column in one list, and where each column's begin in it (and, last, where they end). */
  grid: { of: Uint32Array; at: Uint32Array } | null;
  nx: number;
  nz: number;
}

const CELL = 4;

export class RockColumns {
  private readonly cols: Col[] = [];

  constructor(meshes: Iterable<RockMesh>) {
    for (const m of meshes) {
      const p = m.positions;
      if (p.length < 9) continue;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = -Infinity;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
        if (y > maxY) maxY = y;
      }
      const nx = Math.max(1, Math.ceil((maxX - minX) / CELL));
      const nz = Math.max(1, Math.ceil((maxZ - minZ) / CELL));
      this.cols.push({ m, minX, maxX, minZ, maxZ, maxY, grid: null, nx, nz });
    }
  }

  /** Counted, then filled: an array to a column, grown a triangle at a time, took a slow phone 68 ms of one frame. */
  private gridOf(c: Col): { of: Uint32Array; at: Uint32Array } {
    if (c.grid) return c.grid;
    const { nx, nz, minX, minZ } = c;
    const p = c.m.positions;
    const ix = c.m.indices;
    const n = ix.length;
    // the columns each triangle lies over: first and last each way
    const over = new Uint16Array((n / 3) * 4);
    const at = new Uint32Array(nx * nz + 1);
    for (let t = 0, o = 0; t < n; t += 3, o += 4) {
      const a = ix[t]! * 3;
      const b = ix[t + 1]! * 3;
      const d = ix[t + 2]! * 3;
      let x0 = p[a]!;
      let x1 = x0;
      let z0 = p[a + 2]!;
      let z1 = z0;
      const bx = p[b]!;
      const bz = p[b + 2]!;
      const dx = p[d]!;
      const dz = p[d + 2]!;
      if (bx < x0) x0 = bx;
      else if (bx > x1) x1 = bx;
      if (dx < x0) x0 = dx;
      else if (dx > x1) x1 = dx;
      if (bz < z0) z0 = bz;
      else if (bz > z1) z1 = bz;
      if (dz < z0) z0 = dz;
      else if (dz > z1) z1 = dz;
      // (never below 0: no point is under the chunk's least)
      const i0 = (over[o] = Math.min(nx - 1, (x0 - minX) / CELL));
      const i1 = (over[o + 1] = Math.min(nx - 1, (x1 - minX) / CELL));
      const j0 = (over[o + 2] = Math.min(nz - 1, (z0 - minZ) / CELL));
      const j1 = (over[o + 3] = Math.min(nz - 1, (z1 - minZ) / CELL));
      for (let j = j0 | 0; j <= j1; j++) for (let i = i0 | 0; i <= i1; i++) at[j * nx + i + 1]!++;
    }
    for (let k = 0; k < nx * nz; k++) at[k + 1]! += at[k]!;
    const of = new Uint32Array(at[nx * nz]!);
    const next = at.slice();
    for (let t = 0, o = 0; t < n; t += 3, o += 4) {
      const i0 = over[o]!;
      const i1 = over[o + 1]!;
      const j1 = over[o + 3]!;
      for (let j = over[o + 2]!; j <= j1; j++) for (let i = i0; i <= i1; i++) of[next[j * nx + i]!++] = t;
    }
    return (c.grid = { of, at });
  }

  /** The first rock surface straight above (x, y, z): its height, and whether it faces up (rock under it). */
  above(x: number, y: number, z: number): { y: number; up: boolean } | null {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    let best = Infinity;
    let up = false;
    for (const c of this.cols) {
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ || c.maxY <= y) continue;
      const { of, at } = this.gridOf(c);
      const i = Math.min(c.nx - 1, Math.floor((x - c.minX) / CELL));
      const j = Math.min(c.nz - 1, Math.floor((z - c.minZ) / CELL));
      const p = c.m.positions;
      const ix = c.m.indices;
      for (let k = at[j * c.nx + i]!, end = at[j * c.nx + i + 1]!; k < end; k++) {
        const t = of[k]!;
        const a = ix[t]! * 3, b = ix[t + 1]! * 3, d = ix[t + 2]! * 3;
        const ax = p[a]!, az = p[a + 2]!, bx = p[b]!, bz = p[b + 2]!, dx = p[d]!, dz = p[d + 2]!;
        // where the vertical through (x, z) meets the triangle, by barycentrics in plan
        const den = (bz - dz) * (ax - dx) + (dx - bx) * (az - dz);
        if (Math.abs(den) < 1e-9) continue; // a wall seen edge-on from above
        const l0 = ((bz - dz) * (x - dx) + (dx - bx) * (z - dz)) / den;
        const l1 = ((dz - az) * (x - dx) + (ax - dx) * (z - dz)) / den;
        const l2 = 1 - l0 - l1;
        if (l0 < -1e-7 || l1 < -1e-7 || l2 < -1e-7) continue;
        const hy = l0 * p[a + 1]! + l1 * p[b + 1]! + l2 * p[d + 1]!;
        if (hy <= y || hy >= best) continue;
        best = hy;
        // the face's y: (b - a) x (d - a), its y part
        up = (bz - az) * (dx - ax) - (bx - ax) * (dz - az) > 0;
      }
    }
    return best < Infinity ? { y: best, up } : null;
  }

  /** True when (x, y, z) is inside the rock: the first surface above it is a top. */
  inside(x: number, y: number, z: number): boolean {
    return this.above(x, y, z)?.up ?? false;
  }
}
