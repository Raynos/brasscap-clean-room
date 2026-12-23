import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { roofArc } from '../../tools/look/roof';
import { HumanAnim } from './humanAnim';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';

it.each([30,60])('takes a roof jump on a planted heel and drives into the next step at %i Hz',async hz=>{
  for (const sprint of [false,true]) {
    const {frames,strike}=await roofArc(hz,sprint,3.6,sprint?.37:0);
    const h=buildHumanoid(lookFor('drifter'),1),a=new HumanAnim(h);
    a.loose=1; a.seed=0;
    const p=new Vector3(), hip=new Vector3(), chest=new Vector3();
    const b=h.rig.bones, start=new Vector3();
    let low=1, pitch=0, under=0, contact=0, next=Infinity, peak=0, drift=0, mark=0;
    for(const [k,f] of frames.entries()){
      h.root.position.set(0,f.y,f.z);
      a.speed=f.speed;a.grounded=f.grounded;a.vy=f.vy;
      if(f.impact)a.land(f.impact);
      a.update(1/hz);
      const t=(k-strike)/hz;
      if(t<0 || t>.42)continue;
      const sole=(j:number)=>Math.min(...[-.06,.15].map(z=>b[j].localToWorld(p.set(0,-.07,z)).y));
      const l=sole(B.footL),r=sole(B.footR);
      under=Math.min(under,l,r);
      if(!t)contact=Math.min(l,r);
      if(t>.065 && r<.016)next=Math.min(next,t);
      b[B.hips].getWorldPosition(hip);b[B.chest].getWorldPosition(chest);
      if(hip.y<low){low=hip.y;peak=t;}
      pitch=Math.max(pitch,Math.atan2(chest.z-hip.z,chest.y-hip.y)*180/Math.PI);
      if(t<.09){
        const toe=a['stride'].feet[0].pitch<0?-.06:.15;
        b[B.footL].localToWorld(p.set(0,-.07,toe));
        if(mark!==toe)start.copy(p);
        mark=toe;
        drift=Math.max(drift,p.distanceTo(start));
      }
    }
    if(process.env.MOTION)console.log('roof',hz,sprint,{under,contact,next,low,peak,pitch,drift});
    expect(frames[strike].impact).toBeGreaterThan(14);
    expect(under).toBeGreaterThan(-.012);
    expect(Math.abs(contact)).toBeLessThan(.018);
    expect(next).toBeLessThan(.24);
    expect(peak).toBeGreaterThan(.045);
    expect(peak).toBeLessThan(.18);
    expect(low).toBeLessThan(.70);
    expect(pitch).toBeGreaterThan(33);
    expect(drift).toBeLessThan(.02);
  }
},30000);
