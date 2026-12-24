// Only W held, the mouse still, coyotes at the heels: the way goes on the way it began. (It went round in a ring: the
// view turned to the coyote, and the way walked is the way the view looks.)
import * as THREE from 'three';
import { afterEach, expect, it } from 'vitest';
import { input } from '../input';
import { arena } from './arena.node';
import { leaving } from './fightcam-logic';

afterEach(() => input.inject.move(0, 0));

it('is going away from what is behind the way walked, and not from what is ahead of it', () => {
  expect(leaving(0, 1, Math.PI)).toBe(true);
  expect(leaving(0, 1, 0.7)).toBe(false);
  // backing off, with the foe ahead in the picture; and standing
  expect(leaving(0, -1, 0)).toBe(true);
  expect(leaving(0, 0, Math.PI)).toBe(false);
  // to the right, from one on the left
  expect(leaving(1, 0, Math.PI / 2)).toBe(true);
  expect(leaving(1, 0, -Math.PI / 2)).toBe(false);
});

it.each([['one behind', [[0.5, -3]]], ['three round about', [[-3, -2], [3, 1], [0, -5]]]] as const)('runs straight past them: %s', async (_n, at) => {
  const a = await arena({ level: 20 });
  const { FightCam } = await import('./fightcam');
  a.g.rpg = null;
  const fight = new FightCam(a.game);
  a.state.damage = () => 0;
  a.combat.setStance('melee');
  for (const [x, z] of at) a.foe('coyote', x, z, { level: 1, hp: 1e6 });
  a.run(1.5, () => fight.update(1 / 60));
  const [yaw, x, z] = [a.cam.yaw, a.player.pos.x, a.player.pos.z];
  input.inject.move(0, 1);
  let round = 0;
  const look = new THREE.Vector3();
  a.run(8, () => {
    fight.update(1 / 60);
    a.g.gfx.camera.getWorldDirection(look);
    round = Math.max(round, Math.abs(Math.atan2(Math.sin(Math.atan2(look.x, look.z) - yaw), Math.cos(Math.atan2(look.x, look.z) - yaw))));
  });
  const gone = Math.hypot(a.player.pos.x - x, a.player.pos.z - z);
  expect({ gone: gone > 30, off: Math.abs(a.cam.yaw - yaw) < 0.15, round: round < 1.2 }, `${a.g.mobs.list.map((m: any) => m.wpos.distanceTo(a.player.pos).toFixed(1))} ${gone.toFixed(1)} m, yaw ${(a.cam.yaw - yaw).toFixed(2)}, picture ${round.toFixed(2)}`).toEqual({ gone: true, off: true, round: true });
}, 300_000);
