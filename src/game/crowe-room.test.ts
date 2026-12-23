// Crowe shuts his plate and blows his boiler; a lamp post he is baited into opens him.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { RAPIER } from '../physics/physics';
import { hasBake, headlessWorld } from '../world/headless.node';
import { arena, type Arena } from './arena.node';
import { HALL, LAST, NEED, POSTS, rammed, SHUT } from './crowe-logic';
import { CroweRoom, ended } from './crowe-room';
import type { Mob } from './mobs/mob';

it('stays dead in a save made between his survey and the hand-in, and comes for whoever has yet to take it', () => {
  const at = (state: string, i: number) => ended({ stateOf: () => state, objectiveIndex: () => i });
  expect([7, 8, 9, 10].map((i) => at('active', i))).toEqual([false, false, true, true]);
  expect(at('ready', -1)).toBe(true);
  // (after that his flag has him gone, or a day's run has him back)
  expect(at('done', -1)).toBe(false);
});

describe('running into a post', () => {
  const posts = [{ x: 0, z: 10, down: false }];
  it('counts when it is in the way and near, and never twice', () => {
    expect(rammed(0, 8.9, 0, 1, 0.6, posts)).toBe(0);
    expect(rammed(0.9, 8.9, 0, 1, 0.6, posts)).toBe(0);
    expect(rammed(1.4, 8.9, 0, 1, 0.6, posts)).toBe(-1);
    expect(rammed(0, 6, 0, 1, 0.6, posts)).toBe(-1);
    expect(rammed(0, 11, 0, 1, 0.6, posts)).toBe(-1);
    expect(rammed(0, 8.9, 0, 1, 0.6, [{ ...posts[0]!, down: true }])).toBe(-1);
  });
});

describe('the fight', () => {
  let a: Arena;
  let room: CroweRoom;
  beforeAll(async () => {
    a = await arena({ level: 18, floor: HALL.y, at: HALL });
    room = new CroweRoom(a.g);
  });
  const begin = (hp: number): Mob => {
    a.clear();
    a.player.teleport(HALL.x, HALL.y, HALL.z, 0);
    const m = a.foe('boss_crowe', HALL.x, HALL.z + 5);
    m.home.set(HALL.x, HALL.y, HALL.z);
    m.hp = m.maxHp * hp;
    return m;
  };
  const step = (secs: number, each: () => void = () => {}): void =>
    a.run(secs, () => {
      a.state.save.hp = a.state.maxHp;
      room.update(1 / 60);
      each();
    });

  it('at two thirds he shuts: hardly a shot is worth anything, till a post is between them when he runs', () => {
    const m = begin(0.6);
    step(1);
    expect(m.mem.vent).toBe(NEED[2]);
    expect(m.mem.shut).toBe(1);
    const hp = m.hp;
    a.mobs.damage(m, 1000, { dir: new THREE.Vector3(-Math.sin(m.yaw), 0, -Math.cos(m.yaw)), kind: 'bullet' });
    expect(hp - m.hp).toBeLessThan(1000 * SHUT * 1.05);
    // (but the pipes on his back are as good as ever: his ordinary plate stops 40 in the 100)
    const back = m.hp;
    a.mobs.damage(m, 100, { dir: new THREE.Vector3(Math.sin(m.yaw), 0, Math.cos(m.yaw)), kind: 'bullet' });
    expect(back - m.hp).toBeGreaterThan(55);
    // stand behind whichever post is farthest from him
    let open = -1;
    const t0 = a.real;
    step(30, () => {
      if (m.openT > 0 && open < 0) open = a.real - t0;
      if (open >= 0) return;
      const p = [...POSTS].sort((q, r) => Math.hypot(r.x - m.pos.x, r.z - m.pos.z) - Math.hypot(q.x - m.pos.x, q.z - m.pos.z))[0]!;
      const d = Math.hypot(p.x - m.pos.x, p.z - m.pos.z) || 1;
      a.player.teleport(p.x + ((p.x - m.pos.x) / d) * 2, HALL.y, p.z + ((p.z - m.pos.z) / d) * 2, 0);
    });
    expect(open).toBeGreaterThan(1);
    expect(open).toBeLessThan(15);
    expect(m.mem.vent).toBe(0);
  });

  it('blows itself out in the end for somebody who never finds the way', () => {
    const m = begin(0.6);
    let shut = 0;
    step(45, () => {
      a.player.teleport(HALL.x, HALL.y, HALL.z, 0);
      if (m.mem.shut === 1) shut += 1 / 60;
    });
    expect(shut).toBeGreaterThan(5);
    expect(shut).toBeLessThan(36);
    expect(m.mem.shut === 1).toBe(false);
  });

  it('at the last he runs three times and is spent, and again; and is never shut', () => {
    const m = begin(0.19);
    const runs: number[] = [];
    let n = 0;
    let was = Infinity;
    let open = false;
    step(45, () => {
      // (somebody who steps out of his way)
      a.player.iframes = 1;
      const coming = m.landsIn();
      if (coming !== Infinity && was === Infinity) n++;
      was = coming;
      if (m.openT > 0 && !open) {
        runs.push(n);
        n = 0;
        expect(m.openT).toBeGreaterThan(LAST.spent - 0.2);
      }
      open = m.openT > 0;
      expect(m.mem.vent ?? 0).toBe(0);
    });
    expect(m.mem.phase).toBe(4);
    expect(runs.length).toBeGreaterThanOrEqual(2);
    // (a post he runs into on the way opens him sooner)
    for (const r of runs) expect(r).toBeLessThanOrEqual(LAST.runs);
    expect(Math.max(...runs)).toBe(LAST.runs);
  });
});

describe.skipIf(!hasBake())('his hall as built', () => {
  it('has clear floor round every post, and headroom over it', async () => {
    await RAPIER.init();
    const w = await headlessWorld();
    w.physics.ensureTerrain({ x: HALL.x, y: HALL.y, z: HALL.z });
    for (const [i, p] of POSTS.entries()) {
      const g = w.physics.groundY(p.x, HALL.y + 2, p.z, 5);
      expect(Math.abs(g - HALL.y), `post ${i} floor ${g}`).toBeLessThan(0.5);
      expect(w.physics.raycast(new THREE.Vector3(p.x, g + 0.2, p.z), new THREE.Vector3(0, 1, 0), 4.4), `post ${i} headroom`).toBeNull();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const hit = w.physics.raycast(new THREE.Vector3(p.x, g + 1, p.z), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 2.2);
        expect(hit?.point ?? null, `post ${i} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeNull();
      }
    }
  }, 900_000);
});
