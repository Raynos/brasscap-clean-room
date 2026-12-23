import { Group, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { bodyOf } from '../chars/folk/cast';
import { rider } from '../chars/folk/rider.node';
import { lookFor } from '../chars/looks';
import { Actor } from './actors';

it('keeps the lantern bail in Pim’s right hand through the lift and recoil', async () => {
  const look = lookFor('pim');
  const actor = new Actor(look, 126, new Group()).at(0, 0.54, 1.04, Math.PI - 0.23);
  actor.anim.still = true;
  expect(bodyOf('pim')).toBe('pim-h');
  const child = await rider('pim-h');
  child.root.scale.setScalar(look.height!);
  actor.become(child);
  try {
    actor.anim.play('pim_lantern');
    const p = new Vector3(), q = new Vector3();
    for (let frame = 120; frame < 294; frame++) {
      actor.anim.scrub('pim_lantern', frame / 300);
      actor.update(0);
      const grip = actor.anim['holdR']!.grip!;
      expect(grip.marker.getWorldPosition(p).distanceTo(grip.handle.getWorldPosition(q))).toBeLessThan(.01);
    }
  } finally {
    actor.dispose();
  }
});
