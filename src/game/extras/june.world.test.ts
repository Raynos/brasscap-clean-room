// June's race on the built land: her line keeps the room it says it has, and against the ordinary mare, ridden by the
// game's own horse code, she is beaten by a good ride and not by a canter.
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MeshBuilder } from '../../chars/build';
import { buildHumanoid } from '../../chars/humanoid';
import { input } from '../../input';
import { GROUPS_PLAYER, RAPIER } from '../../physics/physics';
import { headlessWorld, type HeadlessWorld } from '../../world/headless.node';
import { getActivity } from '../data/activities';
import type { Game } from '../game';
import { wrap } from '../horse-logic';
import { mareRunner } from '../marerunner.node';
import { NPC_LOOKS } from '../rpg/looks';
import { NpcActors } from '../rpg/npcs';
import { June, START } from './june';
import { HorseBody } from './june-body';
import { raceStart, RIDERS_LANE } from './stands';
import { farOf, gateMarks, JuneRide, Loop, RIDE } from './june-logic';

const GATES = [{ x: 440, z: 240 }, { x: 431, z: 336 }, { x: 403, z: 306 }, { x: 413, z: 262 }];
/** The lantern post of the race, on the left of the start. */
const POST = { x: 411.7, z: 260.4 };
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
    // (and clear of the poles and the ropes of the start)
    for (const pole of raceStart(new MeshBuilder(), () => 0, { x: 413, z: 262 }, GATES[0]!, 4.2, RIDERS_LANE)) {
      for (let s = 0; s < 14; s += 0.25) {
        for (const lat of [-loop.left(s), loop.right(s)]) {
          loop.at(s, lat, o);
          if (Math.hypot(o.x - pole.x, o.z - pole.z) < 0.55) shut.push(`a pole of the start, ${s} m on, ${lat} to the side`);
        }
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

  it('has June herself in the saddle: up at the line, round, a word, home to the rail and on her feet', () => {
    const mare = mareRunner(w.physics, w.heightAt);
    const said: string[] = [];
    const g = mare.game as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    g.horse = mare.horse;
    g.cam.director.cutTo = vi.fn();
    g.gfx.camera = new THREE.PerspectiveCamera();
    g.state.save.quests = {};
    g.story = { bark: (id: string) => said.push(id), hushed: false };
    g.rpg = { interact: { add: () => () => {} }, blackout: vi.fn(), quests: { quiet: true, past: false }, extras: {} };
    const npcs = (g.rpg.npcs = new NpcActors(g as unknown as Game));
    npcs.placeAll(() => 'done');
    const june = npcs.get('june')!;
    (june as unknown as { wear(h: unknown, g: unknown): void }).wear(buildHumanoid(NPC_LOOKS.june!, 3), g);
    // everybody else keeps out of this
    npcs.list.splice(0, npcs.list.length, june);
    expect(mare.place(413, w.heightAt(413, 262), 262, 1.5)).toBe(true);
    const her = new June(g as unknown as Game, getActivity('act_horse_race')!);
    const tick = (yaw: number, go: boolean) => {
      mare.frame(1 / 60, yaw, go);
      npcs.update(1 / 60);
      her.update(1 / 60);
    };
    for (let i = 0; i < 60; i++) tick(1.5, false);
    expect(her.here).toBe(true);
    expect(her.begin(false)).toBe(true);
    for (let t = 0; t < START; t += 1 / 60) tick(2.3, true); // (leaning on the reins does not start it early)
    const hips = june.human!.root.position;
    const gap = Math.hypot(hips.x - mare.pos.x, hips.z - mare.pos.z);
    expect(gap, 'side by side').toBeGreaterThan(2.6);
    expect(gap).toBeLessThan(4.2);
    expect(Math.hypot(mare.pos.x - 413, mare.pos.z - 262)).toBeLessThan(2.4);
    expect(june.free, 'nobody chats to a rider in a race').toBe(false);
    expect(said).toEqual(['106.01']);
    her.go();
    mare.horse.letGo();
    const marks = gateMarks(loop, GATES);
    const at = { x: 0, z: 0, yaw: 0 };
    let [gate, far, worst] = [0, 0, 0];
    let was = hips.clone();
    let t = 0;
    for (; t < 90 && gate < marks.length; t += 1 / 60) {
      far = Math.max(far, farOf(loop, mare.pos.x, mare.pos.z, gate ? marks[gate - 1]! : 0, marks[gate]!));
      loop.at(far + 5, 0, at);
      tick(Math.atan2(at.x - mare.pos.x, at.z - mare.pos.z), true);
      if (Math.hypot(GATES[gate % 4]!.x - mare.pos.x, GATES[gate % 4]!.z - mare.pos.z) < 6.5) gate++;
      her.follow(gate);
      worst = Math.max(worst, was.distanceTo(hips));
      was = hips.clone();
      expect(Math.abs(hips.y + 0.95 - (w.heightAt(hips.x, hips.z) + 1.4)), `on her horse at (${hips.x.toFixed(1)}, ${hips.z.toFixed(1)})`).toBeLessThan(1.6);
    }
    expect(gate).toBe(marks.length);
    expect(worst, 'no jump in a frame').toBeLessThan(0.45);
    const end = her.finish()!;
    expect(end.won, 'a canter does not beat her').toBe(false);
    expect(end.secs).toBeGreaterThan(0.5);
    for (let i = 0; i < 120; i++) tick(0, false);
    expect(said[1]).toMatch(/^106\.2/);
    // another go at once, called off in the middle of it: she is at the line again, and then home
    for (let i = 0; i < 90; i++) tick(0, false);
    expect(her.begin(true)).toBe(true);
    for (let s = 0; s < START; s += 1 / 60) tick(2.3, false);
    expect(Math.hypot(hips.x - 413, hips.z - 262)).toBeLessThan(2.6);
    expect(said.at(-1)).toBe('106.02');
    her.go();
    mare.horse.letGo();
    for (let i = 0; i < 180; i++) tick(2.3, false);
    her.off();
    expect(her.lead).toBe(null);
    let back = 0;
    const box = new RAPIER.Cuboid(0.42, 0.85, 1.1);
    const through = new Set<string>();
    for (; back < 60 && june.saddled; back += 1 / 60) {
      tick(0, false);
      const p = (her as unknown as { pos: THREE.Vector3; yaw: number });
      const q = { x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) };
      const hit = w.physics.world.intersectionWithShape({ x: p.pos.x, y: p.pos.y + 1.4, z: p.pos.z }, q, box, undefined, GROUPS_PLAYER, undefined, undefined, (c) => (c.shape.type as number) !== 6 && !c.parent()?.isKinematic());
      if (hit || Math.hypot(p.pos.x - POST.x, p.pos.z - POST.z) < 0.9) through.add(`${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)}`);
    }
    expect([...through], 'round what stands in the yard').toEqual([]);
    expect(back, 'home by herself').toBeLessThan(45);
    expect(said).toHaveLength(3);
    const horse = (her as unknown as { pos: THREE.Vector3 }).pos;
    for (let i = 0; i < 900 && june.led; i++) {
      tick(0, false);
      // (the palomino stands along x there: a metre and a bit each way, and half a metre wide)
      const inside = Math.abs(june.pos.x - horse.x) < 1.4 && Math.abs(june.pos.z - horse.z) < 0.55;
      expect(inside, `June walks through her horse at (${june.pos.x.toFixed(1)}, ${june.pos.z.toFixed(1)})`).toBe(false);
      expect(Math.hypot(june.pos.x - POST.x, june.pos.z - POST.z), 'and not into the lantern post').toBeGreaterThan(0.5);
    }
    expect(Math.hypot(june.pos.x - 412, june.pos.z - 258.6)).toBeLessThan(0.5);
    expect(june.free).toBe(true);
    expect(june.human!.root.rotation.x).toBe(0);
    her.dispose();
    mare.leave();
  }, 240000);
});
