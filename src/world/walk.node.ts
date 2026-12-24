// Where a pair of boots can go: a one-metre grid walked outwards over the real
// baked rock and every built solid, floor by floor, so the mines and the
// undersides of bridges are in it as well. The honest bot walks by it
// (tools/bots/navmap.ts), and reach.test.ts asks it what can be got to.
import * as THREE from 'three';
import { GROUP } from '../physics/physics';
import { LIFTS } from '../game/ride-solids';
import type { HeadlessWorld } from './headless.node';
import { CLIMBABLE } from './bank-ladders';
import { POIS } from './pois';

export const DIRS: readonly [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
/** A step the body takes by itself, a hop it can make, a drop that does not hurt (m). */
const STEP = 0.5;
const HOP = 1.05;
const DROP = 3.2;
const MAX = 900_000;
/** The guards and fences that a ray and a bullet go through, and a body does not. */
const QUERY_GUARD = (0xffff << 16) | GROUP.RAIL;
/**
 * Where a metre is too coarse: Perdition and Telegraph Hill, whose
 * landings are a metre and a half deep between rails. [x0, z0, x1, z1], walked
 * by the half metre.
 */
const FINE: readonly [number, number, number, number][] = [[217, 268, 236, 280], [91, 38, 104, 61]];
const whole = (v: number): boolean => Number.isInteger(v);

export interface WalkMap {
  xs: number[];
  ys: number[];
  zs: number[];
  /** Eight bits a spot: which neighbours (DIRS) can be walked to; and which only by a hop. */
  walk: number[];
  hop: number[];
  /** The spot in each direction, or -1. */
  to: number[][];
  /** The spot nearest a point (height counts double), and how far off it is. */
  near(x: number, y: number, z: number): { n: number; d: number };
}

export function walkMap({ physics, heightAt }: Pick<HeadlessWorld, 'physics' | 'heightAt'>): WalkMap {
  // every chunk at once
  const mid0 = new THREE.Vector3(250, 100, 250);
  physics.streamTerrain(mid0, true, 1e9, 1e9);
  for (let i = 0; i < 4000; i++) physics.streamTerrain(mid0, false, 1e9, 1e9);
  physics.step();

  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  const walk: number[] = [];
  const hop: number[] = [];
  const to: number[][] = [];
  const at = new Map<string, number>();
  const key = (x: number, z: number, y: number) => `${x},${z},${Math.round(y / 1.5)}`;
  const queue: number[] = [];

  const find = (x: number, z: number, y: number): number => {
    for (const d of [0, 1.5, -1.5]) {
      const n = at.get(key(x, z, y + d));
      if (n !== undefined && Math.abs(ys[n]! - y) < 0.9) return n;
    }
    return -1;
  };
  const add = (x: number, z: number, y: number): number => {
    const was = find(x, z, y);
    if (was >= 0) return was;
    const n = xs.length;
    xs.push(x);
    ys.push(y);
    zs.push(z);
    walk.push(0);
    hop.push(0);
    to.push([-1, -1, -1, -1, -1, -1, -1, -1]);
    at.set(key(x, z, y), n);
    queue.push(n);
    return n;
  };
  const o = new THREE.Vector3();
  const d = new THREE.Vector3();
  /** Room for a body between two floors: a ball at the knee and one at the chest. */
  const open = (x: number, y: number, z: number, x2: number, y2: number, z2: number): boolean => {
    const hi = Math.max(y, y2);
    d.set(x2 - x, 0, z2 - z);
    const L = d.length();
    d.divideScalar(L);
    for (const h of [0.82, 1.42]) if (physics.sphereCast(o.set(x, hi + h, z), d, 0.3, L) < L - 0.02) return false;
    // (close along a guard is a way, as over a rope bridge; through one is none: it led the bot against the fence at Rosa's)
    if (physics.sphereCast(o.set(x, hi + 0.7, z), d, 0.04, L, QUERY_GUARD) < L - 0.02) return false;
    return true;
  };

  const seeds: [number, number, number][] = POIS.map((p) => [p.x, p.y ?? heightAt(p.x, p.z), p.z]);
  for (const l of LIFTS) l.stops.forEach((y, i) => seeds.push([l.x, y, l.z + (l.sides[i] || 1) * 2.6]));
  for (const l of CLIMBABLE) seeds.push([...l.bottom] as never, [...l.top] as never);
  for (const [x, y, z] of seeds) {
    for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
      const gx = Math.round(x + dx);
      const gz = Math.round(z + dz);
      const f = physics.groundY(gx, y + 1.4, gz, 5);
      if (f > -Infinity) add(gx, gz, f);
    }
  }
  while (queue.length && xs.length < MAX) {
    const n = queue.pop()!;
    const [x, y, z] = [xs[n]!, ys[n]!, zs[n]!];
    const fine = FINE.some((b) => x >= b[0] && z >= b[1] && x <= b[2] && z <= b[3]);
    const step = fine || !whole(x) || !whole(z) ? 0.5 : 1;
    for (let k = 0; k < 8; k++) {
      const dx = DIRS[k]![0] * step;
      const dz = DIRS[k]![1] * step;
      const nx = x + dx;
      const nz = z + dz;
      // (out of the fine patch only onto the whole metres)
      if (!fine && step < 1 && !(whole(nx) && whole(nz))) continue;
      if (nx < -20 || nz < -20 || nx > 520 || nz > 520) continue;
      const f = physics.groundY(nx, y + HOP + 0.6, nz, HOP + 0.6 + DROP);
      if (f === -Infinity) continue;
      const up = f - y;
      if (up > HOP + 0.2) continue;
      let by: 'walk' | 'hop' = 'walk';
      if (up > STEP) {
        // a slope, or a ledge?
        const mid = physics.groundY(x + dx / 2, y + HOP + 0.6, z + dz / 2, 4);
        if (Math.abs(mid - (y + f) / 2) > 0.28) {
          if (up > HOP) continue;
          by = 'hop';
        } else {
          // (a slope from afar may be a rock's steps: steeper anywhere than the 54 degrees a drifter climbs is no walk)
          let steep = false;
          let was = y;
          for (const t of [0.25, 0.5, 0.75, 1]) {
            const g = t === 1 ? f : t === 0.5 ? mid : physics.groundY(x + dx * t, y + HOP + 0.6, z + dz * t, 4);
            if (g - was > 0.36 * Math.hypot(dx, dz)) steep = true;
            was = g;
          }
          // (nor up a bank steeper than that on the slant, which only looks gentle along the way gone)
          const at2 = (a: number, b: number): number => physics.groundY(x + dx / 2 + a, y + HOP + 0.6, z + dz / 2 + b, 4);
          if (Math.hypot(at2(0.25, 0) - at2(-0.25, 0), at2(0, 0.25) - at2(0, -0.25)) > 0.5 * 1.3) steep = true;
          // (higher than a hop there is no way up it at all: the river's banks)
          if (steep && up > HOP) continue;
          if (steep) by = 'hop';
        }
      }
      if (!open(x, y, z, nx, f, nz)) continue;
      to[n]![k] = add(nx, nz, f);
      if (by === 'walk') walk[n]! |= 1 << k;
      else hop[n]! |= 1 << k;
    }
  }
  return {
    xs,
    ys,
    zs,
    walk,
    hop,
    to,
    near(x, y, z) {
      let n = -1;
      let bd = Infinity;
      for (let i = 0; i < xs.length; i++) {
        const q = Math.hypot(xs[i]! - x, zs[i]! - z, (ys[i]! - y) * 2);
        if (q < bd) (bd = q), (n = i);
      }
      return { n, d: bd };
    },
  };
}
