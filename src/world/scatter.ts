// Sows the desert: walks the zone on a jittered grid and decides, from
// height, slope, noise fields and what people have built, what grows where.
import { Rng, fbm2, hash2 } from '../core/noise';
import type { Dresser } from './dress';
import { APRON, RIVER_Y, ZONE } from './layout';
import { roadEdge } from './roads';

export interface KeepOut {
  x: number;
  z: number;
  r: number;
  /** Rectangular (half extents, yaw) instead of round when given. */
  hx?: number;
  hz?: number;
  yaw?: number;
}

function blocked(keep: KeepOut[], x: number, z: number, pad: number): boolean {
  for (const k of keep) {
    const dx = x - k.x;
    const dz = z - k.z;
    if (k.hx !== undefined) {
      const c = Math.cos(k.yaw ?? 0);
      const s = Math.sin(k.yaw ?? 0);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) < k.hx + pad && Math.abs(lz) < k.hz! + pad) return true;
    } else if (dx * dx + dz * dz < (k.r + pad) * (k.r + pad)) return true;
  }
  return false;
}

export function scatterNature(d: Dresser, keep: KeepOut[]): void {
  const g = d.ground;
  const rng = new Rng(90210);
  const STEP = 1.7;
  const M = 30; // sow a little beyond the cube so the edge is not a line
  for (let gz = -M; gz < ZONE + M; gz += STEP) {
    for (let gx = -M; gx < ZONE + M; gx += STEP) {
      const x = gx + rng.next() * STEP;
      const z = gz + rng.next() * STEP;
      const y = g.heightAt(x, z);
      // slope from a small cross
      const sx = g.heightAt(x + 1.2, z) - g.heightAt(x - 1.2, z);
      const sz = g.heightAt(x, z + 1.2) - g.heightAt(x, z - 1.2);
      const slope = Math.hypot(sx, sz) / 2.4;
      const u = rng.next();
      const v = rng.next();
      const yaw = v * Math.PI * 2;
      if (slope > 1.1) continue; // cliffs stay bare
      const edge = roadEdge(x, z);
      if (edge < 0.4) continue;
      const nearRoad = edge < 5 ? 1 : 0;

      // big patchy fields
      const meadow = fbm2(x / 46 + 11, z / 46 - 3, 3);
      const garden = fbm2(x / 70 - 7, z / 70 + 19, 3);
      const stony = fbm2(x / 28 + 31, z / 28 + 5, 2);
      const tint = 0.82 + 0.36 * hash2(Math.floor(x * 3), Math.floor(z * 3));
      const sc = 0.75 + 0.6 * hash2(Math.floor(x * 7), Math.floor(z * 5));

      const wet = y < RIVER_Y + 0.25;
      if (wet) continue;
      const floor = y < 44;
      const bench = y > 96 && y < 152;
      const top = y > 226;
      const pad = blocked(keep, x, z, 0);
      if (pad) {
        // towns keep only a few weeds along the edges of things
        continue;
      }

      if (floor) {
        // canyon floor: green by the water, dry grass and willow scrub beyond
        const bank = y - RIVER_Y;
        if (bank < 2.2 && slope < 0.5) {
          if (u < 0.3) d.put('reeds', x, y, z, yaw, sc, tint);
          else if (u < 0.56) d.put('grass_c', x, y, z, yaw, sc * 1.2, tint);
          else if (u < 0.572 && bank > 0.8) d.put(v < 0.5 ? 'cottonwood_a' : 'cottonwood_b', x, y, z, yaw, 0.85 + v * 0.5, tint), d.post(x, y, z, 0.3, 4);
          continue;
        }
        if (slope > 0.6) {
          if (u < 0.05) d.put(u < 0.02 ? 'boulder_a' : 'boulder_b', x, y - 0.2, z, yaw, sc * 1.3, tint);
          continue;
        }
        if (u < 0.2 * meadow + 0.04) d.put(v < 0.6 ? 'grass_a' : 'grass_c', x, y, z, yaw, sc, tint);
        else if (u < 0.2 * meadow + 0.07) d.put(v < 0.5 ? 'sage_c' : 'sage_a', x, y, z, yaw, sc, tint);
        else if (u > 0.992 && bank < 9) d.put(v < 0.4 ? 'cottonwood_a' : 'cottonwood_b', x, y, z, yaw, 0.8 + v * 0.5, tint), d.post(x, y, z, 0.3, 4);
        else if (u > 0.984) d.put(v < 0.5 ? 'boulder_a' : 'boulder_c', x, y - 0.15, z, yaw, sc * 1.2, tint);
        else if (u > 0.975 && stony > 0.5) d.put('pebbles', x, y, z, yaw, sc, tint);
        else if (u > 0.9735) d.put('dead_a', x, y, z, yaw, sc, tint);
        continue;
      }

      if (slope > 0.55) {
        // talus and ledges: rock and the odd stubborn bush
        if (u < 0.035) d.put(u < 0.012 ? 'boulder_c' : u < 0.024 ? 'boulder_a' : 'slab', x, y - 0.25, z, yaw, sc * 1.25, tint);
        else if (u < 0.05) d.put('sage_b', x, y, z, yaw, sc * 0.8, tint);
        continue;
      }

      if (top) {
        // mesa tops: sage flats, gold grass, cactus gardens
        const grassP = 0.05 + 0.3 * Math.max(0, meadow - 0.42) + nearRoad * 0.05;
        const sageP = 0.035 + 0.16 * Math.max(0, 0.6 - meadow);
        if (u < grassP) d.put(v < 0.55 ? 'grass_a' : 'grass_b', x, y, z, yaw, sc, tint);
        else if (u < grassP + sageP) d.put(v < 0.4 ? 'sage_a' : v < 0.75 ? 'sage_b' : 'sage_c', x, y, z, yaw, sc * 1.1, tint);
        else if (u > 0.9965 - 0.012 * Math.max(0, garden - 0.5) && !nearRoad) {
          const k = v < 0.35 ? 'saguaro_a' : v < 0.6 ? 'saguaro_b' : v < 0.8 ? 'saguaro_c' : 'saguaro_d';
          d.put(k, x, y, z, yaw, 0.85 + sc * 0.35, tint);
          d.post(x, y, z, 0.32, 3);
        } else if (u > 0.99 && garden > 0.45) d.put(v < 0.5 ? 'pear_a' : 'pear_b', x, y, z, yaw, sc * 1.1, tint);
        else if (u > 0.9865 && garden > 0.5) d.put('barrel', x, y, z, yaw, sc, tint);
        else if (u > 0.983) d.put('yucca', x, y, z, yaw, sc, tint);
        else if (u > 0.9775) d.put(v < 0.3 ? 'boulder_a' : v < 0.6 ? 'boulder_b' : v < 0.85 ? 'slab' : 'boulder_c', x, y - 0.2, z, yaw, sc * (stony > 0.55 ? 1.6 : 1), tint);
        else if (u > 0.969 && stony > 0.45) d.put('pebbles', x, y, z, yaw, sc, tint);
        else if (u > 0.9678 && !nearRoad) {
          d.put(v < 0.5 ? 'juniper_a' : 'juniper_b', x, y, z, yaw, 0.8 + sc * 0.4, tint);
          d.post(x, y, z, 0.25, 3);
        } else if (u > 0.9672) d.put('dead_b', x, y, z, yaw, sc, tint);
        else if (u > 0.9668) d.put('skull', x, y, z, yaw, 1, 1);
        continue;
      }

      if (bench) {
        // the benches: drier, redder, bonier
        if (u < 0.05 + 0.12 * Math.max(0, meadow - 0.5)) d.put('grass_b', x, y, z, yaw, sc, tint);
        else if (u < 0.1) d.put(v < 0.6 ? 'sage_b' : 'sage_a', x, y, z, yaw, sc, tint);
        else if (u > 0.985) d.put(v < 0.5 ? 'boulder_b' : 'boulder_c', x, y - 0.2, z, yaw, sc * 1.4, tint);
        else if (u > 0.981) d.put(v < 0.5 ? 'dead_a' : 'dead_b', x, y, z, yaw, sc, tint);
        else if (u > 0.977) d.put('pear_a', x, y, z, yaw, sc, tint);
        else if (u > 0.9755) d.put('skull', x, y, z, yaw, 1, 1);
        else if (u > 0.966) d.put('pebbles', x, y, z, yaw, sc, tint);
        continue;
      }

      // everything else (the draw, ramps, high caps)
      if (u < 0.06) d.put(v < 0.5 ? 'grass_b' : 'grass_a', x, y, z, yaw, sc, tint);
      else if (u < 0.1) d.put('sage_b', x, y, z, yaw, sc, tint);
      else if (u > 0.985) d.put(v < 0.5 ? 'boulder_a' : 'slab', x, y - 0.2, z, yaw, sc * 1.2, tint);
      else if (u > 0.982 && y > 300) d.put('juniper_b', x, y, z, yaw, sc, tint);
    }
  }
  void APRON;
}
