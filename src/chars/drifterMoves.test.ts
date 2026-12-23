import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { arena } from '../game/arena.node';
import { planReload, reloadLength, roundsIn } from '../game/hands-logic';
import { B, buildHumanoid } from './humanoid';
import { HumanAnim } from './humanAnim';
import { lookFor } from './looks';
import { buildWeapon } from './weapons';

function body(id = 'drifter') {
  const h = buildHumanoid(lookFor(id),19);
  const a = new HumanAnim(h);
  a.seed = 17;
  a.loose = 1;
  for (let i=0; i<75; i++) a.update(1/60);
  return { h,a };
}

it('puts the off hand at the gate on the round tick while the feet keep moving', () => {
  let worst = 0;
  for (const id of ['drifter','amos','larkin']) for (const cls of ['revolvers','lever'] as const) {
    const {h,a} = body(id);
    const gun = a.weapon = buildWeapon(cls);
    h.sockets.handR.add(gun.mesh);
    h.root.rotation.y = .78;
    a.carry = gun.twoHanded ? 'rifle' : 'pistol';
    a.aim = 1;
    a.speed = 2.3;
    const plan = planReload(cls,6,6,1.6);
    let count = 0, steps = 0;
    for (let i=0;i<=192;i++) {
      const t = i/120;
      h.root.translateZ(a.speed/120);
      a.loading.set(t,plan.open,plan.each,reloadLength(plan),plan.close);
      a.update(1/120);
      if (a.stepped) steps++;
      if (count === roundsIn(plan,t)) continue;
      count = roundsIn(plan,t);
      const gate = gun.mesh.localToWorld(gun.twoHanded ? new Vector3(.044,.037,.092) : new Vector3(.032,.037,.046));
      worst = Math.max(worst,h.sockets.handL.getWorldPosition(new Vector3()).distanceTo(gate));
    }
    expect(count).toBe(6);
    expect(steps).toBeGreaterThan(2);
    expect(a.loading.weight).toBe(0);
  }
  if (process.env.MOTION) console.log('gate worst',worst);
  expect(worst).toBeLessThan(.02);
});

it('plants the lead boot before the sabre crosses and leaves the back foot down', () => {
  const {h,a} = body();
  const at = (j:number) => h.rig.bones[j].getWorldPosition(new Vector3());
  const left = at(B.footL), right = at(B.footR);
  a.play('slash_1',{land:{at:.275,hit:.35}});
  for (let i=0;i<32;i++) a.update(1/120);
  if (process.env.MOTION) console.log('plant',at(B.footL).sub(left).toArray(),at(B.footR).distanceTo(right));
  expect(at(B.footL).z-left.z).toBeGreaterThan(.17);
  expect(at(B.footL).y-left.y).toBeLessThan(.015);
  expect(at(B.footR).distanceTo(right)).toBeLessThan(.02);
});

it('rolls over the shoulder clear of the ground without floating through the tuck', () => {
  const {h,a} = body();
  a.play('roll');
  let low = 1, high = -1;
  for (let i=1;i<=74;i++) {
    a.update(1/120);
    const y = (j:number,along=0) => h.root.worldToLocal(h.rig.bones[j].localToWorld(new Vector3(0,along,0))).y;
    const base = Math.min(y(B.hips)-.13,y(B.chest,.1)-.15,y(B.head,.1)-.12,y(B.head,.245)-.061,
      y(B.handL)-.07,y(B.handR)-.07,y(B.shinL)-.08,y(B.shinR)-.08,y(B.footL)-.08,y(B.footR)-.08);
    low = Math.min(low,base);
    if (i>=19 && i<=46) high=Math.max(high,base);
  }
  if (process.env.MOTION) console.log('roll range',low,high);
  expect(low).toBeGreaterThan(-.022);
  expect(high).toBeLessThan(.05);
});

it('gives the arm back on the interrupt tick without undoing seated rounds', async () => {
  const a = await arena({ level:20 });
  a.state.giveItem('lever_express',1);
  a.state.equip('lever_express');
  a.combat.setStance('gun');
  a.run(.8);
  const clips = (a.combat as unknown as {clips:Record<string,number>}).clips;
  clips.lever_express = 2;
  a.tap('reload');
  a.run(.7);
  expect(a.player.anim.loading.weight).toBe(1);
  const loaded = clips.lever_express;
  expect(loaded).toBeGreaterThan(2);
  a.tap('attack');
  a.run(.05);
  expect(a.player.anim.loading.weight).toBe(0);
  expect(clips.lever_express).toBe(loaded-1);
  a.clear();
});
