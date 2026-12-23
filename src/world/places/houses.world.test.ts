// The way down through the Hanging Houses, "ladder by ladder": from the foot of each ladder one has to get to the head
// of the next on foot, and from the last out onto the pier of the powder hoist. Its deck's rail once ran right across
// the pier, and the only way on was back up and round by the town. Needs the bake.
import { beforeAll, describe, expect, it } from 'vitest';
import { footRunner } from '../../game/footrunner.node';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';
import { HOUSES, LADDERS } from '../houses';

describe.skipIf(!hasBake())('the way down through the Hanging Houses', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  const go = (points: { x: number; y: number; z: number }[]): string => {
    const body = footRunner(w.physics);
    w.physics.ensureTerrain(points[0]!);
    body.place(points[0]!.x, points[0]!.y, points[0]!.z, 0);
    for (const p of points.slice(1)) {
      let f = 0;
      for (; f < 600 && Math.hypot(p.x - body.pos.x, p.z - body.pos.z) > 0.4; f++) body.frame(1 / 60, Math.atan2(p.x - body.pos.x, p.z - body.pos.z), true);
      if (f >= 600 || Math.abs(body.pos.y - p.y) > 0.9) return `stopped at ${body.pos.x.toFixed(1)}, ${body.pos.y.toFixed(1)}, ${body.pos.z.toFixed(1)}`;
    }
    return 'there';
  };

  it('the last deck opens onto the hoist, and back', () => {
    const H = HOUSES.hoist;
    const foot = LADDERS.find((l) => l.id === 'walk_6')!.bottom;
    // (round the winch, which stands on the deck before the pier)
    const way = [
      { x: foot[0], y: foot[1], z: foot[2] + 0.7 },
      { x: H.x - 1.5, y: H.top, z: HOUSES.walk.z1 - 1 },
      { x: H.x, y: H.top, z: HOUSES.walk.z1 - 0.8 },
      { x: H.x, y: H.top, z: H.z - 2 },
    ];
    expect(go(way), 'out').toBe('there');
    expect(go([...way].reverse()), 'back').toBe('there');
  }, 300_000);
});
