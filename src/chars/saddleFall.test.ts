import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { B } from './skeleton';
import { RiderBody } from '../game/mobs/body';
import { ENEMY_BY_ID } from '../game/data/enemies';

function mounted(id: string, seed: number, speed: number) {
  const rider = new RiderBody(ENEMY_BY_ID.get(id)!,seed);
  rider.root.position.set(220,250,84);
  rider.root.rotation.y=1.24;
  rider.setMove(speed,0);
  rider.aim(.9,0);
  for(let i=0;i<90;i++) rider.update(1/60);
  return rider;
}

it.each([30,60])('a shot frees the rider from the moving saddle and lands him on the street at %i Hz', hz => {
  for(const [i,from] of [0,Math.PI/2,-Math.PI/2,Math.PI].entries()){
    const rider=mounted(i===3?'roughrider_captain':'tin_rider',19+i,i===3?0:6);
    const {man,root}=rider, bones=man.human.rig.bones;
    const at=(j:number)=>root.worldToLocal(bones[j].getWorldPosition(new Vector3()));
    const seated=at(B.hips), head=at(B.head);
    const seat=rider.horse.seat!;
    const iron=(j:number)=>seat.worldToLocal(bones[j].getWorldPosition(new Vector3()));
    const boot=i===1 || (i!==2 && man.anim.seed%2>=1)?B.footR:B.footL;
    const caught=iron(boot);
    let miss=0, loose=0;
    rider.flinch(.82,from);
    rider.die(from);
    rider.aim(0,0);
    const jump=Math.max(at(B.hips).distanceTo(seated),at(B.head).distanceTo(head));
    let last=seated, speed=0, floor=Infinity, clear=0, flight=0, rest=0;
    for(let k=1;k<=2*hz;k++){
      rider.setMove(0,0);
      rider.update(1/hz);
      if(k/hz<=.15)miss=Math.max(miss,iron(boot).distanceTo(caught));
      if(k===Math.round(.4*hz))loose=iron(boot).distanceTo(caught);
      const hip=at(B.hips);
      if(k===Math.round(.3*hz)) {clear=Math.abs(hip.x);flight=hip.y;}
      floor=Math.min(floor,hip.y,at(B.head).y,at(B.chest).y);
      speed=Math.max(speed,hip.distanceTo(last)*hz);
      if(k>1.5*hz)rest=Math.max(rest,hip.distanceTo(last));
      last=hip;
    }
    if(process.env.MOTION) console.log('rider',from,{miss,loose,jump,speed,floor,clear,flight,rest,x:last.x,y:last.y,z:last.z});
    expect(miss).toBeLessThan(.015);
    expect(loose).toBeGreaterThan(.35);
    expect(rider.horse.dead).toBe(false);
    expect(rider.horse.root.position.z).toBeGreaterThan(9);
    expect(jump).toBeLessThan(.001);
    expect(speed).toBeLessThan(9);
    expect(clear).toBeGreaterThan(.55);
    expect(flight).toBeGreaterThan(.9);
    expect(floor).toBeGreaterThan(.055);
    expect(Math.abs(last.x)).toBeGreaterThan(1.1);
    if(i===1 || i===2)expect(last.x*from).toBeLessThan(0);
    expect(last.y).toBeLessThan(.36);
    expect(rest).toBeLessThan(.002);
    expect(man.weapon!.mesh.parent).toBe(man.root);
    expect(man.weapon!.mesh.position.y).toBeCloseTo(.03,3);
    rider.dispose();
  }
});

it('a live rider keeps the saddle and a clean rope still leaves the horse standing',()=>{
  const rider=mounted('tin_rider',18,4);
  rider.flinch(.43,.8);
  rider.update(.04);
  expect(rider.man.root.parent).toBe(rider.horse.seat);
  rider.unhorse(true);
  rider.die(0);
  rider.update(.04);
  expect(rider.horse.dead).toBe(false);
  expect(rider.man.root.parent).toBe(rider.root);
  rider.dispose();
});

it('the empty saddle follows the ground and turns short of a wall',()=>{
  const floor=(x:number)=>.08*x;
  const rider=new RiderBody(ENEMY_BY_ID.get('tin_rider')!,19,{
    groundY:x=>floor(x),
    raycast:(p,d,limit)=>{
      const dist=(8-p.z)/d.z;
      return dist>0 && dist<limit ? { dist, point:new Vector3(), normal:new Vector3(0,0,-1), collider:null! } : null;
    },
  });
  rider.setMove(6,0);
  rider.update(1/60);
  rider.die(Math.PI/2);
  const p=new Vector3();
  for(let k=0;k<180;k++){
    rider.setMove(0,0);
    rider.update(1/60);
    rider.horse.root.getWorldPosition(p);
    expect(p.z).toBeLessThan(7);
    expect(p.y).toBeCloseTo(floor(p.x),3);
  }
  expect(Math.abs(p.x)).toBeGreaterThan(6);
  rider.dispose();
});

it.each([30,60])('holds the moving iron through a charge and the hit shove at %i Hz',hz=>{
  const rider=mounted('tin_rider',19,13.2);
  const saddle=rider.horse.seat!, foot=rider.man.human.rig.bones[B.footL];
  const held=()=>saddle.worldToLocal(foot.getWorldPosition(new Vector3()));
  const at=held();
  rider.die(0);
  let miss=0;
  for (let k=1;k/hz<=.15;k++) {
    rider.root.translateZ(-3.2*Math.exp(-5*k/hz)/hz);
    rider.setMove(0,0);
    rider.update(1/hz);
    miss=Math.max(miss,held().distanceTo(at));
  }
  if(process.env.MOTION)console.log('charge miss',miss);
  expect(miss).toBeLessThan(.015);
  rider.dispose();
});
