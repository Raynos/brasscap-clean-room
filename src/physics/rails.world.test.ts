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

  // (Town's walks: he stepped up onto the rail at (211, 121, 266), walked off its far side and fell 88 m)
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

  // (the steep piece in the corner leaned back from its upper post and stood 0.1 m high there: he climbed over it. And
  // past it five metres were open: two of these slid along the rail and off its end)
  it.each([
    [135, 209.59, 265.21],
    [116, 209.78, 264.62],
    [116, 209.99, 265.07],
  ])('Perdition, down the bank at %s degrees from (%s, %s): the guards round the corner hold him too', (deg, x, z) => {
    w.physics.ensureTerrain({ x, y: 122, z });
    w.physics.step();
    const me = footRunner(w.physics);
    const y = w.physics.groundY(x, 124, z, 6);
    expect(y).toBeGreaterThan(121);
    expect(me.place(x, y, z, 0)).toBe(true);
    const yaw = (deg * Math.PI) / 180;
    let last = '';
    for (let t = 0; t < 4; t += DT) {
      w.physics.ensureTerrain(me.pos);
      me.frame(DT, yaw, true);
      if (me.player.grounded && me.pos.y > y - 4) last = me.pos.toArray().map((v) => v.toFixed(2)).join(', ');
    }
    const ends = me.pos.y;
    me.leave();
    expect(ends, `last footing ${last}`).toBeGreaterThan(y - 4);
  }, 120_000);
});
