// A hundred and twelve small things off the road: each can be walked to and stands free, none is solid or near what the
// speed agents count, and somebody who wanders off the road does come by one.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Rng } from '../../core/noise';
import { RAPIER } from '../../physics/physics';
import { headlessWorld } from '../../world/headless.node';
import { loadHeightField } from '../../world/heightfield.node';
import { ROADS } from '../../world/roads';
import { ACTIVITIES } from '../data/activities';
import { COLLECTIBLES } from '../data/collectibles';
import { CONTAINERS } from '../data/containers';
import { extraSiteProblems, SITE_NEEDS_Y_BELOW, WalkPatches } from '../data/extras-sites';
import { getDef } from '../data';
import { ROADSIDE } from '../data/roadside';
import { VISTAS } from '../data/vistas';
import { PLACES, WAYSIDE, waysideId, type WaysideKind } from '../data/wayside';
import { lie, WAYSIDE_CULL } from './wayside';
import { waysideModel } from './wayside-art';

const hf = loadHeightField()!;
const H = (x: number, z: number) => hf.heightAt(x, z);
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
const at = PLACES.map((p) => [p[2], p[3], p[5] ?? H(p[2], p[3])] as const);
const street = ROADS.find((r) => r.id === 'main_street')!.pts;
const toSegment = (x: number, z: number, a: readonly number[], b: readonly number[]) => {
  const ex = b[0]! - a[0]!, ez = b[1]! - a[1]!;
  const t = Math.max(0, Math.min(1, ((x - a[0]!) * ex + (z - a[1]!) * ez) / (ex * ex + ez * ez)));
  return far([x, z], [a[0]! + ex * t, a[1]! + ez * t]);
};

describe('small things off the road', () => {
  let world: Awaited<ReturnType<typeof headlessWorld>>;
  beforeAll(async () => {
    await RAPIER.init();
    world = await headlessWorld();
  }, 60000);

  it('has every text of every kind once', () => {
    const ids = PLACES.map(waysideId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(Object.values(WAYSIDE).reduce((n, d) => n + d.texts.length, 0));
    for (const p of PLACES) expect(WAYSIDE[p[0]].texts[p[1]], waysideId(p)).toBeDefined();
  });

  it('gives what the game knows', () => {
    for (const d of Object.values(WAYSIDE)) for (const t of d.texts) for (const i of t.take?.reward.items ?? []) if (i.id !== '$') expect(getDef(i.id), i.id).toBeDefined();
  });

  it('keeps the river’s texts by the river and the mesa’s on the mesa', () => {
    PLACES.forEach((p, i) => {
      const only = WAYSIDE[p[0]].texts[p[1]]!.only;
      if (only) expect(at[i]![2] < 60 ? 'low' : 'high', waysideId(p)).toBe(only);
    });
  });

  it('stands each where it can be walked to, with room round it', () => {
    const patches = new WalkPatches(hf);
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const bad: string[] = [];
    PLACES.forEach((p, i) => {
      const [x, z, y] = at[i]!;
      const wrong = extraSiteProblems(hf, patches, { x, z, ...(y < SITE_NEEDS_Y_BELOW ? { y } : {}) }, { maxSlope: 22 });
      if (Math.abs(H(x, z) - y) > 0.4) wrong.push(`ground is ${H(x, z).toFixed(1)}`);
      if (world.physics.raycast(from.set(x, y + 9, z), to.set(0, -1, 0), 8.6)) wrong.push('under or in something');
      for (let k = 0; k < 10; k++) if (world.physics.raycast(from.set(x, y + 0.7, z), to.set(Math.cos(k * 0.628), 0, Math.sin(k * 0.628)), 1.5)) wrong.push('against something');
      if (wrong.length) bad.push(`${waysideId(p)}: ${wrong.join(', ')}`);
    });
    expect(bad).toEqual([]);
  });

  it('is off every road, and never drawn from Main Street', () => {
    PLACES.forEach((p, i) => {
      const [x, z, y] = at[i]!;
      if (y > 200) expect(toSegment(x, z, street[0]!, street[1]!), waysideId(p)).toBeGreaterThan(WAYSIDE_CULL);
      for (const r of ROADS) for (let k = 1; k < r.pts.length; k++) expect(toSegment(x, z, r.pts[k - 1]!, r.pts[k]!), `${waysideId(p)} on ${r.id}`).toBeGreaterThan(r.width / 2 + 3);
    });
  });

  it('draws little: four hundred triangles or so each, a few kinds at once', () => {
    let most = 0;
    for (const k of Object.keys(WAYSIDE) as WaysideKind[]) {
      const g = waysideModel(k);
      expect((g.index?.count ?? g.getAttribute('position').count) / 3, k).toBeLessThan(1000);
      g.dispose();
    }
    for (const [x, z, y] of at) most = Math.max(most, new Set(PLACES.filter((_, i) => far(at[i]!, [x, z]) < WAYSIDE_CULL && Math.abs(at[i]![2] - y) < 60).map((p) => p[0])).size);
    expect(most).toBeLessThanOrEqual(9);
  });

  it('lies on a slope as the slope lies', () => {
    expect(lie(1, 0.3, 0, true)).toEqual({ yaw: 1, tilt: 0 });
    const on = lie(1, 0.3, -0.2, false);
    // its own up, turned and tipped, is the ground's
    const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(on.tilt, on.yaw, 0, 'YXZ'));
    const n = new THREE.Vector3(-0.3, 1, 0.2).normalize();
    expect(up.distanceTo(n)).toBeLessThan(1e-6);
  });

  it('meets a wanderer: from most places off the road something is within fifty steps', () => {
    const patches = new WalkPatches(hf);
    const things = [
      ...at.map(([x, z, y]) => [x, z, y]),
      ...[...CONTAINERS, ...COLLECTIBLES, ...ROADSIDE, ...ACTIVITIES.map((a) => a.start)].map((c) => [c.x, c.z, c.y ?? H(c.x, c.z)]),
      ...VISTAS.map((v) => [v.stand[0], v.stand[2], v.stand[1]]),
    ];
    const rng = new Rng(77);
    let n = 0;
    let met = 0;
    for (let k = 0; k < 6000 && n < 400; k++) {
      const x = 8 + rng.next() * 484, z = 8 + rng.next() * 484, y = H(x, z);
      if (x > 170 && x < 300 && z > 20 && z < 260) continue; // town, the Halt
      if (extraSiteProblems(hf, patches, { x, z, ...(y < SITE_NEEDS_Y_BELOW ? { y } : {}) }, { maxSlope: 22 }).length) continue;
      n++;
      if (things.some((t) => far(t, [x, z]) < 36 && Math.abs(t[2]! - y) < 25)) met++;
    }
    expect(n).toBeGreaterThan(200);
    if (process.env.SAY) process.stderr.write(`met ${met} of ${n}\n`);
    expect(met / n).toBeGreaterThan(0.85);
  });
});
