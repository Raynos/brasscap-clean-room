import { afterEach, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { bus } from '../core/events';
import { POIS } from '../world/pois';
import { arena } from './arena.node';
import { SPAWNS } from './data/spawns';
import { QuestLog } from './quests/questlog';
import { RegionMap } from './rpg/logic';
import type { Mob } from './mobs/mob';

const posts = SPAWNS.filter((s) => s.id.startsWith('lazy_k.siege_'));
afterEach(() => bus.clear());

it('keeps both lines in the Lazy K, in range of the windows and facing in', () => {
  expect(posts).toHaveLength(8);
  const map = RegionMap.fromPois(POIS);
  for (const s of posts) {
    const d = Math.hypot(s.x - 448, s.z - 248.75);
    expect(d, s.id).toBeGreaterThanOrEqual(20);
    expect(d, s.id).toBeLessThanOrEqual(25);
    expect(map.at({ ...s, y: 250.6 })).toBe('lazy_k');
    expect(s.yaw).toBeCloseTo(Math.atan2(448 - s.x, (s.z < 250 ? 246.05 : 251.45) - s.z));
  }
});

// Play the real spawn, brain, damage, death, quest, and chase handoff code on
// an empty level floor. No injected kill events and no edited counters in play.
async function ranch(count: number, objective = 2) {
  const a = await arena({ level: 4, floor: 250.6 });
  a.physics.addTrimesh(
    new Float32Array([310, 250.6, 120, 560, 250.6, 120, 560, 250.6, 380, 310, 250.6, 380]),
    new Uint32Array([0, 2, 1, 0, 3, 2]),
  );
  a.physics.step();
  const save = a.state.save;
  save.quests = {
    mq01: { state: 'done', objective: 5, count: 0 },
    mq02: { state: 'done', objective: 5, count: 0 },
    mq03: { state: 'active', objective, count },
  };
  const log = new QuestLog(a.state);
  const map = RegionMap.fromPois(POIS);
  log.regionAt = (p) => map.at(p);
  log.markWorld = { foe: (id) => a.mobs.foeAt(id) };
  a.mobs.addSpawns(posts);
  const shots: string[] = [];
  a.g.sound.cue = (name: string) => shots.push(name);
  const live = () => a.mobs.list.filter((m) => !m.dead && !m.leaving);
  let peak = 0;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      a.g.time += 1 / 30;
      a.mobs.update(1 / 30);
      log.update(1 / 30, a.player.pos);
      peak = Math.max(peak, live().filter((m) => m.aggro).length);
    }
  };
  const stand = (x: number, z: number) => a.player.teleport(x, 250.61, z, 0);
  const hit = (m: Mob, dmg = 9999) => a.mobs.damage(m, dmg, { dir: new Vector3(1, 0, 0), kind: 'bullet' });
  const done = () => {
    log.dispose();
    a.clear();
    a.physics.world.free();
  };
  return { a, live, shots, tick, stand, hit, done, peak: () => peak, q: save.quests.mq03!, log };
}

it('plays the crossing, an early kill, both lines and all eight credited deaths through the door and past respawn', async () => {
  const { a, live, shots, tick, stand, hit, done, peak, q, log } = await ranch(0, 1);
  try {
    stand(430, 170);
    const hp = a.state.hp;
    tick(110);
    expect(shots).toContain('shot_revolver');
    expect(shots).toContain('shot_coachgun');
    expect(a.state.hp).toBe(hp);
    stand(430, 215);
    tick(155); // a complete rotation of both pairs, including a possible peek
    expect(live()).toHaveLength(8);
    expect(live().every((m) => !m.aggro)).toBe(true);
    expect(shots).toContain('glass_break');
    hit(live()[0]!);
    tick(26);
    expect(q.objective).toBe(1);
    expect(q.count).toBe(0);
    expect(live().filter((m) => m.aggro)).toHaveLength(3);
    stand(433, 255);
    tick(80);
    expect(q.objective).toBe(2);
    expect(live()).toHaveLength(8);
    expect(peak()).toBe(4);
    const aPlayer = a.player.pos;
    const nearest = live().sort((a, b) => a.pos.distanceToSquared(aPlayer) - b.pos.distanceToSquared(aPlayer))[0]!;
    expect(log.waypoints().find((w) => w.questId === 'mq03')).toMatchObject({ x: nearest.x, z: nearest.z });
    const holster = vi.spyOn(a.g.combat, 'putAway');
    const turn = vi.spyOn(a.cam.director, 'follow');
    for (let i = 0; i < 8; i++) {
      const m = live().find((m) => m.aggro) ?? live()[0]!;
      expect(a.mobs.foeAt(m.spawnId)).toBe(m.wpos);
      expect(hit(m)).toBe(true);
      tick(2);
      if (i < 7) expect(q.count).toBe(i + 1);
      if (i === 6) {
        tick(30);
        expect(live()[0]!.mem.siegeRun).toBe(1);
      }
    }
    expect(peak()).toBe(4);
    expect(log.objectiveIndex('mq03')).toBe(3);
    expect(shots).toContain('door');
    expect(holster).toHaveBeenCalledOnce();
    const first = turn.mock.calls[0]!;
    expect(first[0]).toBe('play');
    expect(first[1]).toBeCloseTo(Math.atan2(447.66 - aPlayer.x, 248.75 - aPlayer.z), 1);
    expect(a.g.gfx.scene.getObjectByName('Lazy K front door')).toBeTruthy();
    a.g.time += 90;
    tick(15);
    expect(live()).toHaveLength(0);
    for (const p of posts) expect(a.mobs.foeAt(p.id)).toBeNull();

    // After hand-in even leaving the region for an hour cannot restart the siege.
    q.state = 'done';
    a.state.save.playSeconds += 3600;
    stand(430, 80);
    tick(30);
    stand(430, 250);
    tick(60);
    expect(live()).toHaveLength(0);
    for (const p of posts) expect(a.mobs.foeAt(p.id)).toBeNull();
  } finally {
    done();
  }
});

it('brings the north cutthroats through the landing posts, within reach from the deck', async () => {
  const { live, stand, tick, hit, done } = await ranch(0);
  try {
    stand(435.2, 223);
    const through = new Set<string>();
    for (let i = 0; i < 210; i++) {
      tick();
      for (const m of live()) {
        if (!m.camp.endsWith('siege_north') || m.def.brain !== 'melee') continue;
        if (m.z < 226 && m.z > 224.5) {
          const x = 436.29 + (m.z - 225.66) * (60.27 / 147.79);
          expect(Math.abs(m.x - x), m.spawnId).toBeLessThan(0.7);
          if (Math.hypot(m.x - 435.2, m.z - 223) < 2.8) {
            through.add(m.spawnId);
            expect(hit(m)).toBe(true);
          }
        }
      }
    }
    expect([...through].sort()).toEqual(['lazy_k.siege_north.0', 'lazy_k.siege_north.2']);
  } finally {
    done();
  }
});

it('restores every mid-siege count without replaying scripts or waiting for respawns', async () => {
  for (let saved = 0; saved < 8; saved++) {
    const { live, stand, tick, hit, q, done } = await ranch(saved);
    try {
      stand(430, 250);
      tick(2);
      expect(live()).toHaveLength(8 - saved);
      for (const m of live()) {
        hit(m);
        tick();
      }
      expect(q.objective).toBe(3);
      expect(live()).toHaveLength(0);
    } finally {
      done();
    }
  }
});
