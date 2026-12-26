import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { arena } from '../game/arena.node';
import { drumPhase, planReload, reloadLength, roundsIn } from '../game/hands-logic';
import { DRUM } from './crank-parts';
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

it('goes round with the crank, and has the drum by its rim from its seat to the belt and back', () => {
  const {h,a} = body();
  const gun = a.weapon = buildWeapon('crank');
  h.sockets.handR.add(gun.mesh);
  a.carry = 'rifle';
  a.aim = 1;
  for (let i=0;i<60;i++) a.update(1/60);
  const fist = () => h.sockets.handL.localToWorld(new Vector3(0,-.045,0));
  let worst = 0, high = -9, low = 9;
  for (let i=0;i<48;i++) {
    gun.action!.turn(i*.14);
    if (i%8===0) a.fire(.3);
    a.update(1/60);
    const at = fist();
    worst = Math.max(worst,at.distanceTo(gun.mesh.localToWorld(gun.support.clone())));
    const y = gun.mesh.worldToLocal(at).y;
    high = Math.max(high,y); low = Math.min(low,y);
  }
  expect(worst).toBeLessThan(.02);
  expect(high-low).toBeGreaterThan(.075);
  // the drum, read off the mesh: the middle of what lies above the housing at rest
  const pos = gun.mesh.geometry.getAttribute('position'), rest: number[] = [];
  gun.action!.turn(0);
  for (let i=0;i<pos.count;i++) if (pos.getY(i)>DRUM.y-.001 && Math.hypot(pos.getX(i)-DRUM.x,pos.getZ(i)-DRUM.z)<DRUM.r+.001) rest.push(i);
  const drum = () => rest.reduce((v,i) => v.add(new Vector3().fromBufferAttribute(pos,i)),new Vector3()).divideScalar(rest.length);
  const seat = drum();
  const plan = planReload('crank',48,48,2.6,48), end = reloadLength(plan);
  const phase = {hand:0,lift:0,twist:0,held:false,crank:1,wind:0};
  let far = 0, gap = 0;
  for (let t=0;t<=end;t+=1/60) {
    a.loading.set(t,plan.open,plan.each,end,plan.close);
    a.loading.drum = drumPhase(plan,t,phase);
    a.update(1/60);
    const d = drum();
    far = Math.max(far,d.distanceTo(seat));
    if (phase.held) gap = Math.max(gap,Math.abs(h.sockets.handL.getWorldPosition(new Vector3()).distanceTo(gun.mesh.localToWorld(d))-.1));
    else expect(d.distanceTo(seat)).toBeLessThan(.004);
    if (t > plan.open + plan.each*.7) expect(roundsIn(plan,t)).toBe(48);
  }
  if (process.env.MOTION) console.log('drum',far,gap);
  expect(far).toBeGreaterThan(.25);
  expect(gap).toBeLessThan(.03);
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
