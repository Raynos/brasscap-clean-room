import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { DRIFTERS } from '../story/drifters';
import { B, buildHumanoid } from './humanoid';
import { HumanAnim } from './humanAnim';

function runner(id=0) {
  const h=buildHumanoid(DRIFTERS[id].look,id+1), a=new HumanAnim(h);
  a.seed=0;
  a.loose=1;
  const at=(j:number,z=0,y=0)=>h.rig.bones[j].localToWorld(new Vector3(0,y,z)).sub(h.root.position);
  return {h,a,at};
}

for (const hz of [30,60]) {
  const dt=1/hz;
  it('gets over the boots before leaving the Halt bench at '+hz+' Hz',()=>{
    for(const d of DRIFTERS){
      const {a,h,at}=runner(d.id);
      a.seat={y:.47,z:-.52}; a.play('sit');
      for(let k=0;k<hz;k++)a.update(dt);
      const last=at(B.hips);
      a.seat=null; a.stop('sit');
      let speed=0,pitch=0,lift=0;
      for(let k=1;k<=hz*.55;k++){
        a.speed=Math.min(1.34,44*k*dt);
        h.root.position.z+=a.speed*dt;
        a.update(dt);
        const hip=at(B.hips),chest=at(B.chest);
        speed=Math.max(speed,hip.distanceTo(last)/dt);
        last.copy(hip);
        if(k*dt<.17)pitch=Math.max(pitch,Math.atan2(chest.z-hip.z,chest.y-hip.y));
        if(k*dt<.22){
          // A planted boot rolls off the ball. Measure the tread at both ends.
          const sole=(j:number)=>Math.min(at(j,-.06,-.07).y,at(j,.15,-.07).y);
          lift=Math.max(lift,Math.min(sole(B.footL),sole(B.footR)));
        }
      }
      if(process.env.MOTION)console.log('bench',d.name,{speed,pitch,lift});
      expect(speed).toBeLessThan(4);
      expect(pitch).toBeGreaterThan(.32);
      expect(lift).toBeLessThan(.03);
      expect(last.y).toBeGreaterThan(.85);
    }
  });

  it('takes the rising roof with the free hand, crosses a level gap with a split stride at '+hz+' Hz',()=>{
    for(const high of [false,true]){
      const {a,h,at}=runner();
      a.carry='blade';
      a.speed=high?2.6:6.4;
      const step=()=>{h.root.position.z+=(13+a.speed)*dt;a.update(dt)};
      for(let k=0;k<hz;k++)step();
      let hand=-1, split=0,lean=0,knee=-1;
      for(let k=1;k<=hz*(high?.75:.46);k++){
        const t=k*dt;
        a.vy=(high?14.2:6)-26*t;
        a.grounded=t<.08;
        step();
        const hip=at(B.hips),chest=at(B.chest);
        if(t>.15&&t<.4){
          hand=Math.max(hand,at(B.handL).y-at(B.head).y);
          knee=Math.max(knee,at(B.shinL).y-hip.y);
          split=Math.max(split,at(B.footL).z-at(B.footR).z);
          lean=Math.max(lean,Math.atan2(chest.z-hip.z,chest.y-hip.y));
        }
      }
      if(process.env.MOTION)console.log('arc',high,{hand,knee,split,lean});
      if(high)expect(hand).toBeGreaterThan(.19);
      else {
        expect(split).toBeGreaterThan(.63);
        expect(lean).toBeGreaterThan(.19);
      }
    }
  });

  it('keeps the boots out of the roof on the overhead cut at '+hz+' Hz',()=>{
    const {a,at}=runner();
    for(let k=0;k<hz;k++)a.update(dt);
    let low=1,reach=0,hit=0;
    a.play('slash_3',{onEvent:()=>hit++});
    for(let k=0;k<hz;k++){
      a.update(dt);
      for(const j of [B.footL,B.footR])for(const z of [-.06,.15])low=Math.min(low,at(j,z,-.07).y);
      reach=Math.max(reach,at(B.footL).z-at(B.footR).z);
    }
    if(process.env.MOTION)console.log('finisher',{low,reach});
    expect(low).toBeGreaterThan(-.012);
    expect(reach).toBeGreaterThan(.25);
    expect(hit).toBe(1);
  });

  it('leaves the running heel visible in the slipstream at '+hz+' Hz',()=>{
    const {a,h,at}=runner();
    a.speed=7.9;
    let top=-2,range=0;
    for(let k=0;k<2*hz;k++){
      h.root.position.z+=20.9*dt;
      a.update(dt);
      if(k<hz/2)continue;
      const l=at(B.tailL2,0,-.35),r=at(B.tailR2,0,-.35);
      top=Math.max(top,Math.max(l.y,r.y)-at(B.hips).y);
      range=Math.max(range,Math.abs(l.y-r.y));
    }
    if(process.env.MOTION)console.log('hem',{top,range});
    expect(top).toBeLessThan(-.29);
    expect(range).toBeGreaterThan(.04);
  });
}
