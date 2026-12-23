import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { HumanAnim } from './humanAnim';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';
import { StreetAlarm } from './shelter';

// Project the actual skinned trousers and pleats into the street camera.
// Every trouser point above the boots needs cloth between it and the lens.
it.each([
  { body:'townswoman_a', seed:401, speed:1.45, view:.63, flee:true },
  { body:'townswoman_a', seed:424, speed:1.45*(.85+7/30), view:0, flee:false },
  { body:'townswoman_b', seed:470, speed:1.45*(.85+1/30), view:0, flee:false },
])('keeps the knee under $body at $speed m/s, fleeing $flee', ({body,seed,speed,view,flee}) => {
  const h = buildHumanoid(lookFor(body),seed);
  const a = new HumanAnim(h);
  a.loose=flee?1:0;
  a.seed=seed*.37;
  a.speed=speed;
  if (!flee) a.walk=body==='townswoman_a'?'brisk':'regular';
  for (let i=0;i<90;i++) {
    if(!flee)h.root.position.z+=speed/60;
    a.update(1/60);
  }
  const alarm = new StreetAlarm();
  if(flee)a.shelter=alarm;
  alarm.shot(new Vector3(-5,0,1));
  const mesh=h.mesh, pos=mesh.geometry.attributes.position, si=mesh.geometry.attributes.skinIndex;
  const skirt = (i:number) => [B.coatB,B.coatL,B.coatR].some(j=>si.getX(i)===j || si.getY(i)===j);
  const cloth:number[][]=[], leg:number[]=[], index=mesh.geometry.index;
  const points = new Map<number,Vector3>();
  for (let i=0;i<pos.count;i++) {
    const j = si.getX(i);
    if (j>=B.thighL && j<=B.footR && pos.getY(i)<.91) leg.push(i);
  }
  for (let i=0;i<(index?.count??pos.count);i+=3) {
    const face=[i,i+1,i+2].map(k=>index?.getX(k)??k);
    if (face.some(skirt)) cloth.push(face);
  }
  for (const i of [...leg,...cloth.flat()]) points.set(i,new Vector3());
  let clock=0;
  const misses:number[]=[];
  for (const t of [.15,.27,.54,.73,.98,1.33,1.79,...Array.from({length:48},(_,i)=>1.79+(i+1)/60)]) {
    while (clock<t-1e-6) {
      const dt=Math.min(1/60,t-clock);
      alarm.tick(dt);
      if(flee)a.speed=alarm.pace(a.seed);
      else h.root.position.z+=speed*dt;
      a.update(dt);
      clock+=dt;
    }
    h.root.updateMatrixWorld(true);
    const camera = new Vector3(0,1,0);
    for (const [i,v] of points) mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i)).applyAxisAngle(camera,view);
    const faces = cloth.map(face=>face.map(i=>points.get(i)!));
    let count=0;
    for (const i of leg) {
      const p=points.get(i)!;
      if (p.y<.15) continue;
      let covered=false;
      for (const [u,v,w] of faces) {
        if (p.y>Math.max(u.y,v.y,w.y) || p.y<Math.min(u.y,v.y,w.y)) continue;
        const x=v.x-u.x,y=v.y-u.y,xx=w.x-u.x,yy=w.y-u.y;
        const det=x*yy-y*xx;
        if (Math.abs(det)<1e-9) continue;
        const m=((p.x-u.x)*yy-(p.y-u.y)*xx)/det;
        const n=(x*(p.y-u.y)-y*(p.x-u.x))/det;
        if (m<0 || n<0 || m+n>1) continue;
        if (u.z+m*(v.z-u.z)+n*(w.z-u.z)>p.z) { covered=true; break; }
      }
      if (!covered) count++;
    }
    if (process.env.MOTION && count) console.log('exposed leg vertices',t,count);
    misses.push(count);
  }
  expect(cloth.length).toBeGreaterThan(30);
  expect(leg.length).toBeGreaterThan(30);
  expect(Math.max(...misses)).toBe(0);
});
