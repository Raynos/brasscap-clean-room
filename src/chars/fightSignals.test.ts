import { expect, it, vi } from 'vitest';
import { arena } from '../game/arena.node';
import type { HumanBody } from '../game/mobs/body';
import { B } from './skeleton';

it('sends the accepted shot on the glint tick and no warning when an attack is refused', async () => {
  const a = await arena({ level: 9 });
  const mob = a.foe('boss_deacon',0,-9,{idle:true});
  const body = mob.body as HumanBody;
  const glint = a.g.vfx.glint = vi.fn();
  const signal = vi.spyOn(body,'signal');
  const shot = {kind:'shot' as const, windup:.9, recover:.9, shots:6, interval:.14, spread:10, mult:.65};
  expect(mob.attack(shot)).toBe(true);
  expect(glint).toHaveBeenCalledOnce();
  expect(signal).toHaveBeenCalledWith('fan',1);
  expect(mob.attack(shot)).toBe(false);
  expect(signal).toHaveBeenCalledOnce();
  a.run(.15);
  expect(body.anim.rig.off[1]).toBeLessThan(-.1);
  a.clear();
});

it('holds the order across a ring of marks, even with a swing on that tick', async () => {
  const a = await arena({ level: 14 });
  const mob = a.foe('boss_bess',0,-3,{idle:true});
  const body = mob.body as HumanBody;
  const mark = vi.spyOn(a.mobs,'warn');
  const signal = vi.spyOn(body,'signal');
  for (const delay of [.8,1.2,1.4]) {
    mob.hazard({kind:'steam',x:4,z:3,radius:1.4,delay,mult:.5});
  }
  expect(mark.mock.calls.map(c=>c[4])).toEqual([1,1.2,1.4]);
  expect(signal.mock.calls.map(c=>c[1])).toEqual([1,1.2,1.4]);
  expect(mob.attack({kind:'aoe',anim:'slam',windup:1.2,recover:1,radius:3.8,at:'self',mult:1.8})).toBe(true);
  a.run(.15);
  expect(body.anim.rig.rot[B.armL*3+2]).toBeGreaterThan(1.4);
  expect(body.anim.rig.rot[B.armR*3]).toBeLessThan(-2.8);
  a.run(1.24);
  expect(body.anim.fight!.release).toBe(1);
  body.die(0);
  expect(body.anim.fight!.release).toBe(0);
  a.clear();
});
