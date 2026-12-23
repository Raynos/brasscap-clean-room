import { Group, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { bodyOf } from '../chars/folk/cast';
import { floats } from '../chars/folk/file';
import { awaits, changeUnseen } from '../chars/folk/late';
import { load, rider } from '../chars/folk/rider.node';
import { lookFor } from '../chars/looks';
import { NPC_LOOKS } from '../game/rpg/looks';
import { Actor } from './actors';

it('stands about 1.50 m from sole to crown in the street and on the ledge', async () => {
  const { info, data } = await load('pim-h', '.near');
  const scale = lookFor('pim').height!;
  expect(NPC_LOOKS.pim!.height).toBe(scale);
  function height(piece: string, extreme: typeof Math.max) {
    const position = info.pieces[piece]!.attributes.position!;
    const points = floats(data, position);
    let y = extreme();
    for (let i = 1; i < points.length; i += position.size) y = extreme(y, points[i]!);
    return y;
  }
  // The crown of the head, without the lamp or the feather on the cap.
  const metres = scale * (height('near.flesh', Math.max) - height('near.wear', Math.min));
  expect(Math.abs(metres - 1.50)).toBeLessThan(.025);
});

it('keeps the lantern bail in Pim’s right hand through the lift and recoil', async () => {
  const look = lookFor('pim');
  const actor = new Actor(look, 126, new Group()).at(0, 0.54, 1.04, Math.PI - 0.23);
  actor.anim.still = true;
  expect(bodyOf('pim')).toBe('pim-h');
  const child = await rider('pim-h');
  child.root.scale.setScalar(look.height!);
  try {
    actor.anim.play('pim_lantern');
    const camera = new PerspectiveCamera(55, 402 / 874, 0.1, 50);
    camera.position.set(0, 1.5, 5);
    awaits(actor);
    changeUnseen(camera);
    actor.dress(child);
    expect(actor.ready(), 'a free-running clip must finish').toBe(false);
    actor.stage('pim_lantern', 0.47);
    actor.update(0);
    expect(actor.ready(), 'the set owns the clock').toBe(true);
    changeUnseen(camera);
    expect(actor.human, 'stay in the shot').not.toBe(child);
    const bail = actor.anim.acting!.marks.lantern!.getWorldPosition(new Vector3());
    actor.root.visible = false;
    changeUnseen(camera);
    expect(actor.human).toBe(child);
    expect(actor.root.visible).toBe(false);
    expect(actor.anim.acting!.marks.lantern!.getWorldPosition(new Vector3()).distanceTo(bail)).toBeLessThan(.01);
    actor.root.visible = true;
    const p = new Vector3(), q = new Vector3();
    for (let frame = 120; frame < 294; frame++) {
      actor.stage('pim_lantern', frame / 300);
      actor.update(0);
      const grip = actor.anim['holdR']!.grip!;
      expect(grip.marker.getWorldPosition(p).distanceTo(grip.handle.getWorldPosition(q))).toBeLessThan(.01);
    }
  } finally {
    actor.dispose();
  }
});
