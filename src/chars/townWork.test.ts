import { Group, Raycaster, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { roundFor } from '../game/rpg/townlife-logic';
import { HumanAnim } from './humanAnim';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';
import { JOBS } from './workTools';
import { occupation, type WorkSpot } from './townWork';
import { ShopWorkers } from './shopWorkers';
import { bringTown } from './folk/town';

// (the old bodies: no wardrobe comes)
await bringTown(true);

it('puts all ten jobs on named rounds', () => {
  const jobs = new Set(['larkin','fitch','mags','odalys','tobias','wicks','doc'].flatMap(id =>
    roundFor(id,{ x:0,z:0,yaw:0 }).map(s => occupation(s.label))));
  expect(JOBS.filter(job => !jobs.has(job))).toEqual([]);
});

it('builds one worker per clear mark, once, and stops updating at distance', () => {
  const bar: WorkSpot = {position:{x:42,y:8,z:16},facing:.47,job:'wipe',surfaceHeight:1.09,clearance:.5};
  const chair: WorkSpot = {...bar,position:{...bar.position,z:18},job:'cards',surfaceHeight:.768};
  const crew = new ShopWorkers([bar,{...bar,job:'smoke'},chair]);
  const room = new Group(), eye = new Vector3();
  const tick = (fight=false) => crew.update(room,eye,1/60,fight);
  tick();
  expect(room.children).toHaveLength(0);
  eye.copy(bar.position);
  tick();
  expect(room.children).toHaveLength(1);
  tick();
  tick();
  expect(room.children).toHaveLength(2);
  const waiter = room.children[0];
  expect(waiter.position.toArray()).toEqual([42,8,16]);
  expect(waiter.rotation.y).toBeCloseTo(.47);
  const dealer = crew['staff'].get(chair)!.anim;
  expect(dealer['work']!.seat?.y).toBeCloseTo(.4725);
  const time = dealer.clock;
  tick(true);
  expect(dealer.clock).toBe(time);
  eye.x -= 40;
  tick();
  expect(waiter.visible).toBe(false);
  expect(dealer.clock).toBe(time);
  eye.x += 40;
  tick();
  expect(waiter.visible).toBe(true);
  expect(dealer.clock).toBeGreaterThan(time);
});

it('leaves one handle at the pump hinge while the worker is away', () => {
  const pump: WorkSpot = {job:'pump', position:{x:5,y:3,z:6}, facing:Math.PI, surfaceHeight:1.21, clearance:.5};
  const crew = new ShopWorkers([pump]), room = new Group(), eye = new Vector3(50,3,6);
  crew.update(room,eye,1/60,false);
  const rest = room.children[0];
  expect(rest.position.distanceTo(new Vector3(5,4.21,5.33))).toBeLessThan(.001);
  eye.x = 5;
  crew.update(room,eye,1/60,false);
  expect(rest.visible).toBe(false);
  const handle = crew['staff'].get(pump)!.anim['work']!.tool;
  expect(handle.getWorldPosition(new Vector3()).distanceTo(rest.position)).toBeLessThan(.001);
  eye.x += 40;
  crew.update(room,eye,1/60,false);
  expect(rest.visible).toBe(true);
  expect(room.children[1].visible).toBe(false);
});

it('reads on the real bench behind the boot mark with both hands on the paper', () => {
  const h = buildHumanoid(lookFor('townswoman_b'), 1);
  h.root.scale.setScalar(1);
  const a = new HumanAnim(h);
  a.workAt({job:'paper', position:{x:0,y:0,z:0}, facing:0, surfaceHeight:.475, clearance:.3});
  a.update(0);
  const hip = h.rig.bones[B.hips].getWorldPosition(new Vector3());
  expect(hip.y).toBeCloseTo(.475+.127);
  expect(hip.z).toBeCloseTo(-.56+.035);
  const w = a['work']!;
  expect(h.sockets.handR.getWorldPosition(new Vector3()).distanceTo(w.right)).toBeLessThan(.02);
  expect(h.sockets.handL.getWorldPosition(new Vector3()).distanceTo(w.left)).toBeLessThan(.02);
});

it('keeps detached tools for the same round and releases only their draws at the end', () => {
  const h = buildHumanoid(lookFor('townsman_b'), 17);
  const a = new HumanAnim(h);
  a.setJob('crate');
  const work = a['work']!;
  const draw = vi.fn(), geometry = vi.fn();
  const tool = work.tool as import('three').Mesh;
  tool.addEventListener('dispose', draw);
  tool.geometry.addEventListener('dispose', geometry);
  a.setJob(null);
  expect(work.group.parent).toBeNull();
  expect(work.group.userData.kept).toBe(true);
  a.setJob('crate');
  expect(a['work']).toBe(work);
  expect(draw).not.toHaveBeenCalled();
  a.clearJobs();
  expect(draw).toHaveBeenCalledOnce();
  expect(geometry).not.toHaveBeenCalled();
  tool.geometry.removeEventListener('dispose', geometry);
});

it('leaves the mare at the stop until the round changes', () => {
  const h = buildHumanoid(lookFor('townsman_b'), 17);
  const a = new HumanAnim(h);
  h.root.position.set(23, 4, 16);
  a.setJob('horse', true);
  const counter = a['work']!.station;
  const disposed = vi.spyOn(a['work']!.horse!.rig.skeleton, 'dispose');
  a.setJob(null);
  h.root.position.x += 6;
  h.root.rotation.y = .7;
  h.root.updateMatrixWorld(true);
  expect(counter.getWorldPosition(new Vector3()).toArray()).toEqual([23, 4, 16]);
  a.clearJobs();
  expect(counter.parent).toBeNull();
  expect(disposed).toHaveBeenCalledOnce();
});

for (const [job, surfaceHeight, face] of [
  ['wipe', 1.09, 0], ['smoke', 1.035, -.035], ['saw', .92, -.058],
  ['hammer', .92, -.073], ['cards', .768, -.003], ['pump', 1.21, 0],
] as const) it(job + ' meets a real height with no furniture attached', () => {
  const h = buildHumanoid(lookFor('townsman_b'), 17);
  const a = new HumanAnim(h);
  const position = {x:34,y:12,z:-6};
  let miss = 0;
  for (const scale of [.94, 1.08]) {
    h.root.scale.setScalar(scale);
    a.workAt({ job, position, facing: 1.7, surfaceHeight, clearance: .61 });
    const work = a['work']!;
    expect(work.station.children).toHaveLength(0);
    expect(h.root.position.toArray()).toEqual([34,12,-6]);
    expect(h.root.rotation.y).toBe(1.7);
    let closest = Infinity;
    for (let i=0; i<125; i++) {
      a.update(1/60);
      const point = job === 'smoke' ? h.sockets.handL.getWorldPosition(new Vector3()) :
        work.tool.localToWorld(new Vector3(0,0,job === 'hammer' ? .22 : 0));
      closest = Math.min(closest, Math.abs(point.y + face*scale - position.y - surfaceHeight));
      for (const side of ['L','R'] as const) {
        const actual = h.sockets[side==='L'?'handL':'handR'].getWorldPosition(new Vector3());
        miss = Math.max(miss, h.root.worldToLocal(actual).distanceTo(side==='L'?work.left:work.right));
      }
    }
    expect(closest).toBeLessThan(.002);
  }
  if (process.env.MOTION) console.log(job, {miss});
  expect(miss).toBeLessThan(.02);
});

const atWork = { sweep:0, crate:0, wipe:1.09, smoke:1.1, paper:.475, hammer:.92, saw:.92, pump:1.21, cards:.768, horse:0 };

for (const job of JOBS) it(job + ' pauses between strokes and returns with both hands on the job', { timeout: 30000 }, () => {
  const h = buildHumanoid(lookFor(job === 'paper' ? 'townswoman_b' : 'townsman_b'), 17);
  h.root.scale.setScalar(1);
  const a = new HumanAnim(h);
  a.seed = 3.7;
  a.workAt({ job, position:{x:2,y:0,z:-3}, facing:.79, surfaceHeight:atWork[job], clearance:.5 });
  const w = a['work']!;
  const clock = w['wait'];
  expect(clock).toBeGreaterThan(6);
  w['wait'] = 0;
  w.phase = .85;
  const hand = new Vector3(), foot = new Vector3(), first = new Vector3();
  let gap = 0, slip = 0, peak = 0, held = 0, change = 0;
  for (let frame=0; frame<225; frame++) {
    a.update(1/60);
    const at = (o: typeof h.sockets.handL) => h.root.worldToLocal(o.getWorldPosition(hand));
    gap = Math.max(gap, at(h.sockets.handR).distanceTo(w.right), at(h.sockets.handL).distanceTo(w.left));
    h.rig.bones[B.footR].getWorldPosition(foot);
    if (!frame) first.copy(foot);
    slip = Math.max(slip, first.distanceTo(foot));
    if (w.phase === 0) {
      held++;
      peak = Math.max(peak, Math.abs(h.rig.rot[3*B.head+1]));
      if (job === 'horse' && frame%10 === 0) {
        h.root.updateMatrixWorld(true);
        const from = w.tool.getWorldPosition(hand);
        const dir = new Vector3(0,0,1).transformDirection(w.tool.matrixWorld);
        const hit = new Raycaster(from,dir).intersectObject(w.horse!.root,true)[0];
        expect(hit).toBeDefined();
        expect(Math.abs(hit!.distance - .078)).toBeLessThan(.02);
      }
    }
    if (held && w['pause'] < 0) { change = w.phase; break; }
  }
  if (process.env.MOTION) console.log(job + ' pause', {gap,slip,peak,held,change});
  expect(held).toBeGreaterThan(65);
  expect(change).toBeGreaterThan(0);
  expect(w['wait']).toBeGreaterThan(12);
  expect(peak).toBeGreaterThan(.12);
  expect(gap).toBeLessThan(.02);
  expect(slip).toBeLessThan(.002);
});

it('the dealer looks toward an arrival on either side, then finishes the visit without another interruption', () => {
  for (const side of [-1,1]) {
    const h = buildHumanoid(lookFor('townsman_b'), 17);
    const a = new HumanAnim(h);
    a.seed = 7.4;
    a.workAt({ job:'cards', position:{x:0,y:0,z:0}, facing:Math.PI/2, surfaceHeight:.768, clearance:.3 });
    const w = a['work']!;
    const visitor = new Vector3(3,0,side*3);
    let turns = 0, last = false, peak = 0;
    for (let i=0; i<600; i++) {
      a.update(1/60,visitor);
      if (w['pause'] >= 0 && !last) turns++;
      last = w['pause'] >= 0;
      peak = Math.max(peak, -side*h.rig.rot[B.head*3+1]);
    }
    expect(turns).toBe(1);
    expect(peak).toBeGreaterThan(.36);
  }
});

it('carries the load between stops without letting go', () => {
  const h = buildHumanoid(lookFor('townsman_b'), 17);
  const a = new HumanAnim(h);
  a.setJob('crate');
  a.speed = 1.35;
  let steps = 0;
  for (let i = 0; i < 180; i++) {
    h.root.position.z += a.speed / 60;
    a.update(1/60);
    if (a.stepped) steps++;
    for (const side of [-1, 1]) {
      const hand = side < 0 ? h.sockets.handR : h.sockets.handL;
      const grip = a['work']!.tool.localToWorld(new Vector3(side * .288, 0, 0));
      expect(hand.getWorldPosition(new Vector3()).distanceTo(grip)).toBeLessThan(.02);
    }
  }
  expect(steps).toBeGreaterThan(3);
});

for (const job of JOBS) it(job + ' keeps hands on the grips and boots on the ground', {timeout: job === 'horse' ? 30000 : 5000}, () => {
  const h = buildHumanoid(lookFor('townsman_b'), 17);
  h.root.position.set(220,250,60);
  h.root.rotation.y = -.87;
  h.root.scale.setScalar(1.08);
  const a = new HumanAnim(h);
  a.seed = 2;
  a.setJob(job);
  const work = a['work']!;
  let gap = 0, slip = 0, contact = Infinity, brushGap = 0;
  let support = 0, free = 0;
  const v = new Vector3();
  const foot = (i: number) => h.rig.bones[i].localToWorld(new Vector3(0,-.07,.15));
  const start = new Vector3();
  for (let j=0;j<320;j++) {
    a.update(1/60);
    h.root.updateMatrixWorld(true);
    const read = (p: Vector3) => h.root.worldToLocal(p);
    const l = h.rig.rot[B.shinL * 3], r = h.rig.rot[B.shinR * 3];
    support += Math.min(l, r) / 320;
    free += Math.max(l, r) / 320;
    gap = Math.max(gap, read(h.sockets.handL.getWorldPosition(v)).distanceTo(work.left),
      read(h.sockets.handR.getWorldPosition(v)).distanceTo(work.right));
    if (!j) start.copy(foot(B.footR));
    slip = Math.max(slip, start.distanceTo(foot(B.footR)), Math.abs(read(foot(B.footL)).y));
    const tip = (x: number,y: number,z: number) => v.set(x,y,z).applyQuaternion(work.tool.quaternion).add(work.tool.position);
    if (job==='hammer') contact = Math.min(contact, tip(0,-.073,.22).distanceTo(new Vector3(-.18,1.038,.56)));
    if (job==='sweep') contact = Math.min(contact, Math.abs(tip(0,.012,0).y-.012));
    if (job==='wipe') contact = Math.min(contact, Math.abs(work.tool.position.y-1.02));
    if (job==='saw') contact = Math.min(contact, Math.abs(tip(0,-.06,.26).y-1.02));
    if (job==='cards') contact = Math.min(contact, Math.abs(tip(0,-.003,0).y-.98));
    if (job==='horse' && j%5===0) {
      // Cast from the back of the brush into the posed horse, including breathing.
      const from = work.tool.getWorldPosition(new Vector3());
      const dir = new Vector3(0,0,1).transformDirection(work.tool.matrixWorld);
      const hit = new Raycaster(from,dir).intersectObject(work.horse!.root,true)[0];
      expect(hit).toBeDefined();
      expect(hit!.distance / h.root.scale.x).toBeCloseTo(.078, 1);
      brushGap = Math.max(brushGap, Math.abs(hit!.distance / h.root.scale.x - .078));
      contact = brushGap;
    }
    if (job==='smoke') {
      expect(Math.abs(work.left.y-1.07)).toBeLessThan(.04);
      const lips = read(h.rig.bones[B.head].localToWorld(new Vector3(0,.045,.11)));
      contact = Math.min(contact, tip(0,0,-.061).distanceTo(lips));
    }
    if (job==='pump') contact = Math.min(contact, work.tool.position.distanceTo(new Vector3(0,1.235,.67)));
    if (job==='paper'||job==='crate') {
      const grip = work.tool.worldToLocal(h.sockets.handL.getWorldPosition(v));
      const handle = job==='paper' ? new Vector3(.252,-.104,-.061) : new Vector3(.288,0,0);
      contact = grip.distanceTo(handle);
      expect(contact).toBeLessThan(.02);
    }
  }
  if (process.env.MOTION) {
    const t = process.threadCpuUsage();
    for (let i=0;i<1200;i++) a.update(1/60);
    const {user,system} = process.threadCpuUsage(t);
    console.log(job, { gap, slip, contact, cpuMs: (user+system)/1200000 });
  }
  expect(support).toBeLessThan(job === 'saw' ? .55 : .2);
  expect(free).toBeGreaterThan(support + .12);
  expect(gap).toBeLessThan(.02);
  expect(slip).toBeLessThan(.002);
  expect(contact).toBeLessThan(.02);
  a.setJob(null);
  expect(work.group.parent).toBeNull();
  a.setJob(job);
  expect(a['work']).toBe(work);
});
