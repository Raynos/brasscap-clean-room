import { Vector3 } from 'three';
import { it, expect } from 'vitest';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';
import { HumanAnim } from './humanAnim';
import { WALK, TOWNSFOLK_LOOKS } from '../game/rpg/townlife-logic';

// Observe the ends of each belt and shoulder line after all parent rotations,
// plus the bearing points of the boot in the street, through a whole step.
it.each([30,60])('the five Main Street walks carry the shoulders against the belt at %i Hz', rate=>{
  const walks = ['old','brisk','heavy','regular','tired'] as const;
  for (const [i,id] of TOWNSFOLK_LOOKS.entries()) {
    const seed=401+i*23, h=buildHumanoid(lookFor(id),seed), a=new HumanAnim(h);
    a.walk=walks[i]; a.seed=seed*.37; a.speed=WALK*(.85+((i*37)%10)/30);
    const b=h.rig.bones, p=new Vector3(), q=new Vector3();
    const across=(l:number,r:number)=>b[l].getWorldPosition(p).sub(b[r].getWorldPosition(q));
    const last=[0,0], marks=[new Vector3(),new Vector3()];
    let drift=0, gap=0, samples=0, opposite=0, hip=0, shoulder=0, beltRise=0, coatRise=0, level=0;
    for(let k=0;k<rate*4;k++){
      h.root.position.z+=a.speed/rate;
      a.update(1/rate);
      if(k<rate)continue;
      across(B.thighL,B.thighR);
      const hips=Math.atan2(p.z,p.x), drop=p.y;
      across(B.armL,B.armR);
      const shoulders=Math.atan2(p.z,p.x);
      hip=Math.max(hip,Math.abs(hips));
      shoulder=Math.max(shoulder,Math.abs(shoulders));
      beltRise=Math.max(beltRise,Math.abs(drop));
      coatRise=Math.max(coatRise,Math.abs(p.y));
      if(Math.abs(hips)>.075){ samples++; if(hips*shoulders<0)opposite++; }
      if(Math.abs(drop)>.015&&p.y*drop<0)level=Math.max(level,Math.abs(p.y));
      for(let j=0;j<2;j++){
        const f=a['stride'].feet[j], foot=b[j?B.footR:B.footL];
        const mark=f.down?(f.pitch<0?-.06:.15):0;
        if(mark) {
          foot.localToWorld(p.set(0,-.07,mark));
          if(last[j]!==mark)marks[j].copy(p);
          drift=Math.max(drift,Math.hypot(p.x-marks[j].x,p.z-marks[j].z));
          gap=Math.max(gap,Math.abs(p.y));
        }
        last[j]=mark;
      }
    }
    if(process.env.MOTION)console.log(a.walk,...[hip*180/Math.PI,shoulder*180/Math.PI,beltRise*1000,coatRise*1000,level*1000,opposite/samples,drift*1000,gap*1000].map(x=>x.toFixed(3)));
    expect(drift).toBeLessThan(.02);
    expect(gap).toBeLessThan(.02);
    expect(samples).toBeGreaterThan(rate);
    expect(opposite/samples).toBeGreaterThan(.95);
    expect(hip).toBeGreaterThan(.17);
    expect(shoulder).toBeGreaterThan(.22);
    // The shoulder over the raised end of the belt must visibly dip.
    expect(level).toBeGreaterThan(.036);
    expect(coatRise).toBeLessThan(.06);
  }
});
