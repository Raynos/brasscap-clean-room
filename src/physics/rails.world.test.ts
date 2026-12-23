// Guard rails in the built world: a player who holds the stick at one from the hitching post never goes over it.
import { beforeAll, describe, expect, it } from 'vitest';
import { footRunner } from '../game/footrunner.node';
import { POSTS, travelSpotAt } from '../game/rpg/posts';
import { straightRuns } from '../game/runs.node';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';

const DT = 1 / 60;

describe.skipIf(!hasBake())('a guard where the ground rises just inside it', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    w = await headlessWorld();
  }, 900_000);

  // (Town's walks: he stepped up onto the rail, walked off its far side and fell 88 m)
  it.each([116, 135, 142])('Perdition, stick held at %s degrees: nobody goes off the terrace', (deg) => {
    const post = POSTS.find((p) => p.id.includes('perdition'))!;
    const s = travelSpotAt(post.id, w.heightAt)!;
    const me = footRunner(w.physics);
    expect(me.place(s.x, s.y, s.z, s.yaw)).toBe(true);
    const yaw = (deg * Math.PI) / 180;
    const from = me.pos.y;
    let last = '';
    for (let t = 0; t < 14; t += DT) {
      me.frame(DT, yaw, true);
      if (me.player.grounded) last = me.pos.toArray().map((v) => v.toFixed(2)).join(', ');
      if (me.pos.y < from - 12) break;
    }
    const ends = me.pos.y;
    me.leave();
    expect(ends, `last footing ${last}`).toBeGreaterThan(from - 12);
  }, 120_000);

  // (straight at the coach road's rail it held; run along it, where the ground was higher inside than under it, he was
  // lifted over)
  it.each([230, 232.5, 236, 240, 244, 248, 252, 256, 260, 264])('Perdition, on the coach road at z %s, whichever way he runs: nobody goes over its rail', (z) => {
    const ph = w.physics;
    const x = z < 234 ? 211 : z < 246 ? 209 : 206;
    ph.ensureTerrain({ x, y: 124, z });
    ph.step();
    const y = ph.groundY(x, z < 234 ? 129 : z < 246 ? 128 : 125.5, z, 9);
    // (past 120 degrees from its upper end he runs off up the road, to where this rail does not reach)
    for (let deg = 30; deg <= (z < 234 ? 120 : 150); deg += 15) {
      const me = footRunner(ph);
      expect(me.place(x, y, z, 0)).toBe(true);
      let last = me.pos.toArray();
      let [wx, wz] = [x, z];
      for (let i = 0; i < 300 && me.pos.y > last[1]! - 6; i++) {
        me.frame(DT, (deg * Math.PI) / 180, true);
        if (me.player.grounded) last = me.pos.toArray();
        if (i % 40 !== 39) continue;
        // (he stands at it: nothing more will come)
        if (me.player.grounded && Math.hypot(me.pos.x - wx, me.pos.z - wz) < 0.05) break;
        [wx, wz] = [me.pos.x, me.pos.z];
      }
      const fell = last[1]! - me.pos.y;
      me.leave();
      expect(fell, `heading ${deg}, last footing ${last.map((v) => v.toFixed(1))}`).toBeLessThan(6);
    }
  }, 240_000);

  /** Off with him from (x, z), from under `top`, along every fifteenth degree from `a` to `b`: the ones that went over an edge. */
  const fan = (x: number, top: number, z: number, a: number, b: number): string[] => {
    const ph = w.physics;
    ph.ensureTerrain({ x, y: top, z });
    ph.step();
    const y = ph.groundY(x, top, z, 9);
    const over: string[] = [];
    for (let deg = a; deg <= b; deg += 15) {
      const me = footRunner(ph);
      expect(me.place(x, y, z, 0), `stand at ${x}, ${y}, ${z}`).toBe(true);
      let last = me.pos.toArray();
      let [wx, wz] = [x, z];
      for (let i = 0; i < 300 && me.pos.y > last[1]! - 6; i++) {
        ph.ensureTerrain(me.pos);
        me.frame(DT, (deg * Math.PI) / 180, true);
        if (me.player.grounded) last = me.pos.toArray();
        if (i % 40 !== 39) continue;
        if (me.player.grounded && Math.hypot(me.pos.x - wx, me.pos.z - wz) < 0.05) break;
        [wx, wz] = [me.pos.x, me.pos.z];
      }
      if (last[1]! - me.pos.y >= 6) over.push(`${deg} deg, last footing ${last.map((v) => v.toFixed(1))}`);
      me.leave();
    }
    return over;
  };

  // (the scan's guards stood at the foot of the bank over the road's upper end: he came off its crest onto their tops)
  it.each([
    [214, 137, 209],
    [215, 135, 212],
    [215, 134, 215],
    [215, 133, 218],
    [214, 132, 221],
  ])('Perdition, over the upper end of the coach road at (%s, %s, %s): the crest of the bank holds him', (x, top, z) => {
    expect(fan(x, top, z, 0, 180)).toEqual([]);
  }, 240_000);

  // (runs.world.test.ts goes by 32 headings from each post, and which of them find a gap a body wide changes from one run
  // to the next: this one goes by 72)
  it('from every post, along every fifth degree: nobody goes over a rim', () => {
    const over: string[] = [];
    for (let deg = 0; deg < 45; deg += 5) {
      const r = straightRuns(w.physics, w.heightAt, footRunner(w.physics), undefined, (deg * Math.PI) / 180);
      expect(r.asked).toBe(80);
      expect(r.missing).toEqual([]);
      over.push(...r.falls.map((f) => `${f.post} ${f.deg} deg: ${f.down} m from (${f.x}, ${f.y}, ${f.z}), ${f.rail ? `over ${f.rail}` : 'an open rim'}`));
    }
    expect(over).toEqual([]);
  }, 900_000);

  // (a metre was open between two guards of the pit in its north side, and eight along the rim west of it)
  it.each([
    [147.5, 252, 212],
    [150, 252, 211.5],
    [133, 252, 203.5],
  ])('Boot Hill, by its north rim at (%s, %s, %s): nobody goes over', (x, top, z) => {
    expect(fan(x, top, z, 90, 270)).toEqual([]);
  }, 240_000);

  // the stair towers: over the rail of a landing he hopped with the stick held, fifty metres up
  // (`k`: how far up from the shelf at 50 m to the bench)
  const benchTop = (): number => w.heightAt(209.4, 277.15) + 0.08;
  it.each([
    ['the shelf under Perdition', 230.6, 0],
    ['half way up the upper tower', 222.6, 0.5],
    ['the head of the upper tower', 222.6, 1],
  ])('%s: he stays on the stairs', (_, x, k) => {
    expect(fan(x, 51.5 + (benchTop() - 50) * k, 277.15, 0, 345)).toEqual([]);
  }, 240_000);

  it("the head of the lineman's stair: he stays on it", () => {
    expect(fan(93.8, w.heightAt(93.8, 39.6) + 1.5, 45.4, 0, 345)).toEqual([]);
  }, 240_000);

  it('and a flight still takes him up, in either lane', () => {
    const H = (benchTop() - 50) / 24;
    const climb = (x: number, y: number, z: number, deg: number): number => {
      const me = footRunner(w.physics);
      w.physics.ensureTerrain({ x, y, z });
      w.physics.step();
      expect(me.place(x, w.physics.groundY(x, y + 1.5, z, 9), z, (deg * Math.PI) / 180), `stand at ${x}, ${y}, ${z}`).toBe(true);
      const from = me.pos.y;
      for (let i = 0; i < 90; i++) me.frame(DT, (deg * Math.PI) / 180, true);
      const up = me.pos.y - from;
      me.leave();
      return up;
    };
    expect(climb(222.6 + 1.52, 50 + 12 * H, 276.9, 180)).toBeGreaterThan(H * 0.9);
    expect(climb(222.6 - 1.52, 50 + 13 * H, 271.7, 0)).toBeGreaterThan(H * 0.9);
  }, 240_000);

  // (where a hand-set guard meets the next: end to end he climbed the seam)
  it.each([
    ['the Needles, where the rope turns up the bank', 440.4, 254, 65],
    ['the Needles, half way up it', 441.6, 254.5, 64],
    ['Perdition, between 17 and 18', 172.4, 123, 285.8],
    ['Perdition, by the head of the River Stair', 209, 122.8, 276.9],
    ['the Draw, at the lip over the coach road', 217.6, 134, 211.5],
    ['Boot Hill, by the pit', 149.6, 252, 210.2],
    ['the Boot Hill road, by the first lap', 129.6, 252.5, 200.6],
    ['the Boot Hill road, at the corner', 120.4, 252, 192.2],
  ] as const)('the joint at %s holds', (_, x, top, z) => {
    expect(fan(x, top, z, 0, 345)).toEqual([]);
  }, 240_000);

  // (from the livery's corner to the River Stair, and the gangway he hopped off with the stick held)
  it.each([
    [205, 125, 273],
    [208, 125, 273],
    [210, 124, 274.5],
    [207.8, 122.8, 277.4],
    [211.5, 122.5, 277.15],
    [217, 122.5, 277.15],
  ])('Perdition, at the end of the street at (%s, %s, %s), whichever way he runs: nobody goes over the edge', (x, top, z) => {
    expect(fan(x, top, z, 0, 345)).toEqual([]);
  }, 240_000);
});
