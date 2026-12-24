import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WHOLE } from '../../game/data/town-stages';
import { brasscapStamp } from '../../physics/stamp';
import { headlessWorld } from '../headless.node';
import { ROOM_MARKS } from './spots';

// A house that is not ready is left out of WHOLE, and has to be then what it was before it had a room.
describe('the houses that were held, with none of them open', () => {
  let w: Awaited<ReturnType<typeof headlessWorld>>;
  let stamp = '';
  let open = '';
  beforeAll(async () => {
    const o = await headlessWorld();
    open = brasscapStamp(o.physics, o.heightAt);
    WHOLE.clear();
    w = await headlessWorld();
    stamp = brasscapStamp(w.physics, w.heightAt);
  }, 900_000);

  it('are solid behind their fronts, with nothing in them to use', () => {
    for (const stage of [1, 2, 3, 4] as const) {
      w.stage(stage);
      w.physics.step();
      for (const [x, z] of [[217.4 - 5, 78], [238.6 + 5, 61.8], [238.6 + 4, 109.6]] as const) {
        const y = w.heightAt(x, z);
        // (a ray from the street at the height of a chest gets no further than the front)
        const from = x < 228 ? 221 : 235;
        const dir = x < 228 ? -1 : 1;
        const hit = w.physics.raycast(new THREE.Vector3(from, y + 2.0, z), new THREE.Vector3(dir, 0, 0), 12);
        expect(hit, `${x}, ${z} at ${stage}`).toBeTruthy();
        expect(hit!.dist, `${x}, ${z} at ${stage}`).toBeLessThan(4.2);
      }
    }
    expect(ROOM_MARKS.filter((m) => /^(company:)?(hotel|bank|assay):/.test(m.id))).toEqual([]);
  });

  it('leave the stamp of the world as it is with them open', () => {
    // (measured, not a number written down: every honest change of the world changes the number)
    expect(open).toMatch(/^[0-9a-f]{16}$/);
    expect(stamp).toBe(open);
  });
});
