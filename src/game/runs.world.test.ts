// "Two in three straight runs ended stopped dead" (docs/V3-MASTER-PLAN.md
// section 4): eighty runs, eight headings from each of the ten hitching
// posts, on the world as built. No run may end on something a person would
// have gone over, round or along. The barriers that remain are counted too,
// so the judge cannot hide a fault by calling it a wall. Needs the bake.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { GROUP, GROUPS_PLAYER, QUERY_WORLD_ONLY, RAPIER } from '../physics/physics';
import { chamber } from '../world/mines';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import { footRunner } from './footrunner.node';
import { mareBody, mareRunner } from './marerunner.node';
import { say, straightRuns, type Runner, type RunsReport, type Stop } from './runs.node';

const BUNKS_Y = chamber('hollow').floorY;
const snags = (r: RunsReport) => r.stops.filter((s) => s.kind === 'snag').map(say);

/**
 * A stop at a guard over a drop is a fall that did not happen, not a wall in the way (three walks at Perdition ended
 * 40 to 65 m down until a rail stopped being a step). Those are counted apart, by two things measured here from the
 * world alone, so that nothing else can hide among them:
 *   `rail`  the first solid the whole body meets along the stick is a guard (a RAIL collider);
 *   `drop`  how far under its feet the ground lies past that guard, metres: 1.5 m past it, or 3 m where the guard stands
 *           a stride back from the lip, as a rope along an open rim does.
 */
const GUARD = { past: [1.5, 3], drop: 3 } as const;
const IDENT = { x: 0, y: 0, z: 0, w: 1 };
type Met = { rail: boolean; drop: number };
function met(w: HeadlessWorld, at: { x: number; y: number; z: number; deg: number }, body: Pick<Runner, 'radius' | 'height'>): Met {
  const ph = w.physics;
  const yaw = (at.deg * Math.PI) / 180;
  const dir = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  ph.ensureTerrain(at);
  ph.step();
  const r = body.radius * 0.9;
  const half = body.height / 2 - r;
  const back = 0.3;
  const from = { x: at.x - dir.x * back, y: at.y + 0.12 + body.height / 2, z: at.z - dir.z * back };
  const h = ph.world.castShape(from, IDENT, dir, new RAPIER.Capsule(half, r), 0, back + 0.6, false, undefined, GROUPS_PLAYER);
  if (!h || h.collider.collisionGroups() >>> 16 !== GROUP.RAIL) return { rail: false, drop: 0 };
  let drop = -Infinity;
  for (const d of GUARD.past) {
    const on = h.time_of_impact - back + r + d;
    const past = new THREE.Vector3(at.x + dir.x * on, at.y + 1.5, at.z + dir.z * on);
    ph.ensureTerrain(past);
    ph.step();
    const g = ph.raycast(past, new THREE.Vector3(0, -1, 0), 300, QUERY_WORLD_ONLY);
    drop = Math.max(drop, at.y - (g ? g.point.y : w.heightAt(past.x, past.z)));
  }
  return { rail: true, drop };
}
/** The runs with no way past, in two lists: at a guard over a drop, and all the others. (One with a way round it is a snag still, guard or not.) */
function barriers(w: HeadlessWorld, r: RunsReport, body: Pick<Runner, 'radius' | 'height'>): { guards: (Stop & Met)[]; walls: Stop[] } {
  const guards: (Stop & Met)[] = [];
  const walls: Stop[] = [];
  for (const s of r.stops.filter((q) => q.kind === 'barrier')) {
    const m = met(w, s, body);
    if (m.rail && m.drop > GUARD.drop) guards.push({ ...s, ...m });
    else walls.push(s);
  }
  console.log(`no way past: ${walls.length} walls and rock; stopped at a guard over a drop, ${guards.length}:\n${guards.map((s) => `  ${say(s)}; ${s.drop.toFixed(1)} m down past it`).join('\n')}`);
  return { guards, walls };
}

describe('straight runs from every post', () => {
  it('has the baked world to run in (npm run bake): nothing below may be skipped quietly', () => {
    expect(hasBake()).toBe(true);
  });
});

describe.skipIf(!hasBake())('straight runs from every post, in the world as built', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  it('on foot: eighty start, and none ends on a snag', () => {
    const body = footRunner(w.physics);
    const r = straightRuns(w.physics, w.heightAt, body);
    expect(r.asked).toBe(80);
    expect(r.missing).toEqual([]);
    expect(snags(r)).toEqual([]);
    const { guards, walls } = barriers(w, r, body);
    // (30 on 2026-12-22 with the guards over a drop among them: rock faces, corners of buildings)
    expect(walls.length, walls.map(say).join('\n')).toBeLessThanOrEqual(31);
    for (const s of guards) {
      expect(s.rail, say(s)).toBe(true);
      expect(s.drop, say(s)).toBeGreaterThan(GUARD.drop);
    }
    // (2000 until 2026-12-23: metres flown off an open rim counted as run. With the rims closed he makes 1977.)
    expect(r.metres).toBeGreaterThan(1950);
  }, 900_000);

  it('a guard on flat ground is no guard over a drop, and nor is a wall at an edge', () => {
    const body = { radius: 0.3, height: 1.72 };
    const y = w.heightAt(430, 250);
    w.physics.ensureTerrain({ x: 430, y, z: 250 });
    const put = (x: number, py: number, z: number, group: number) => {
      const c = w.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.6, 0.05).setTranslation(x, py + 0.6, z).setCollisionGroups((group << 16) | 0xffff));
      w.physics.step();
      return c;
    };
    const flat = put(430, y, 250.5, GROUP.RAIL);
    const a = met(w, { x: 430, y, z: 250, deg: 0 }, body);
    expect(a.rail).toBe(true);
    expect(a.drop).toBeLessThan(GUARD.drop);
    w.physics.world.removeCollider(flat, false);
    const wall = put(430, y, 250.5, GROUP.WORLD);
    expect(met(w, { x: 430, y, z: 250, deg: 0 }, body).rail).toBe(false);
    w.physics.world.removeCollider(wall, false);
  });

  // headings nobody tuned on: a few odd corners are left, and may not grow
  it('on foot, off other headings: no more than one run in twenty ends on a snag, and none goes over a railed edge', () => {
    const all = [0, 0.13, 0.45].map((skew) => straightRuns(w.physics, w.heightAt, footRunner(w.physics), undefined, skew));
    expect(all.flatMap((r) => r.missing)).toEqual([]);
    // (the open rims far from any route are left as the land made them, world/rails-data.ts: a fall there is his own.
    // Where a guard stands he may not go over it without meaning to.)
    const falls = all.flatMap((r) => r.falls);
    const sayFall = (f: (typeof falls)[number]) => `${f.post} ${f.deg} deg: ${f.down} m from (${f.x}, ${f.y}, ${f.z}), ${f.rail ? `over ${f.rail}` : 'an open rim'}`;
    expect(falls.filter((f) => f.rail).map(sayFall)).toEqual([]);
    const s = all.flatMap(snags);
    console.log(`off other headings, on something he should have passed: ${s.length}\n${s.join('\n')}`);
    expect(s.length, s.join('\n')).toBeLessThanOrEqual(all.reduce((n, r) => n + r.asked, 0) / 20);
    expect(falls.length, falls.map(sayFall).join('\n')).toBeLessThanOrEqual(0);
  }, 900_000);

  // the Judge's three stops of round 1
  describe('where the Judge stopped', () => {
    /** Where he is after `secs` of holding the stick along `deg`, from (x, z) with feet near `y`; and the lowest he got. */
    const walk = (x: number, y: number, z: number, deg: number, secs: number) => {
      const body = footRunner(w.physics);
      w.physics.ensureTerrain({ x, y, z });
      const yaw = (deg * Math.PI) / 180;
      expect(body.place(x, y, z, yaw), `stand at ${x}, ${y}, ${z}`).toBe(true);
      let low = body.pos.y;
      for (let t = 0; t < secs; t += 1 / 60) {
        w.physics.ensureTerrain(body.pos);
        body.frame(1 / 60, yaw, true);
        low = Math.min(low, body.pos.y);
      }
      const at = body.pos.clone();
      body.frame(1 / 60, yaw, false);
      body.leave();
      return { at, low };
    };

    it('at the Needles he goes between the corral and the tent', () => {
      expect(walk(425, w.heightAt(425, 53.4), 53.4, 270, 2).at.x).toBeLessThan(419.5);
    });

    it('in the Hollow he stops at the front of the bunks, not in the middle of one', () => {
      for (const z of [58.05, 59.95, 60.3]) expect(walk(126.8, BUNKS_Y, z, 270, 1.5).at.x, `z ${z}`).toBeGreaterThan(124.7);
    });

    it('at Perdition there is no way off the edge between the hotel and the livery', () => {
      const fell: string[] = [];
      for (const [x, z] of [[197, 279], [198.6, 278.6], [197, 281.4]] as const) {
        let went = 0;
        for (let deg = 0; deg < 360; deg += 15) {
          const r = walk(x, w.heightAt(x, z), z, deg, 2.2);
          went = Math.max(went, Math.hypot(r.at.x - x, r.at.z - z));
          if (r.low < 118 && r.at.x > 196 && r.at.x < 203) fell.push(`from ${x}, ${z} heading ${deg}: at ${r.at.toArray().map((v) => v.toFixed(1))}`);
        }
        expect(went, `from ${x}, ${z} he gets nowhere`).toBeGreaterThan(1);
      }
      expect(fell).toEqual([]);
    }, 120_000);
  });

  it('a body the size of the mare, on the shared helper', () => {
    const body = mareBody(w.physics);
    const r = straightRuns(w.physics, w.heightAt, body);
    expect(r.asked).toBe(80);
    expect(r.missing).toEqual([]);
    expect(snags(r).length, snags(r).join('\n')).toBeLessThanOrEqual(2);
    const { guards, walls } = barriers(w, r, body);
    expect(walls.length, walls.map(say).join('\n')).toBeLessThanOrEqual(44);
    for (const s of guards) {
      expect(s.rail, say(s)).toBe(true);
      expect(s.drop, say(s)).toBeGreaterThan(GUARD.drop);
    }
    // (2500 until 2026-12-23, for the same reason: 2466 with the rims closed, 2496 without the new guards)
    // (2440 till the twelfth, 2430 now. Compared run by run: from the Needles at 322 she no longer goes over the rim, 27 m
    // down; from Candlewick at 322 and Underhalt at 97 she meets something solid sooner. The other 77 are the same.)
    expect(r.metres).toBeGreaterThan(2420);
  }, 900_000);

  describe('on the mare', () => {
    let r: RunsReport;
    beforeAll(() => {
      vi.stubGlobal('location', { search: '' }); // (horse.ts reads its cheat switch there)
      r = straightRuns(w.physics, w.heightAt, mareRunner(w.physics, w.heightAt));
    }, 900_000);

    it('eighty start', () => {
      expect(r.asked).toBe(80);
      expect(r.missing).toEqual([]);
    });

    // (42 of 80 on 2026-12-22, before horse.ts moved her through physics/stride.ts)
    it('no more than two end on a snag', () => {
      expect(snags(r).length, snags(r).join('\n')).toBeLessThanOrEqual(2);
    });

    // headings nobody tuned on: 6 of 160 on 2026-12-22 in the carved rock, all in tight corners (13 before: an edge that turned
    // her off the stick's way had her reined to a walk, as if the rider had hauled her round)
    it('off other headings, no more than one run in twenty', () => {
      const w2 = mareRunner(w.physics, w.heightAt);
      const s = [0, 0.45].flatMap((skew) => snags(straightRuns(w.physics, w.heightAt, w2, undefined, skew)));
      expect(s.length, s.join('\n')).toBeLessThanOrEqual(8);
    }, 900_000);
  });
});
