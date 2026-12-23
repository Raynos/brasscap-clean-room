// Guard rails in the built world: a player who holds the stick at one from the hitching post never goes over it.
import { beforeAll, describe, expect, it } from 'vitest';
import { footRunner } from '../game/footrunner.node';
import { POSTS, travelSpotAt } from '../game/rpg/posts';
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
});
