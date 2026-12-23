import { Group, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { DRIFTERS } from '../story/drifters';
import { rider } from './folk/rider.node';
import { HumanAnim } from './humanAnim';
import type { Humanoid } from './humanoid';
import { B } from './skeleton';
import { trainClimb } from './trainClimb';

// Independent measurements from the car builders, both ends. The boxcar
// has no platform; exercise it from a neighbouring deck at the same height.
const cars = [
  {kind:'coach', x:1.018, z:5.245, top:3.73, pitch:.33, lip:.022, deck:4.06, to:4.4},
  {kind:'caboose', x:.95, z:3.30, top:3.17, pitch:.36, lip:.02, deck:3.49, to:2.4},
  {kind:'boxcar', x:.97, z:5.06, top:3.72, pitch:.36, lip:.02, deck:4.12, to:4.25},
] as const;

function jump(h: Humanoid, c: typeof cars[number], sign: number, hz: number, grab: boolean, far = false) {
  const a = new HumanAnim(h), car = new Group(), dt = 1/hz;
  a.seed = 0;
  a.loose = 1;
  a.carry = 'blade';
  const start = new Vector3(far ? .38 : sign*c.x,1.205,far ? 8 : sign*(c.z+.535));
  const end = new Vector3(far ? -.664 : 0,c.deck,sign*c.to);
  const dx = end.x-start.x, dz = end.z-start.z, dy = end.y-start.y;
  // Train.leapTo and the player's semi-implicit gravity step.
  const duration = .42+dy*.11+Math.hypot(dx,dz)*.03;
  let vy = dy/duration+13*duration, y = start.y;
  const yaw = Math.atan2(dx,dz);
  const point = new Vector3();
  const gap = (p: Vector3, height: number) => {
    car.worldToLocal(p);
    return Math.hypot(Math.max(0, Math.abs(p.x-sign*c.x)-.19), p.z-sign*c.z, p.y-height);
  };
  const bones = h.rig.bones;
  const sole = (i: number) => bones[i].localToWorld(point.set(0,-.0555,.105));
  let together = Infinity, over = Infinity, pull = 0, step = 0, secondReach = -Infinity;
  const poses:number[] = [];
  const place = (t:number) => {
    car.position.set(31+t*8,5,20+t*11);
    car.rotation.y = .63+t*.08;
    car.localToWorld(h.root.position.set(start.x+dx*t/duration,y,start.z+dz*t/duration));
    h.root.rotation.y = yaw+.63;
  };
  place(0);
  for(let k=0;k<12;k++) a.update(dt);
  if(grab) a.trainClimb = trainClimb(car,c.kind,end.z,duration);
  a.speed = Math.hypot(dx,dz)/duration;
  for(let k=1; k*dt<duration; k++){
    vy -= 26*dt;
    y += vy*dt;
    place(k*dt);
    const root = h.root.position.clone();
    a.grounded = k*dt<.08;
    a.vy = vy;
    a.update(dt);
    expect(h.root.position.equals(root)).toBe(true);
    expect(h.root.rotation.y).toBeCloseTo(yaw+.63,8);
    const palm = gap(h.sockets.handL.localToWorld(point.set(-.028,-.03,-.018)),c.top);
    const boot = gap(sole(B.footR),c.top-(c.kind==='caboose'?3:4)*c.pitch+c.lip);
    const toe = gap(sole(B.footL),c.top+c.lip);
    if(Math.max(palm,boot)<together) { together=Math.max(palm,boot); pull=k; }
    if(toe<over) { over=toe; step=k; }
    if (k*dt>=.25 && vy>2) {
      const palmY = h.sockets.handL.getWorldPosition(point).y;
      secondReach = Math.max(secondReach,palmY-bones[B.head].getWorldPosition(point).y);
    }
    if(far) for(const i of [B.hips,B.armL,B.thighR,B.thighL]) bones[i].quaternion.toArray(poses,poses.length);
  }
  expect(a.trainClimb).toBeUndefined();
  expect(h.sockets.handL.userData.gripCurl).toBeUndefined();
  return {together,over,pull,step,poses,secondReach};
}

it.each(DRIFTERS)('$name grips and pushes on the moving bars, then steps over the top', {timeout:60000},async ({body})=>{
  const h = await rider(body);
  for(const c of cars) for(const hz of [30,60]) for(const sign of [-1,1]){
    const before = jump(h,c,sign,hz,false);
    const after = jump(h,c,sign,hz,true);
    const where = [body,c.kind,hz,sign].join(' ');
    if(process.env.MOTION) console.log(where, [before.together,before.over,after.together,after.over].map(x=>Math.round(1000*x)).join(' mm '),after.pull,after.step);
    expect(after.together,where).toBeLessThan(.015);
    expect(after.over,where).toBeLessThan(.015);
    expect(after.step,where).toBeGreaterThan(after.pull);
    expect(after.secondReach,where).toBeLessThan(-.15);
    expect(before.together,where).toBeGreaterThan(after.together);
  }
  const far = (grab:boolean) => jump(h,cars[0],1,60,grab,true);
  expect(far(true).poses).toEqual(far(false).poses);
});
