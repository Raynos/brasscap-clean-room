// Crowe shuts his plate and blows his boiler; a lamp post he is baited into opens him.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { RAPIER } from '../physics/physics';
import { hasBake, headlessWorld } from '../world/headless.node';
import { arena, type Arena } from './arena.node';
import { HALL, keepsAt, LAST, NEED, PIPES, POSTS, limps, rammed, roundsAt, SHUT, STEP, STEPS } from './crowe-logic';
import { BOSS_ON } from './boss-on';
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

describe('the steps', () => {
  it('the last of him goes by the clock: more of it for whoever has him there early, and never more than he has breath for', () => {
    expect(roundsAt(100)).toBe(LAST.rounds.most);
    expect(roundsAt(155)).toBe(5);
    expect(roundsAt(200)).toBe(LAST.rounds.plain);
    expect(roundsAt(999)).toBe(LAST.rounds.plain);
  });

  it('no gun takes him past one that has not been played, and there is always more of him to be had once he is open', () => {
    let low = 1;
    for (let step = 1; step < STEP.last; step++) {
      const [busy, open] = [step > 1 ? keepsAt(step, true, 0, 3) : 1, keepsAt(step, false, 0, 3)];
      expect(busy).toBeLessThanOrEqual(low);
      expect(open).toBeLessThan(busy);
      // (under the line, or he would stand at it for good)
      expect(open).toBeLessThan(STEPS[step - 1]!);
      expect(open).toBeGreaterThan(STEPS[step] ?? 0);
      low = open;
    }
    for (const rounds of [LAST.rounds.plain, LAST.rounds.most]) {
      for (let r = 0; r < rounds; r++) {
        expect(keepsAt(STEP.last, true, r, rounds)).toBeLessThan(low);
        low = keepsAt(STEP.last, false, r, rounds);
      }
      expect(low).toBe(0);
      low = STEPS[4];
    }
  });
});

describe('another try at him', () => {
  it('begins at the step where they fell, from the first fall on, and not beyond the falling of the silver', () => {
    expect(limps(1)).toBeNull();
    expect(limps(2)).toBeNull();
    expect(limps(3)).toEqual({ hp: STEPS[1] - 0.005, from: 2 });
    expect(limps(4)).toEqual({ hp: STEPS[2] - 0.005, from: 3 });
    expect(limps(6)).toEqual({ hp: STEPS[2] - 0.005, from: 3 });
  });
});

describe('a bottle', () => {
  it('is found by whoever comes to the next part of it hurt and with none, two after a fall, and by nobody else', () => {
    const st = { dead: false, maxHp: 100, save: { hp: 30, level: 16 }, n: 0, bestTonic: () => (st.n ? 'x' : null), giveItem: (_: string, k: number) => ((st.n += k), 0) };
    const room = Object.assign(Object.create(CroweRoom.prototype), { g: { state: st }, had: 0, fell: false, falls: 0, reached: 0, lame: null }) as unknown as { bottle(step: number): void };
    room.bottle(1);
    expect(st.n).toBe(0);
    room.bottle(2);
    room.bottle(2);
    expect(st.n).toBe(1);
    room.bottle(3);
    expect(st.n).toBe(1);
    st.n = 0;
    st.save.hp = 90;
    room.bottle(4);
    expect(st.n).toBe(0);
    room.bottle(5);
    st.dead = true;
    room.bottle(5);
    st.dead = false;
    room.bottle(1);
    expect(st.n).toBe(2);
  });
});

describe('the fight', () => {
  let a: Arena;
  let room: CroweRoom;
  beforeAll(async () => {
    a = await arena({ level: 18, floor: HALL.y, at: HALL });
    // (without his big moment, which has tests of its own: crowe-boil.test.ts)
    const was = BOSS_ON.crowe;
    BOSS_ON.crowe = false;
    room = new CroweRoom(a.g);
    BOSS_ON.crowe = was;
  });
  const begin = (hp: number): Mob => {
    a.clear();
    a.player.teleport(HALL.x, HALL.y, HALL.z, 0);
    const m = a.foe('boss_crowe', HALL.x, HALL.z + 5);
    m.home.set(HALL.x, HALL.y, HALL.z);
    m.hp = m.maxHp * hp;
    // (a slow one: he has the plain way of it. mem.began is his own clock)
    m.mem.began = -999;
    return m;
  };
  const step = (secs: number, each: () => void = () => {}): void =>
    a.run(secs, () => {
      a.state.save.hp = a.state.maxHp;
      room.update(1 / 60);
      each();
    });

  it('at three quarters he shuts: hardly a shot is worth anything, till a post is between them when he runs', () => {
    const m = begin(0.77);
    step(1);
    expect(m.mem.vent).toBe(NEED[2]!.plain);
    expect(m.mem.shut).toBe(1);
    const hp = m.hp;
    a.mobs.damage(m, 200, { dir: new THREE.Vector3(-Math.sin(m.yaw), 0, -Math.cos(m.yaw)), kind: 'bullet' });
    expect(hp - m.hp).toBeLessThan(200 * SHUT * 1.05);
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
    const m = begin(0.7);
    let shut = 0;
    step(45, () => {
      a.player.teleport(HALL.x, HALL.y, HALL.z, 0);
      if (m.mem.shut === 1) shut += 1 / 60;
    });
    expect(shut).toBeGreaterThan(5);
    expect(shut).toBeLessThan(36);
    expect(m.mem.shut === 1).toBe(false);
  });

  it('asks more of whoever was quick', () => {
    const m = begin(0.7);
    delete m.mem.began;
    step(1);
    expect(m.mem.vent).toBe(NEED[2]!.more);
  });

  it('keeps behind his plate till his men are down', () => {
    const m = begin(0.59);
    step(4);
    const his = a.mobs.list.filter((x) => x !== m && !x.dead);
    expect(his.length).toBe(1);
    expect(m.mem.shut).toBe(1);
    const front = (n: number): void => void a.mobs.damage(m, n, { dir: new THREE.Vector3(-Math.sin(m.yaw), 0, -Math.cos(m.yaw)), kind: 'bullet' });
    for (let i = 0; i < 40; i++) front(1000);
    expect(m.hpFrac).toBeGreaterThan(STEPS[2]);
    for (const x of his) a.mobs.damage(x, 1e6, { dir: new THREE.Vector3(0, 0, 1), kind: 'bullet' });
    step(0.5);
    expect(m.mem.shut).toBe(0);
    front(9000);
    expect(m.hpFrac).toBeLessThan(STEPS[2]);
  });

  it('with his boiler running over, it is only from behind that a pipe goes, and the last of them opens him', () => {
    const m = begin(0.27);
    step(1);
    expect(m.mem.pipes).toBe(PIPES.n.plain);
    const blow = (s: number): void => void a.mobs.damage(m, 5, { dir: new THREE.Vector3(Math.sin(m.yaw) * s, 0, Math.cos(m.yaw) * s), kind: 'bullet' });
    for (let i = 0; i < 12; i++) step(0.35, i ? undefined : () => blow(-1));
    expect(m.mem.pipes).toBe(PIPES.n.plain);
    // (a shotgun's pellets are one blow)
    for (let i = 0; i < 9; i++) blow(1);
    expect(m.mem.pipes).toBe(PIPES.n.plain);
    let n = 0;
    for (; n < 30 && m.mem.pipes! > 0; n++) {
      blow(1);
      step(0.35);
    }
    expect(n).toBeGreaterThanOrEqual(PIPES.n.plain * PIPES.blows - 1);
    expect(m.openT).toBeGreaterThan(PIPES.open - 1);
    expect(m.mem.shut).toBe(0);
  });

  it('turns no faster than so much iron can while it does: somebody at a run gets round him', () => {
    const m = begin(0.27);
    let t = 0;
    let round = Infinity;
    step(12, () => {
      t += 1 / 60;
      const at = 0.95 * t; // 5 m off at under 5 m/s
      a.player.iframes = 1;
      a.player.teleport(m.pos.x + Math.sin(at) * 5, HALL.y, m.pos.z + Math.cos(at) * 5, 0);
      const off = Math.abs(Math.atan2(Math.sin(at - m.yaw), Math.cos(at - m.yaw)));
      if (off > 1.95) round = Math.min(round, t);
    });
    expect(round).toBeLessThan(12);
  });

  it('at the last he runs three times and is spent, and again; and is never shut', () => {
    const m = begin(0.13);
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
    expect(m.mem.phase).toBe(STEP.last);
    expect(runs.length).toBeGreaterThanOrEqual(2);
    // (a post he runs into on the way opens him sooner)
    for (const r of runs) expect(r).toBeLessThanOrEqual(LAST.runs);
    expect(Math.max(...runs)).toBe(LAST.runs);
  });

  it('whoever fell to him behind his men finds him there again, and he goes on from there', () => {
    let m = begin(1);
    step(0.2);
    m.hp = m.maxHp * 0.5;
    step(1);
    expect(m.mem.phase).toBe(STEP.men);
    a.run(0.2, () => {
      a.state.save.hp = 0;
      room.update(1 / 60);
    });
    a.state.revive(1);
    m = begin(1);
    delete m.mem.began;
    step(0.5);
    // (he looks up first: how long that takes is his own affair)
    for (let i = 0; i < 20 && m.state === 'notice'; i++) step(0.1);
    step(0.1);
    expect(m.hp / m.maxHp).toBeLessThan(STEPS[1]);
    expect(m.hp / m.maxHp).toBeGreaterThan(STEPS[2]);
    expect(m.mem.phase).toBe(STEP.men);
    expect(m.mem.calls! + (m.mem.menAt === undefined ? 0 : 1)).toBeGreaterThan(0);
  });

  it('one still on his way back is not whole yet: he is found hurt once he is; and after a second fall at the very step', () => {
    const r = room as unknown as { falls: number; reached: number; lame: unknown; had: number; fell: boolean };
    const fall = (): void => {
      a.run(0.2, () => {
        a.state.save.hp = 0;
        room.update(1 / 60);
      });
      a.state.revive(1);
    };
    // (one that is dead ends all of it)
    Object.assign(r, { falls: 0, reached: 0, lame: null, had: 0, fell: false });
    let m = begin(1);
    step(0.2);
    m.hp = m.maxHp * 0.5;
    step(1);
    expect(m.mem.phase).toBe(STEP.men);
    fall();
    m = begin(0.44);
    m.mem.phase = STEP.men;
    m.state = 'fight';
    step(0.1);
    expect(m.hp / m.maxHp).toBeLessThan(0.45);
    m.hp = m.maxHp;
    m.mem.phase = 1;
    step(0.1);
    expect(m.hp / m.maxHp).toBeLessThan(STEPS[0]);
    fall();
    expect(r.falls).toBe(2);
    m = begin(1);
    step(0.1);
    expect(m.hp / m.maxHp).toBeLessThan(STEPS[1]);
    expect(m.hp / m.maxHp).toBeGreaterThan(STEPS[2]);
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
