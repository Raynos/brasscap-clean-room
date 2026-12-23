// The world stamp and the designed spots, in the world as built (docs/SAVES.md).
// Needs the bake (npm run bake); skipped without it, like the other world tests.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Player } from '../game/player';
import { POSTS, travelSpotAt } from '../game/rpg/posts';
import { newGame } from '../game/rules/player-state';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import { poi } from '../world/pois';
import { checkSpot } from './open-ground';
import { RAPIER } from './physics';
import { brasscapStamp, rockDigest } from './stamp';

describe.skipIf(!hasBake())('the world stamp', () => {
  let w: HeadlessWorld;
  let stamp: string;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
    stamp = brasscapStamp(w.physics, w.heightAt);
  }, 900_000);

  it('is the same for the same world, built again', async () => {
    const again = await headlessWorld();
    expect(brasscapStamp(again.physics, again.heightAt)).toBe(stamp);
    expect(stamp).toMatch(/^[0-9a-f]{16}$/);
  }, 900_000);

  it('changes when a static solid is added, moved or resized, and comes back when it goes', () => {
    const ph = w.physics;
    // on the default groups, as a careless prop would be: still the world
    const desc = RAPIER.ColliderDesc.cuboid(1, 1, 1).setTranslation(240, 251, 60);
    const c = ph.world.createCollider(desc);
    const added = brasscapStamp(ph, w.heightAt);
    expect(added).not.toBe(stamp);
    c.setTranslation({ x: 241, y: 251, z: 60 });
    const moved = brasscapStamp(ph, w.heightAt);
    expect(moved).not.toBe(added);
    expect(moved).not.toBe(stamp);
    c.setHalfExtents({ x: 1, y: 2, z: 1 });
    expect(brasscapStamp(ph, w.heightAt)).not.toBe(moved);
    ph.world.removeCollider(c, false);
    expect(brasscapStamp(ph, w.heightAt)).toBe(stamp);
  });

  it('does not follow the drifter: his body, the rock streamed in round him, a person moved', () => {
    const ph = w.physics;
    const pl = new Player(ph, new THREE.Scene());
    pl.teleport(230, 252, 60);
    ph.step();
    expect(brasscapStamp(ph, w.heightAt)).toBe(stamp);
    // walk him across the zone: other rock streams in, near rock streams out
    pl.teleport(120, 260, 400);
    ph.streamTerrain(pl.pos, true);
    ph.step();
    expect(brasscapStamp(ph, w.heightAt)).toBe(stamp);
    // a townsman's collider, parentless and moved by hand
    const man = ph.world.createCollider(RAPIER.ColliderDesc.capsule(0.6, 0.3).setTranslation(230, 252, 62));
    ph.people.add(man.handle);
    man.setTranslation({ x: 231, y: 252, z: 64 });
    expect(brasscapStamp(ph, w.heightAt)).toBe(stamp);
    ph.world.removeCollider(man, false);
    ph.people.delete(man.handle);
  });

  it('changes when the baked rock changes (a remaster raises the ground under a camp)', () => {
    const chunks = w.physics.terrainChunks;
    const before = rockDigest(chunks);
    const c = chunks[7]!;
    const y = c.positions[1]!;
    (c.positions as Float32Array)[1] = y + 0.5;
    expect(rockDigest(chunks)).not.toBe(before);
    (c.positions as Float32Array)[1] = y;
    expect(rockDigest(chunks)).toBe(before);
  });
});

describe.skipIf(!hasBake())('the designed spots are open ground in the world as built', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  // (the next remaster dropping a rock on a hitching post, or on the stage road's end, fails here)
  it('every hitching post a drifter wakes or rides to', () => {
    const bad: string[] = [];
    for (const p of POSTS) {
      const s = travelSpotAt(p.id, w.heightAt)!;
      // a ride (a waking) sets him 0.5 m over the spot and settles him onto the first ground 2 m over that
      // (player.ts teleport): a place's nominal height can be a metre or two off its ground
      w.physics.ensureTerrain(s, 80);
      const y = w.physics.groundY(s.x, s.y + 2.5, s.z, 80);
      const c = checkSpot(w, s.x, y, s.z);
      if (!c.ok) bad.push(`${p.id} (${s.x.toFixed(1)}, ${y.toFixed(1)}, ${s.z.toFixed(1)}): ${c.why}`);
    }
    expect(bad).toEqual([]);
    expect(POSTS.length).toBeGreaterThan(5);
  });

  it('where a new game starts', () => {
    const start = poi('north_trailhead');
    expect(checkSpot(w, start.x, w.heightAt(start.x, start.z) + 0.3, start.z).ok).toBe(true);
    const [x, y, z] = newGame().pos;
    expect(checkSpot(w, x, w.heightAt(x, z) + 0.3, z).ok, `new game pos ${x},${y},${z}`).toBe(true);
  });
});
