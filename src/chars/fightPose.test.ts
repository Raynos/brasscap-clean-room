import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { ENEMY_BY_ID } from '../game/data/enemies';
import { HumanBody } from '../game/mobs/body';
import { B } from './skeleton';
import { FightPose } from './fightPose';
import { rider } from './folk/rider.node';
import { HumanAnim } from './humanAnim';

function actor(role: string, seed: number) {
  const b = new HumanBody(ENEMY_BY_ID.get(role)!, seed);
  FightPose.dress(b.anim, role);
  for (let i = 0; i < 75; i++) b.update(1/60);
  return b;
}

const cues: [string, string, number][] = [
  ['boss_deacon','bell',2.65], ['boss_bess','steam',1.4],
  ['boss_crowe','steam',1.2], ['boss_crowe','rockfall',1.4], ['boss_ma_hobb','blast',2.4],
];
const at = (b: HumanBody, i: number) => b.anim.rig.bones[i].getWorldPosition(new Vector3());

it('shows each hazard with the free hand by 150 ms, including the last mark of a ring', () => {
  let min = Infinity;
  for (const [role, kind, end] of cues) {
    for (const seed of [4, 19, 27]) {
      const b = actor(role, seed);
      const rest = at(b,B.handL);
      const pose = b.anim.fight!;
      pose.signal(kind,1);
      pose.signal(kind,end);
      expect(rest.distanceTo(at(b,B.handL))).toBe(0);
      let distance = Infinity;
      for (let i=1; i <= Math.round(end*60); i++) {
        b.update(1/60);
        if (i >= 9) distance = Math.min(distance, rest.distanceTo(at(b,B.handL))/b.root.scale.y);
      }
      min = Math.min(min, distance);
      expect(distance, role+' '+kind).toBeGreaterThan(.3);
      for (let i=0; i<24; i++) b.update(1/60);
      expect(pose.release).toBe(0);
    }
  }
  if (process.env.MOTION) console.log('minimum hazard hand travel, m', min);
});

it('distinguishes the six shots from the three and keeps the other hand free to aim', () => {
  const single = actor('boss_deacon',19), fan = actor('boss_deacon',19);
  single.anim.fight!.wind('shot',1);
  fan.anim.fight!.wind('fan',1);
  for (const b of [single,fan]) b.aim(1,0);
  for (let i=1; i<=60; i++) {
    single.update(1/60);
    fan.update(1/60);
    if (i >= 9) expect(at(single,B.handL).distanceTo(at(fan,B.handL))).toBeGreaterThan(.38);
  }
});

it('hands the old contact pose back unmodified on the frame of the blow', () => {
  for (const name of ['heavy','slam','throw','slash','spit']) {
    const b = actor('boss_bess',3);
    const p = b.anim.fight!;
    p.wind(name,1);
    const rig = b.anim.rig;
    for (let i=0; i<58; i++) b.update(1/60);
    const r = rig.rot.slice(), off = rig.off.slice();
    p.pose(rig,1/120);
    expect(rig.rot).toEqual(r);
    expect(rig.off).toEqual(off);
    expect(p.planting).toBe(0);
  }
});

it('keeps both fists on the planted haft and the valve in the hand through the pull', () => {
  const bess = actor('boss_bess', 4), crowe = actor('boss_crowe', 19);
  const valve = bess.root.getObjectByName('steamValve')!;
  let worst = 0;
  for (const b of [bess,crowe]) b.anim.fight!.signal('steam',1.4);
  for (let i=1; i<=84; i++) {
    bess.update(1/60);
    crowe.update(1/60);
    if (i<9) continue;
    const palm = (b: HumanBody, side: 'handL'|'handR') =>
      b.root.worldToLocal(b.human.sockets[side].getWorldPosition(new Vector3()));
    const handle = bess.root.worldToLocal(valve.localToWorld(new Vector3(.094,.235,0)));
    worst = Math.max(worst, palm(bess,'handL').distanceTo(handle),
      palm(crowe,'handR').distanceTo(new Vector3(-.048,.786,.46)),
      palm(crowe,'handL').distanceTo(new Vector3(-.048,.988,.46)));
    const tip = crowe.root.worldToLocal(crowe.muzzle(new Vector3()));
    worst = Math.max(worst, Math.abs(tip.y+.014));
  }
  if (process.env.MOTION) console.log('valve and haft worst gap',worst);
  expect(worst).toBeLessThan(.01);
});

it('painted Bess calls steam with a closed fist held clear of the hat, dropping it at release',async()=>{
  const h=await rider('bess-h'), a=new HumanAnim(h);
  FightPose.dress(a,'boss_bess');
  const pose=a.fight!, fist=h.sockets.handL, p=new Vector3(), head=new Vector3();
  for(let i=0;i<60;i++)a.update(1/60);
  expect(h.root.getObjectByName('steamValve')).toBeUndefined();
  pose.signal('steam',1.4);
  let low=2,side=2,peak=0;
  for(let i=1;i<=95;i++){
    a.update(1/60);
    fist.getWorldPosition(p);
    h.rig.bones[B.head].getWorldPosition(head);
    if(i>=9&&i<=84){
      expect(fist.userData.gripCurl).toBe(1);
      low=Math.min(low,p.y-head.y);
      side=Math.min(side,p.x-head.x);
      peak=Math.max(peak,p.y);
    }
  }
  if(process.env.MOTION)console.log('steam call',{low,side,drop:peak-p.y});
  expect(low).toBeGreaterThan(.12);
  expect(side).toBeGreaterThan(.24);
  expect(peak-p.y).toBeGreaterThan(.5);
  expect(fist.userData.gripCurl).toBeUndefined();
  pose.signal('steam',1.4);
  a.update(.08);
  pose.clear();
  expect(fist.userData.gripCurl).toBeUndefined();
});

it('times a moving, armed boss including the support hand and cloth', () => {
  const b = actor('boss_crowe',2);
  b.setMove(2,0,0);
  b.anim.fight!.signal('steam',2);
  for (let i=0;i<500;i++) b.update(1/60);
  const cpu = process.threadCpuUsage();
  for (let i=0;i<3600;i++) {
    if (i%120===0) b.anim.fight!.signal('rockfall',1.4);
    b.update(1/60);
  }
  const {user,system} = process.threadCpuUsage(cpu);
  if (process.env.MOTION) console.log('armed boss ms/update', (user+system)/3.6e6);
  expect(b.anim.clock).toBeGreaterThan(60);
});
