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
  grid: number[][] | null;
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

  private gridOf(c: Col): number[][] {
    if (c.grid) return c.grid;
    const g: number[][] = Array.from({ length: c.nx * c.nz }, () => []);
    const p = c.m.positions;
    const ix = c.m.indices;
    const cx = (x: number) => Math.min(c.nx - 1, Math.max(0, Math.floor((x - c.minX) / CELL)));
    const cz = (z: number) => Math.min(c.nz - 1, Math.max(0, Math.floor((z - c.minZ) / CELL)));
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t]! * 3, b = ix[t + 1]! * 3, d = ix[t + 2]! * 3;
      const x0 = cx(Math.min(p[a]!, p[b]!, p[d]!)), x1 = cx(Math.max(p[a]!, p[b]!, p[d]!));
      const z0 = cz(Math.min(p[a + 2]!, p[b + 2]!, p[d + 2]!)), z1 = cz(Math.max(p[a + 2]!, p[b + 2]!, p[d + 2]!));
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) g[j * c.nx + i]!.push(t);
    }
    return (c.grid = g);
  }

  /** The first rock surface straight above (x, y, z): its height, and whether it faces up (rock under it). */
  above(x: number, y: number, z: number): { y: number; up: boolean } | null {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
    let best = Infinity;
    let up = false;
    for (const c of this.cols) {
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ || c.maxY <= y) continue;
      const g = this.gridOf(c);
      const i = Math.min(c.nx - 1, Math.floor((x - c.minX) / CELL));
      const j = Math.min(c.nz - 1, Math.floor((z - c.minZ) / CELL));
      const p = c.m.positions;
      const ix = c.m.indices;
      for (const t of g[j * c.nx + i]!) {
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
