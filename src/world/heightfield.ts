// The baked top-surface heightmap as a plain object: no three.js, no DOM, no
// fetch, so tests, tools and the runtime can all ask "how high is the highest
// ground at (x, z)". Load it in Node with `loadHeightField()` from
// ./heightfield.node.ts.

export interface HeightGrid {
  nx: number;
  nz: number;
  cell: number;
  x0: number;
  z0: number;
}

export class HeightField {
  constructor(
    readonly grid: HeightGrid,
    readonly heights: Float32Array,
  ) {
    if (heights.length !== grid.nx * grid.nz) throw new Error(`heightfield: ${heights.length} samples for ${grid.nx}x${grid.nz}`);
  }

  /** Height of the highest surface at x, z (bilinear, same as Terrain.heightAt). */
  heightAt(x: number, z: number): number {
    const h = this.grid;
    const fx = Math.min(h.nx - 1.001, Math.max(0, (x - h.x0) / h.cell));
    const fz = Math.min(h.nz - 1.001, Math.max(0, (z - h.z0) / h.cell));
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const H = this.heights;
    const a = H[iz * h.nx + ix]!;
    const b = H[iz * h.nx + ix + 1]!;
    const c = H[(iz + 1) * h.nx + ix]!;
    const d = H[(iz + 1) * h.nx + ix + 1]!;
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  }

  /**
   * Steepest slope in degrees seen from (x, z) to eight points `r` metres
   * around it. A cliff edge or a talus slope reads steep; a flat reads ~0.
   */
  slopeAt(x: number, z: number, r = 1.5): number {
    const h0 = this.heightAt(x, z);
    let worst = 0;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dh = Math.abs(this.heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) - h0);
      worst = Math.max(worst, dh / r);
    }
    return (Math.atan(worst) * 180) / Math.PI;
  }

  /** Lowest and highest surface within `r` metres (a quick "is this a ledge" probe). */
  rangeAround(x: number, z: number, r: number): { min: number; max: number } {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i <= 16; i++) {
      const rr = i === 0 ? 0 : r;
      const a = (i / 16) * Math.PI * 2;
      const h = this.heightAt(x + Math.cos(a) * rr, z + Math.sin(a) * rr);
      min = Math.min(min, h);
      max = Math.max(max, h);
    }
    return { min, max };
  }
}
