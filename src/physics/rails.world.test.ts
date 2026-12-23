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
  // (116 and 142 degrees wait for Town's guards on the lip: there he walks out past the end of one, on the ground)
  it.each([135])('Perdition, stick held at %s degrees: nobody goes off the terrace', (deg) => {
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
    expect(me.pos.y, `last footing ${last}`).toBeGreaterThan(from - 12);
  }, 120_000);
});
