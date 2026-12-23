// "Two in three straight runs ended stopped dead" (docs/V3-MASTER-PLAN.md
// section 4): eighty runs, eight headings from each of the ten hitching
// posts, on the world as built. No run may end on something a person would
// have gone over, round or along. The barriers that remain are counted too,
// so the judge cannot hide a fault by calling it a wall. Needs the bake.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RAPIER } from '../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import { footRunner } from './footrunner.node';
import { mareBody, mareRunner } from './marerunner.node';
import { say, straightRuns, type RunsReport } from './runs.node';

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
  }, 900_000);

  it('on foot: eighty start, and none ends on a snag', () => {
    const r = straightRuns(w.physics, w.heightAt, footRunner(w.physics));
    expect(r.asked).toBe(80);
    expect(r.missing).toEqual([]);
    expect(snags(r)).toEqual([]);
    // (30 on 2026-12-22: rock faces, corners of buildings, rails over a drop)
    expect(barriers(r)).toBeLessThanOrEqual(32);
    expect(r.metres).toBeGreaterThan(2000);
  }, 900_000);

  // headings nobody tuned on: a few odd corners are left, and may not grow
  it('on foot, off other headings: no more than one run in twenty ends on a snag', () => {
    const all = [0, 0.45].map((skew) => straightRuns(w.physics, w.heightAt, footRunner(w.physics), undefined, skew));
    expect(all.flatMap((r) => r.missing)).toEqual([]);
    const s = all.flatMap(snags);
    expect(s.length, s.join('\n')).toBeLessThanOrEqual(8);
  }, 900_000);

  it('a body the size of the mare, on the shared helper', () => {
    const r = straightRuns(w.physics, w.heightAt, mareBody(w.physics));
    expect(r.asked).toBe(80);
    expect(r.missing).toEqual([]);
    expect(snags(r).length, snags(r).join('\n')).toBeLessThanOrEqual(2);
    expect(barriers(r)).toBeLessThanOrEqual(44);
    expect(r.metres).toBeGreaterThan(2500);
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
