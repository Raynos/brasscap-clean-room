import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { NPCS } from '../game/data/npcs';
import type { Game } from '../game/game';
import { NPC_LOOKS } from '../game/rpg/looks';
import { NpcActor } from '../game/rpg/npcs';
import { roundFor } from '../game/rpg/townlife-logic';
import { B, buildHumanoid } from './humanoid';
import { HumanAnim } from './humanAnim';
import { trades } from './handWork';

it('gives all nineteen speakers their own clock and something to do, even when approached',()=>{
  expect(Object.keys(trades).sort()).toEqual(NPCS.map(n=>n.id).sort());
  const phases=new Set<number>();
  const game={physics:{raycast:()=>null}} as unknown as Game;
  let gap=0,where='';
  for(const [i,d] of NPCS.entries()){
    const actor=new NpcActor(d,i), h=buildHumanoid(NPC_LOOKS[d.look],101+17*i);
    const a=new HumanAnim(h);
    actor.human=h;
    actor.anim=a;
    a.seed=i*3.7+1;
    actor['settled']=true;
    actor.dist=2.2;
    actor.beckon=true;
    actor.setRound(roundFor(d.id,{x:0,z:0,yaw:0}));
    const update=()=>actor.update(1/30,1,1.6,2,1,game);
    update();
    const w=a['work']!;
    expect(w?.job,d.id).toBe(trades[d.id as keyof typeof trades]);
    expect(w.tool.parent).toBe(w.group);
    phases.add(w.phase);
    const point=new Vector3(),first=w.right.clone();
    let travel=0;
    for(let k=0;k<120;k++){
      update();
      travel=Math.max(travel,w.right.distanceTo(first));
      for(const side of ['handL','handR'] as const){
        const p=h.root.worldToLocal(h.sockets[side].getWorldPosition(point));
        const dist=p.distanceTo(side==='handL'?w.left:w.right);
        if(dist>gap){gap=dist;where=d.id+' '+side+' '+k;}
      }
    }
    expect(travel,d.id).toBeGreaterThan(.045);
    actor.talking=true;
    update();
    expect(w.group.parent).toBeNull();
    const phase=w.phase;
    actor.talking=false;
    update();
    expect(a['work']).toBe(w);
    expect(w.phase).not.toBe(phase);
    actor.fight=true;
    update();
    expect(a['work']).toBeNull();
    actor.fight=false;
    actor.sits=true;
    update();
    expect(a['work']).toBeNull();
  }
  if(process.env.MOTION)console.log('portable jobs',phases.size,{gap,where});
  expect(phases.size).toBe(19);
  expect(gap,where).toBeLessThan(.02);
},60000);

it('raises the brim for two seconds every six to ten, looking at a nearby visitor',()=>{
  const visitor=new Vector3(0,0,3);
  for(const [index,d] of NPCS.entries()){
    const h=buildHumanoid(NPC_LOOKS[d.look],index+1),a=new HumanAnim(h);
    a.seed=index*3.7+1;
    a.setJob(trades[d.id as keyof typeof trades],true);
    const starts:number[]=[];
    let held=0;
    for(let k=0;k<330;k++){
      a.update(.1,visitor);
      const r=a.rig.rot;
      const pitch=r[B.hips*3]+r[B.spine*3]+r[B.chest*3]+r[B.head*3];
      const up=Math.abs(pitch+.21)<.001;
      if(up){
        if(!held)starts.push(k);
        held++;
        expect(Math.abs(r[B.head*3+1])).toBeLessThan(.015);
      }else if(held){
        if(starts.length>1)expect(held,d.id).toBeGreaterThanOrEqual(19);
        held=0;
      }
    }
    expect(starts.length).toBeGreaterThanOrEqual(3);
    for(let i=2;i<starts.length;i++){
      expect(starts[i]-starts[i-1],d.id).toBeGreaterThanOrEqual(60);
      expect(starts[i]-starts[i-1],d.id).toBeLessThanOrEqual(100);
    }
  }
},60000);

it('keeps both fists below the face for a full idle cycle even outside dialogue',()=>{
  let clearance=1,who='';
  const p=new Vector3(), q=new Vector3();
  for(const [i,d] of NPCS.entries()){
    const h=buildHumanoid(NPC_LOOKS[d.look],101+17*i),a=new HumanAnim(h);
    a.seed=i*3.7+1;
    for(let j=0;j<220;j++){
      a.update(1/10);
      const head=h.rig.bones[B.head].getWorldPosition(q).y;
      for(const s of [h.sockets.handL,h.sockets.handR]){
        const dy=(head-s.getWorldPosition(p).y)/h.root.scale.y;
        if(dy<clearance){clearance=dy;who=d.id+' '+j}
      }
    }
  }
  if(process.env.MOTION)console.log('idle hand below head',clearance,who);
  expect(clearance,who).toBeGreaterThan(.19);
},60000);
