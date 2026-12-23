// "Near surface over 15% of the frame: 0" (docs/V3-MASTER-PLAN.md section 4),
// by what is drawn. Needs the bake. (That faded things are really gone from
// the picture is checked on a drawn one: tools/ground/lens.mjs.)
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Physics } from '../physics/physics';
import { hasBake, headlessWorld } from '../world/headless.node';
import { buildWorld } from '../world/world';
import { built, DrawnNear } from './drawn';
import { lensRuns, type LensWorld } from './lensruns.node';
import { Player } from './player';

describe.skipIf(!hasBake())('the camera in tight places', () => {
  let w: LensWorld;
  let pl: Player;
  beforeAll(async () => {
    const h = await headlessWorld();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const world = buildWorld({ heightAt: h.heightAt, setRoadMask() {}, skyAt: () => 1 } as never, await Physics.create(), () => {});
    vi.restoreAllMocks();
    world.group.updateMatrixWorld(true);
    const drawn = new DrawnNear();
    drawn.add(world.group, built);
    w = { physics: h.physics, heightAt: h.heightAt, group: world.group, drawn };
    pl = new Player(h.physics, new THREE.Scene());
  }, 180_000);

  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('nothing fills the lens %s, and the drifter is in sight', (_, aspect) => {
    const r = lensRuns(w, pl, aspect);
    expect(r.frames).toBeGreaterThan(2000);
    // nothing built, ever. Of rock, which cannot fade, 3 frames in 2400 on a phone (22% at worst) and
    // none on a desktop, 2026-12-22: known, and may not grow. Before the director: 56 and 46, the worst the whole picture.
    expect(r.filled - r.rock, r.bad.join('\n')).toBe(0);
    expect(r.rock, r.bad.join('\n')).toBeLessThanOrEqual(3);
    expect(r.worst).toBeLessThan(0.25);
    // (a post going by hides him for the few frames it takes to fade; before the director, up to 1.65 s)
    expect(r.longest, r.lost).toBeLessThan(0.1);
  }, 300_000);
});
