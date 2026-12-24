// What one can stand on over one's head is where it is drawn: every solid top
// more than a man's height up, on the buildings of the town and the ranches,
// has something drawn within a hand of it. (Every house was one box to its
// ridge and half a metre over: a Tin Hand Sergeant walked about on air above
// the Lazy K for minutes.) Needs the bake; skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';

/** The places built of the town's kit: [name, x0, z0, x1, z1, and between which heights its ground is]. (The rest is cliff, whose rocks are not roofs.) */
const PLACES: [string, number, number, number, number, number, number][] = [
  ['Main Street', 196, 18, 264, 142, 240, 300],
  ['the Lazy K', 410, 215, 492, 290, 240, 300],
  ['the Pruitt place', 118, 60, 178, 122, 240, 300],
  ['the orchard', 270, 400, 330, 450, 240, 300],
  ['the Halt', 236, 176, 286, 232, 10, 40],
];
/** Not of the town's making: [what, x, z, round]. */
const OTHERS: [string, number, number, number][] = [
  // (one box over its trunks and its handle, which stand 0.8 m apart in height; props/rolling-stops.ts)
  ['the baggage cart at the Halt', 256.0, 215.4, 1.4],
];
/** Ways up that are meant, or are where they are drawn and lead on to no roof: [what, x0, z0, x1, z1]. */
const WAYS: [string, number, number, number, number][] = [
  ['the stairs up the back of the Brass Bell', 250.5, 74.5, 253.6, 81.5],
  ['the haystack', 415.5, 233, 425.5, 243],
  ['the earth over the storm cellar', 303, 425, 315, 435],
];
/** How far apart the spots are, how far a top may be from the drawing, and between which heights over the ground it counts. */
const STEP = 0.4;
const HAND = 0.15;
const LOW = 2.2;
const HIGH = 15;
/** A spot on a thin wall's top may fall beside the board drawn there: the drawing is looked for this far to each side as well. */
const SIDE = [[0, 0], [0.09, 0], [-0.09, 0], [0, 0.09], [0, -0.09]] as const;

describe.skipIf(!hasBake())('roofs', () => {
  let w: HeadlessWorld;
  const drawn = new Map<string, Float32Array[]>();
  const [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const ground = new Map<string, number>();
  /** The lowest ground in a square metre, by its corners. */
  const low = (x: number, z: number): number => {
    const key = `${x},${z}`;
    let g = ground.get(key);
    if (g === undefined) {
      g = Math.min(w.heightAt(x, z), w.heightAt(x + 1, z), w.heightAt(x, z + 1), w.heightAt(x + 1, z + 1));
      ground.set(key, g);
    }
    return g;
  };

  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
    const box = new THREE.Box3();
    for (const m of w.meshes) {
      box.setFromObject(m);
      if (!PLACES.some(([, x0, z0, x1, z1]) => box.max.x > x0 && box.min.x < x1 && box.max.z > z0 && box.min.z < z1)) continue;
      const p = m.geometry.getAttribute('position');
      const idx = m.geometry.index;
      if (!idx) continue;
      const { start, count } = m.geometry.drawRange;
      const end = Math.min(idx.count, start + count);
      for (let i = start; i < end; i += 3) {
        A.fromBufferAttribute(p, idx.getX(i)).applyMatrix4(m.matrixWorld);
        B.fromBufferAttribute(p, idx.getX(i + 1)).applyMatrix4(m.matrixWorld);
        C.fromBufferAttribute(p, idx.getX(i + 2)).applyMatrix4(m.matrixWorld);
        const [x0, x1, z0, z1] = [Math.min(A.x, B.x, C.x), Math.max(A.x, B.x, C.x), Math.min(A.z, B.z, C.z), Math.max(A.z, B.z, C.z)];
        if (x1 - x0 > 40 || z1 - z0 > 40) continue;
        const top = Math.max(A.y, B.y, C.y);
        const t = new Float32Array([A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z]);
        for (let x = Math.floor(x0); x <= Math.floor(x1); x++)
          for (let z = Math.floor(z0); z <= Math.floor(z1); z++) {
            // (what lies on the ground of this square metre is nobody's roof)
            if (top < low(x, z) + LOW - 0.4) continue;
            const list = drawn.get(`${x},${z}`);
            if (list) list.push(t);
            else drawn.set(`${x},${z}`, [t]);
          }
      }
    }
  }, 900_000);

  /** The nearest thing drawn over or under a point: how far off, up being plus. */
  const off = (x: number, y: number, z: number): number => {
    let best = Infinity;
    for (const t of drawn.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = t as unknown as [number, number, number, number, number, number, number, number, number];
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(area) < 1e-9) continue;
      const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
      const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const dy = ay + u * (by - ay) + v * (cy - ay) - y;
      if (Math.abs(dy) < Math.abs(best)) best = dy;
    }
    return best;
  };

  it.each(PLACES)('%s: no solid top over a head without a roof drawn on it', (_, x0, z0, x1, z1, g0, g1) => {
    const ph = w.physics;
    const down = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    const bad = new Map<number, { n: number; far: number; at: string }>();
    let tops = 0;
    for (let x = x0; x < x1; x += STEP)
      for (let z = z0; z < z1; z += STEP) {
        const g = w.heightAt(x, z);
        if (g < g0 || g > g1 || OTHERS.some(([, ox, oz, r]) => Math.hypot(x - ox, z - oz) < r)) continue;
        down.origin.x = x;
        down.origin.y = g + HIGH;
        down.origin.z = z;
        // (not the rock, not a pole a man cannot stand on, not a fence: fences.world.test.ts looks at those)
        const h = ph.world.castRay(down, HIGH - LOW, true, undefined, undefined, undefined, undefined, (c) => !ph.terrainHandles.has(c.handle) && !ph.posts.has(c.handle) && !ph.fences.has(c.handle) && !!((c.collisionGroups() >>> 16) & 1));
        if (!h) continue;
        tops++;
        const y = g + HIGH - h.timeOfImpact;
        let d = Infinity;
        for (const [sx, sz] of SIDE) {
          const e = off(x + sx, y, z + sz);
          if (Math.abs(e) < Math.abs(d)) d = e;
          if (Math.abs(d) <= HAND) break;
        }
        if (Math.abs(d) <= HAND) continue;
        const e = bad.get(h.collider.handle);
        if (e) {
          e.n++;
          if (Math.abs(d) > Math.abs(e.far)) e.far = d;
        } else {
          const c = h.collider.translation();
          const s = h.collider.halfExtents();
          bad.set(h.collider.handle, { n: 1, far: d, at: `${s ? `box ${(s.x * 2).toFixed(1)} x ${(s.y * 2).toFixed(1)} x ${(s.z * 2).toFixed(1)}` : 'solid'} (${c.x.toFixed(1)}, ${c.y.toFixed(1)}, ${c.z.toFixed(1)}), at (${x.toFixed(1)}, ${z.toFixed(1)}) ${(y - g).toFixed(2)} m up` });
        }
      }
    expect(tops).toBeGreaterThan(20);
    // (a spot or two may fall in a crack or on a cut edge)
    const list = [...bad.values()].filter((e) => e.n > 2).sort((p, q) => q.n - p.n).map((e) => `${e.at}: ${e.n} spots, the drawing up to ${e.far.toFixed(2)} m off`);
    expect(list).toEqual([]);
  });

  /** What one jump gains (game/player.ts), and how far to the side it carries onto a thing that high. */
  const JUMP = 1.5;
  const REACHES = 1.2;
  // (not at the Halt: its platform is itself more than a man's height over the ground)
  it.each(PLACES.slice(0, -1))('%s: no way up onto a roof, jumping from thing to thing', (_, x0, z0, x1, z1, g0, g1) => {
    const ph = w.physics;
    const down = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    const nx = Math.round((x1 - x0) / STEP);
    const nz = Math.round((z1 - z0) / STEP);
    const top = new Float32Array(nx * nz);
    const on: (RAPIER.Collider | null)[] = [];
    const from = new Int32Array(nx * nz).fill(-2);
    const queue: number[] = [];
    for (let k = 0; k < nx * nz; k++) {
      const x = x0 + (k % nx) * STEP;
      const z = z0 + Math.floor(k / nx) * STEP;
      const g = w.heightAt(x, z);
      down.origin.x = x;
      down.origin.y = g + HIGH;
      down.origin.z = z;
      const h = ph.world.castRay(down, HIGH - 0.3, true, undefined, undefined, undefined, undefined, (c) => !ph.terrainHandles.has(c.handle) && !ph.posts.has(c.handle) && !!((c.collisionGroups() >>> 16) & 1));
      top[k] = h ? g + HIGH - h.timeOfImpact : g;
      on.push(h?.collider ?? null);
      if (h) continue;
      from[k] = -1;
      queue.push(k);
    }
    // (there is ground to start from, and there are things on it to get onto)
    expect(queue.length).toBeGreaterThan(1000);
    expect(on.filter(Boolean).length).toBeGreaterThan(100);
    const r = Math.ceil(REACHES / STEP);
    for (const k of queue) {
      const [ix, iz] = [k % nx, Math.floor(k / nx)];
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          const [jx, jz] = [ix + dx, iz + dz];
          if (jx < 0 || jz < 0 || jx >= nx || jz >= nz || Math.hypot(dx, dz) * STEP > REACHES) continue;
          const j = jz * nx + jx;
          if (from[j] !== -2 || top[j]! - top[k]! > JUMP) continue;
          from[j] = k;
          queue.push(j);
        }
    }
    // each thing got onto over head height: how many spots of it, and by what
    const got = new Map<number, { n: number; at: string }>();
    for (const k of queue) {
      const c = on[k];
      if (!c) continue;
      const [x, z] = [x0 + (k % nx) * STEP, z0 + Math.floor(k / nx) * STEP];
      const g = w.heightAt(x, z);
      const up = top[k]! - g;
      if (up < LOW + 0.3 || g < g0 || g > g1 || WAYS.some(([, a0, b0, a1, b1]) => x > a0 && x < a1 && z > b0 && z < b1)) continue;
      const e = got.get(c.handle);
      if (e) {
        e.n++;
        continue;
      }
      const way: string[] = [];
      for (let p = k; p >= 0; p = from[p]!) way.push(`(${(x0 + (p % nx) * STEP).toFixed(1)}, ${top[p]!.toFixed(1)}, ${(z0 + Math.floor(p / nx) * STEP).toFixed(1)})`);
      got.set(c.handle, { n: 1, at: `${up.toFixed(1)} m up by ${way.reverse().join(' ')}` });
    }
    expect([...got.values()].filter((e) => e.n > 2).map((e) => `${e.n} spots ${e.at}`)).toEqual([]);
  });
});
