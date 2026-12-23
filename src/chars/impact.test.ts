import { Group, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { siteOf } from './impact';
import { B } from './skeleton';
import { arena } from '../game/arena.node';
import type { HumanBody } from '../game/mobs/body';

it('reads the side and height of a shot on a moving, turning deck without moving the contact', () => {
  const deck = new Group(), body = new Group();
  deck.add(body);
  deck.rotation.y = 1.76;
  deck.position.set(411,20,-3);
  body.position.set(-2,1,5);
  body.scale.setScalar(1.37);
  body.rotation.y = -.7;
  for (const x of [-.25,.25]) {
    for (const [y,site] of [[.6,'leg'],[1.24,'arm'],[1.62,'head']] as const) {
      const p = body.localToWorld(new Vector3(x,y,0)), copy = p.clone();
      expect(siteOf(body,p,false)).toEqual({site,left:x>0});
      expect(p).toEqual(copy);
    }
  }
});

it('one bullet, one damage number, four different reactions', async () => {
  const a = await arena({level: 12});
  const poses = new Set<string>();
  for (const [x,y] of [[0,1.67],[-.27,1.19],[0,1.1],[.1,.61]]) {
    const m = a.foe('rustler_gun',0,-5,{idle:true,hp:100});
    const b = m.body as HumanBody;
    const point = b.root.localToWorld(new Vector3(x,y,.29));
    a.mobs.damage(m,5,{dir:new Vector3(0,0,-1),kind:'bullet',stagger:.45,point,head:y>1.5});
    for (let i=0;i<5;i++) b.update(1/60);
    const {rot,off}=b.anim.rig;
    expect(m.hp).toBe(95);
    expect(off[2]).toBeLessThan(-.03);
    const pose = [rot[B.head*3],rot[B.armR*3+2],off[1]];
    poses.add(pose.map(x=>x.toFixed(1)).join());
    if (process.env.MOTION) console.log('strike',x,y,pose);
    if (y>1.5) expect(rot[B.head*3]).toBeLessThan(-.28);
    if (y<.8) expect(off[1]).toBeLessThan(-.14);
    if (x<0) expect(rot[B.armR*3+2]).toBeLessThan(-.8);
    a.clear();
  }
  expect(poses.size).toBe(4);
});
