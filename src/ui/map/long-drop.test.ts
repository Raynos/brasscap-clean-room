import { expect, it } from 'vitest';
import { nearestTrackS, trackFrame } from '../../world/rail';
import { PLATFORM } from '../../world/places/halt';
import { liftWalk } from './long-drop';

it('points off the bench, along the porch and through the gap towards the Long Drop', () => {
  const f = trackFrame(nearestTrackS(264,206));
  const bench = {x:f.x-7.08*f.tz+4.18*f.tx, y:f.y+PLATFORM.floor, z:f.z+7.08*f.tx+4.18*f.tz};
  const route = liftWalk(bench)!;
  const local = route.pts.map(p => ({
    x:(p.x-f.x)*f.tz - (p.z-f.z)*f.tx, z:(p.x-f.x)*f.tx + (p.z-f.z)*f.tz,
  }));
  expect(local[0]!.x).toBeGreaterThan(-6);
  // Holding the initial bearing for a full second must not put a
  // running drifter on the tracks when the next train passes.
  const dx = local[0]!.x + 7.08, dz = local[0]!.z - 4.18;
  expect(-7.08 + 8*dx/Math.hypot(dx,dz)).toBeLessThan(PLATFORM.edge-1);
  expect(local[1]!.z).toBeLessThan(-6);
  const gap = local.find(p => Math.abs(p.x-PLATFORM.x0)<.05);
  expect(gap?.z).toBeCloseTo(-6);
  expect(liftWalk({...bench,y:bench.y-6})).toBeUndefined();
  expect(liftWalk({x:258,y:250,z:187})).toBeUndefined();
  for (const x of [257.1,258,258.9]) for (const z of [191.7,190,189.3,188]) {
    const next = liftWalk({x,y:21.9,z})!.pts[0]!;
    expect([next.x,next.z]).toEqual([258,187]);
  }

  // Several different strides. Do not require an exact hit on a corner.
  for (const pace of [.23,.59,.82]) {
    const p = {...bench};
    for (let n = 0; n < 220; n++) {
      const next = liftWalk(p)!.pts[0]!;
      const distance = Math.hypot(next.x-p.x,next.z-p.z);
      if (distance < .1) break;
      const t = Math.min(1, pace/distance);
      p.x += t*(next.x-p.x);
      p.y += t*(next.y-p.y);
      p.z += t*(next.z-p.z);
    }
    expect(Math.hypot(p.x-258,p.z-187)).toBeLessThan(.2);
  }
});
