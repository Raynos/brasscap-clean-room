import { it, expect } from 'vitest';
import { Vector3 } from 'three';
import { HumanBody } from '../game/mobs/body';
import { ENEMY_BY_ID } from '../game/data/enemies';
import { B } from './skeleton';

it('each stationary hit is caught with a step, with the other boot down', () => {
  for (const site of ['head','arm','leg','chest'] as const) {
    const b = new HumanBody(ENEMY_BY_ID.get('tin_gunhand')!,19);
    const ankle = (j: number) => b.anim.rig.bones[j].getWorldPosition(new Vector3());
    for (let j=0;j<85;j++) b.update(1/60);
    const start = ankle(B.footL), fixed = ankle(B.footR);
    b.flinch(.82,0,{site,left:false});
    let back = 0, up = 0, slip = 0;
    for (let i=0; i<18; i++) {
      b.update(1/60);
      const p = ankle(B.footL);
      back = Math.max(back,start.z-p.z);
      up = Math.max(up,p.y-start.y);
      slip = Math.max(slip,ankle(B.footR).distanceTo(fixed));
    }
    if (process.env.MOTION) console.log('catch',site,back,up,slip);
    expect(back).toBeGreaterThan(site === 'chest' ? .28 : .19);
    expect(up).toBeGreaterThan(.03);
    expect(slip).toBeLessThan(.02);
  }
});

it('sends only the hat flying and leaves it on the ground after a killing head shot', () => {
  for (const id of ['tin_gunhand','rustler_gun','tin_rifleman']) {
    const b = new HumanBody(ENEMY_BY_ID.get(id)!,19);
    b.root.position.set(8,18,-4);
    b.root.rotation.y = .9;
    b.update(1/60);
    const rig = b.anim.rig;
    const hat = rig.bones[rig.index.hat];
    expect(hat.parent).toBe(rig.bones[B.head]);
    const pos = () => b.root.worldToLocal(hat.getWorldPosition(new Vector3()));
    const start = pos();
    b.die(0,false,true);
    let high = 0;
    for (let i=0;i<100;i++) {
      b.update(1/60);
      high = Math.max(high,pos().y);
    }
    const land = pos();
    if (process.env.MOTION) console.log('hat',id,high-start.y,land.y);
    expect(high-start.y).toBeGreaterThan(.28);
    expect(land.y).toBeCloseTo(.037,4);
    expect(land.z).toBeLessThan(-1);
  }
});
