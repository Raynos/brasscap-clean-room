// "Two in three straight runs ended stopped dead" (docs/V3-MASTER-PLAN.md
// section 4): eighty runs, eight headings from each of the ten hitching
// posts, on the world as built. No run may end on something a person would
// have gone over, round or along. The barriers that remain are counted too,
// so the judge cannot hide a fault by calling it a wall. Needs the bake.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RAPIER } from '../physics/physics';
import { chamber } from '../world/mines';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import { footRunner } from './footrunner.node';
import { mareBody, mareRunner } from './marerunner.node';
import { say, straightRuns, type RunsReport } from './runs.node';

const BUNKS_Y = chamber('hollow').floorY;
const snags = (r: RunsReport) => r.stops.filter((s) => s.kind === 'snag').map(say);
const barriers = (r: RunsReport) => r.stops.filter((s) => s.kind === 'barrier').length;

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
  }, 120_000);

  it('on foot: eighty start, and none ends on a snag', () => {
    const r = straightRuns(w.physics, w.heightAt, footRunner(w.physics));
    expect(r.asked).toBe(80);
    expect(r.missing).toEqual([]);
    expect(snags(r)).toEqual([]);
    // (30 on 2026-12-22: rock faces, corners of buildings, rails over a drop)
    expect(barriers(r)).toBeLessThanOrEqual(32);
    expect(r.metres).toBeGreaterThan(2000);
  }, 180_000);

  // headings nobody tuned on: a few odd corners are left, and may not grow
  it('on foot, off other headings: no more than one run in twenty ends on a snag', () => {
    const all = [0, 0.45].map((skew) => straightRuns(w.physics, w.heightAt, footRunner(w.physics), undefined, skew));
    expect(all.flatMap((r) => r.missing)).toEqual([]);
    const s = all.flatMap(snags);
    expect(s.length, s.join('\n')).toBeLessThanOrEqual(8);
  }, 240_000);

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
      for (const [x, z] of [[197, 279], [198.6, 278.6], [197, 281.4]] as const)
        for (let deg = 0; deg < 360; deg += 15) {
          const r = walk(x, w.heightAt(x, z), z, deg, 2.2);
          if (r.low < 118 && r.at.x > 196 && r.at.x < 203) fell.push(`from ${x}, ${z} heading ${deg}: at ${r.at.toArray().map((v) => v.toFixed(1))}`);
        }
      expect(fell).toEqual([]);
    }, 120_000);
  });

  it('a body the size of the mare, on the shared helper', () => {
    const r = straightRuns(w.physics, w.heightAt, mareBody(w.physics));
    expect(r.asked).toBe(80);
    expect(r.missing).toEqual([]);
    expect(snags(r).length, snags(r).join('\n')).toBeLessThanOrEqual(2);
    expect(barriers(r)).toBeLessThanOrEqual(44);
    expect(r.metres).toBeGreaterThan(2500);
  }, 180_000);

  describe('on the mare', () => {
    let r: RunsReport;
    beforeAll(() => {
      vi.stubGlobal('location', { search: '' }); // (horse.ts reads its cheat switch there)
      r = straightRuns(w.physics, w.heightAt, mareRunner(w.physics, w.heightAt));
    }, 180_000);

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
    }, 240_000);
  });
});
