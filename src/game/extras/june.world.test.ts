// June's race on the built land: her line keeps the room it says it has, and against the ordinary mare, ridden by the
// game's own horse code, she is beaten by a good ride and not by a canter.
import { writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { input } from '../../input';
import { GROUPS_PLAYER, RAPIER } from '../../physics/physics';
import { headlessWorld, type HeadlessWorld } from '../../world/headless.node';
import { wrap } from '../horse-logic';
import { mareRunner } from '../marerunner.node';
import { HorseBody } from './june-body';
import { farOf, gateMarks, JuneRide, Loop, RIDE } from './june-logic';

const GATES = [{ x: 440, z: 240 }, { x: 431, z: 336 }, { x: 403, z: 306 }, { x: 413, z: 262 }];
const loop = new Loop();
let w: HeadlessWorld;

beforeAll(async () => {
  (globalThis as { location?: unknown }).location ??= { search: '' };
  await RAPIER.init();
  w = await headlessWorld();
  for (let z = 225; z <= 350; z += 15) for (let x = 385; x <= 450; x += 15) w.physics.ensureTerrain({ x, y: w.heightAt(x, z), z });
  w.physics.step();
}, 600000);

describe("June's line on the ranch", () => {
  it('is open ground as wide as it says, for a horse and a rider', () => {
    const ph = w.physics;
    const box = new RAPIER.Cuboid(0.42, 0.85, 1.2);
    const o = { x: 0, z: 0, yaw: 0 };
    const shut: string[] = [];
    for (let s = 0; s < loop.long; s += 0.5) {
      loop.at(s, 0, o);
      const mid = ph.groundY(o.x, w.heightAt(o.x, o.z) + 1.4, o.z, 4);
      for (const lat of [-loop.left(s), -loop.left(s) / 2, 0, loop.right(s) / 2, loop.right(s)]) {
        loop.at(s, lat, o);
        const y = ph.groundY(o.x, mid + 1.4, o.z, 4);
        const q = { x: 0, y: Math.sin(o.yaw / 2), z: 0, w: Math.cos(o.yaw / 2) };
        // (type 6 is the land itself: the bank up from the road is ridden over, not round)
        const hit = ph.world.intersectionWithShape({ x: o.x, y: y + 1.35, z: o.z }, q, box, undefined, GROUPS_PLAYER, undefined, undefined, (c) => (c.shape.type as number) !== 6);
        if (hit || Math.abs(y - mid) > 1.2) shut.push(`${s.toFixed(1)} m on, ${lat.toFixed(2)} to the side (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`);
      }
    }
    if (process.env.JUNE) writeFileSync('.shots/shut.txt', shut.join('\n'));
    expect(shut).toEqual([]);
  }, 120000);

  /** The mare round the course against her: `run` says when the rider asks for the gallop. */
  function race(fps: number, run: (t: number) => boolean): { his: number; hers: number; swaps: number; closest: number; where: string; gaps: string } {
    const mare = mareRunner(w.physics, w.heightAt);
    const at = { x: 0, z: 0, yaw: 0 };
    loop.at(0, -2, at);
    expect(mare.place(at.x, w.heightAt(at.x, at.z), at.z, at.yaw)).toBe(true);
    const june = new JuneRide(loop, 1.6);
    const body = new HorseBody(w.physics);
    const marks = gateMarks(loop, GATES);
    const him = { x: 0, z: 0, v: 0, far: 0 };
    const h = mare.horse as unknown as { stamina: number; winded: boolean; speed: number; yaw: number };
    let [t, gate, his, hers, swaps, lead, closest] = [0, 0, 0, 0, 0, 0, 99];
    let gaps = '';
    let where = '';
    while ((!his || !hers) && t < 120) {
      const p = mare.pos;
      loop.at(him.far + 5, 0, at);
      const yaw = Math.atan2(at.x - p.x, at.z - p.z);
      input.inject.hold('sprint', run(t) && Math.abs(wrap(yaw - h.yaw)) < 0.5 && !h.winded && h.stamina > 0.04);
      mare.frame(1 / fps, yaw, true);
      const from = gate ? marks[gate - 1]! : 0;
      if (!his) him.far = Math.max(him.far, farOf(loop, p.x, p.z, from, marks[gate]!));
      him.x = p.x;
      him.z = p.z;
      him.v = h.speed;
      if (!his && Math.hypot(GATES[gate % 4]!.x - p.x, GATES[gate % 4]!.z - p.z) < 6.5 && ++gate === marks.length) his = t;
      june.ride(1 / fps, him);
      body.at(june.x, w.physics.groundY(june.x, w.heightAt(june.x, june.z) + 1.4, june.z, 4), june.z, june.yaw);
      if (!hers && june.done) hers = t;
      t += 1 / fps;
      if (his || hers) continue;
      const gap = june.s - him.far;
      if (Math.abs(gap) > 1 && Math.sign(gap) !== lead) {
        if (lead) swaps++;
        lead = Math.sign(gap);
      }
      const d = Math.hypot(june.x - p.x, june.z - p.z);
      if (d < closest) {
        closest = d;
        where = `at ${t.toFixed(1)} s, she (${june.x.toFixed(1)}, ${june.z.toFixed(1)}) at ${june.v.toFixed(1)} m/s, ${june.lat.toFixed(1)} off her line, the mare (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) at ${h.speed.toFixed(1)}, gap ${gap.toFixed(1)}`;
      }
      if (Math.floor(t / 3) !== Math.floor((t - 1 / fps) / 3)) gaps += ` ${gap.toFixed(0)}`;
    }
    input.inject.hold('sprint', false);
    body.dispose();
    mare.leave();
    return { his, hers, swaps, closest, where, gaps };
  }

  it('is the same race at 30, 60 and 120 frames a second', () => {
    const [a, b, c] = [race(30, (t) => t % 12 < 5), race(60, (t) => t % 12 < 5), race(120, (t) => t % 12 < 5)];
    expect(Math.abs(a.hers - c.hers), `${a.hers} ${b.hers} ${c.hers}`).toBeLessThan(1);
    expect(Math.abs(b.hers - c.hers)).toBeLessThan(1);
  }, 240000);

  it('is beaten by a good ride on the ordinary mare, and not by a canter', () => {
    const good = race(60, () => true);
    const fair = race(60, (t) => t % 12 < 5);
    const canter = race(60, () => false);
    if (process.env.JUNE) writeFileSync(process.env.JUNE, JSON.stringify({ good, fair, canter }, null, 1));
    expect(good.his).toBeLessThan(good.hers - 1);
    expect(good.hers - good.his).toBeLessThan(5);
    expect(canter.hers).toBeLessThan(canter.his - 1);
    // (a middling ride is a race: the lead changes hands, and it is close at the line)
    expect(fair.swaps).toBeGreaterThanOrEqual(2);
    expect(Math.abs(fair.his - fair.hers)).toBeLessThan(2);
    for (const r of [good, fair, canter]) expect(r.closest, r.where).toBeGreaterThan(RIDE.least);
  }, 240000);
});
