import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { arena } from '../game/arena.node';
import type { HumanBody } from '../game/mobs/body';
import { B } from './skeleton';

it('slides only when the weight crosses the roof lip, then falls under the existing gravity', async () => {
  const a = await arena({level:6});
  for (const lip of [.28,1.15]) {
    const m = a.foe('tin_gunhand',0,-6,{idle:true});
    m.yaw = 0;
    const y = m.pos.y;
    a.physics.groundY = (x) => x < -lip ? y-3.2 : y;
    m.dead = true;
    m.body.die(Math.PI/2);
    let max = 0;
    for (let i=0;i<138;i++) {
      const prev = m.pos.clone();
      m.update(1/60);
      max = Math.max(max,prev.distanceTo(m.pos));
    }
    const b = m.body as HumanBody;
    const belt = b.anim.rig.bones[B.hips].getWorldPosition(new Vector3());
    if (process.env.MOTION) console.log('roof',lip,m.pos.x,m.pos.y-y,belt.y-m.pos.y,max);
    expect(m.pos.y-y).toBeCloseTo(lip<1 ? -3.2 : 0,3);
    expect(max).toBeLessThan(.24);
    expect(belt.y-m.pos.y).toBeLessThan(.31);
    if (lip<1) expect(m.pos.x).toBeLessThan(-.8);
    else expect(m.pos.x).toBe(0);
    a.clear();
  }
});

it('keeps the trunk above the high side of a step and rests on the lower tread', async () => {
  const a = await arena({level:6});
  const m = a.foe('tin_rifleman',0,-6,{idle:true});
  m.yaw = 0;
  const {z,y} = m.pos;
  a.physics.groundY = (_x,_y,pz) => pz > z+.35 ? y-.145 : y;
  m.dead = true;
  m.body.die(Math.PI);
  for (let i=0;i<130;i++) m.update(1/60);
  const b = m.body as HumanBody;
  const gap = (joint:number, thickness:number) => {
    const p = b.anim.rig.bones[joint].getWorldPosition(new Vector3());
    return p.y - a.physics.groundY(p.x,p.y+.5,p.z,2) - thickness*b.root.scale.y;
  };
  const gaps = [gap(B.hips,.13),gap(B.chest,.15),gap(B.footR,.08),gap(B.footL,.08)];
  if (process.env.MOTION) console.log('step',gaps);
  expect(Math.min(...gaps)).toBeGreaterThan(-.04);
  expect(Math.max(gaps[2],gaps[3])).toBeLessThan(.05);
  expect(Math.min(gaps[0],gaps[1])).toBeLessThan(.065);
});
