// The ladders out of the Sorrow, on the land as baked: somebody can stand at
// the foot and at the head of each, nothing is in the climber's way, and from
// the head there is a way on. Needs the bake (npm run bake); skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Player } from '../game/player';
import { footRunner } from '../game/footrunner.node';
import { QUERY_WORLD_ONLY, RAPIER } from '../physics/physics';
import { ON_FOOT, wayOn } from '../physics/way-on';
import { along, BANK_LADDERS } from './bank-ladders';
import { hasBake, headlessWorld, type HeadlessWorld } from './headless.node';
import { RIVER_Y } from './layout';
import { walkMap } from './walk.node';

describe.skipIf(!hasBake())('the ladders on the banks of the Sorrow', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  it.each(BANK_LADDERS.map((l) => [l.id, l] as const))('%s', (_, l) => {
    const pl = new Player(w.physics, new THREE.Scene());
    pl.bed = w.heightAt;
    const run = footRunner(w.physics, pl);
    for (const [end, p] of [['foot', l.bottom], ['head', l.top]] as const) {
      w.physics.ensureTerrain({ x: p[0], y: p[1], z: p[2] });
      expect(run.place(p[0], p[1], p[2], l.yaw), `stands at the ${end}`).toBe(true);
      expect(Math.abs(run.pos.y - p[1]), `height at the ${end}`).toBeLessThan(1);
      // (and goes on standing there: off the bank itself he slid back in before he had hold of a rung)
      for (let i = 0; i < 180; i++) run.frame(1 / 60, l.yaw, false);
      expect(Math.hypot(run.pos.x - p[0], run.pos.z - p[2]), `still at the ${end}`).toBeLessThan(0.8);
    }
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let y = l.y0; y < l.y1 - 0.3; y += 0.3) {
      const [x0, z0] = along(l, y), [x1, z1] = along(l, y + 0.3);
      a.set(x0, y + 1.2, z0);
      b.set(x1, y + 1.5, z1).sub(a);
      const L = b.length();
      expect(w.physics.sphereCast(a, b.normalize(), 0.25, L, QUERY_WORLD_ONLY), `clear at ${y.toFixed(1)}`).toBeGreaterThan(L - 0.02);
    }
    expect(wayOn(w, { x: run.pos.x, y: run.pos.y, z: run.pos.z }, ON_FOOT), 'a way on from the head').toBe(true);
    run.leave();
  });
});

// Whoever goes in finds a way out: from everywhere one can stand in the river, on foot or by a ladder, without a jump.
// (Off Ma Hobb's wharf there was none for 95 m, and a bot stood in quest 9 until its time was up.)
describe.skipIf(!hasBake())('the Sorrow', () => {
  it('has a way out within 60 metres of wherever one stands in it', async () => {
    const w = await headlessWorld();
    const map = walkMap(w);
    const N = map.xs.length;
    const TOP = 15.5; // (over the band of steep bank)
    const near = (p: readonly number[], r: number, dy: number): number[] => {
      const out: number[] = [];
      for (let n = 0; n < N; n++) if (Math.hypot(map.xs[n]! - p[0]!, map.zs[n]! - p[2]!) < r && Math.abs(map.ys[n]! - p[1]!) < dy) out.push(n);
      return out;
    };
    const back: [number, number][][] = map.xs.map(() => []);
    map.to.forEach((row, n) => row.forEach((m, k) => m >= 0 && map.walk[n]! & (1 << k) && back[m]!.push([n, Math.hypot(map.xs[n]! - map.xs[m]!, map.zs[n]! - map.zs[m]!)])));
    // (over the river's bed one is borne at the chest: the bed may be three metres down)
    for (const l of BANK_LADDERS) for (const a of near(l.bottom, 1.6, 4)) for (const b of near(l.top, 1.6, 1.5)) back[b]!.push([a, l.y1 - l.y0]);
    const far = new Float64Array(N).fill(Infinity);
    const wet = (n: number) => map.ys[n]! < RIVER_Y - 0.3 && Math.abs(w.heightAt(map.xs[n]!, map.zs[n]!) - map.ys[n]!) < 0.6;
    // (a hole in the bed too steep to walk out of is floated over: two metres under his boots there)
    for (let n = 0; n < N; n++)
      if (wet(n) && map.ys[n]! < 7 && map.to[n]!.every((m) => m < 0)) for (const m of near([map.xs[n]!, map.ys[n]!, map.zs[n]!], 1.5, 1.5)) if (m !== n && wet(m)) back[m]!.push([n, 1.4]);
    // out is any ground over the bank that joins the rest of the canyon, not a ledge of its own
    let joined = new Uint8Array(N);
    for (const l of BANK_LADDERS) {
      const seen = new Uint8Array(N);
      const q = [map.near(l.top[0], l.top[1], l.top[2]).n];
      seen[q[0]!] = 1;
      for (let i = 0; i < q.length; i++) for (const [k] of back[q[i]!]!) if (!seen[k]) (seen[k] = 1), q.push(k);
      if (q.length > joined.reduce((a, v) => a + v, 0)) joined = seen;
    }
    const lists: number[][] = [[]];
    for (let n = 0; n < N; n++) if (joined[n] && map.ys[n]! >= TOP && map.ys[n]! < 40) (far[n] = 0), lists[0]!.push(n);
    for (let d = 0; d < lists.length; d++)
      for (const n of lists[d] ?? []) {
        if (far[n]! < d) continue;
        for (const [k, c] of back[n]!) if (far[n]! + c < far[k]! - 1e-6) (far[k] = far[n]! + c), (lists[Math.floor(far[k]!)] ??= []).push(k);
      }
    const none = new Map<string, string>();
    let stood = 0;
    for (let n = 0; n < N; n++) {
      if (!wet(n)) continue;
      stood++;
      const [x, z] = [map.xs[n]!, map.zs[n]!];
      const cell = `${Math.floor(x / 20) * 20}, ${Math.floor(z / 20) * 20}`;
      if (far[n]! > 60 && far[n]! > parseFloat(none.get(cell) ?? '0')) none.set(cell, `${far[n]!.toFixed(0)} m from ${x}, ${map.ys[n]!.toFixed(1)}, ${z}`);
    }
    expect([...none.values()]).toEqual([]);
    expect(stood).toBeGreaterThan(5000);
  }, 900_000);
});
