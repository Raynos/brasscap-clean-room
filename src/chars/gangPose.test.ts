import { it, expect, vi } from 'vitest';
import { Vector3 } from 'three';
import { arena } from '../game/arena.node';
import { ENEMY_BY_ID } from '../game/data/enemies';
import { HumanBody } from '../game/mobs/body';
import { B } from './skeleton';

it('raises the arm in notice, makes way for a shot and reloads after the last shot', async () => {
  const a = await arena({level:8});
  const m = a.foe('tin_gunhand',0,-8,{idle:true});
  const b = m.body as HumanBody;
  const spy = vi.spyOn(b,'signal');
  m.mem.spot = 1;
  m.setState('notice');
  for (let i=0;i<9;i++) b.update(1/60);
  expect(b.anim.rig.rot[B.armL*3+2]).toBeGreaterThan(2);
  expect(m.attack({kind:'shot',windup:.6,recover:.5,shots:3,interval:.28,spread:4,mult:.7})).toBe(true);
  a.run(1.54);
  expect(spy).not.toHaveBeenCalledWith('reload',.5);
  a.run(.19);
  expect(spy).toHaveBeenCalledWith('reload',.5);
  expect(b.anim.loading.weight).toBeGreaterThan(.9);
  a.run(.42);
  expect(b.anim.loading.weight).toBe(0);
  a.clear();
});

it('gets below cover, peeks, then tucks back in without moving the root', () => {
  const b = new HumanBody(ENEMY_BY_ID.get('tin_rifleman')!,19);
  const eye = () => b.head(new Vector3());
  const at = b.root.position.clone();
  for (let i=0;i<60;i++) b.update(1/60);
  const up = eye();
  for (let i=0;i<24;i++) b.update(1/60,6,true);
  const down = eye();
  for (let i=0;i<32;i++) b.update(1/60,6,true);
  const peek = eye();
  if (process.env.MOTION) console.log('cover drop, peek lift, side',up.y-down.y,peek.y-down.y,peek.x-down.x);
  expect(up.y-down.y).toBeGreaterThan(.42);
  expect(peek.y-down.y).toBeGreaterThan(.12);
  expect(Math.abs(peek.x-down.x)).toBeGreaterThan(.19);
  expect(b.root.position).toEqual(at);
});

it('updates distant walkers once in four frames but never skips a signal', () => {
  const b = new HumanBody(ENEMY_BY_ID.get('rustler_gun')!,19);
  b.setMove(1.7,0,0);
  const tick = vi.spyOn(b.anim,'update');
  for (let i=0;i<60;i++) b.update(1/60,64);
  expect(tick).toHaveBeenCalledTimes(15);
  expect(b.anim.clock).toBeCloseTo(1);
  b.signal('panic',1.35);
  for (let i=0;i<12;i++) b.update(1/60,64);
  expect(tick).toHaveBeenCalledTimes(27);
  expect(b.anim.rig.off[1]).toBeLessThan(-.15);
});
