// The first quest's road, walked at level 1 with every camp in the zone up
// and awake: from the lift to the sheriff nothing may take the drifter up.
// (Old Scratch's level 5 pack fought a level 1 drifter beside the mercantile.)
// The drifter is moved along the road at a walk, not steered. Needs the bake.
import { beforeAll, describe, expect, it } from 'vitest';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../../world/headless.node';
import { walkMap } from '../../world/walk.node';
import { arena, stubBrowser, watchBlows, type Arena } from '../arena.node';
import { poi } from '../../world/pois';
import { QUESTS } from '../data/quests';
import { SPAWNS } from '../data/spawns';
import { markFor } from '../quests/marks';
import { FIRST_WALK, inHaven, onFirstWalk, RaidWatch, raidAfter, raidStreet, STREETS } from './haven-logic';

const WALK = 4;

describe('where no camp may hunt', () => {
  it('is the streets always, and the lift road only while the first quest runs', () => {
    expect(inHaven({ x: 268, y: 250, z: 107 }, false)).toBe(true);
    expect(inHaven({ x: 252, y: 250, z: 165 }, true)).toBe(true);
    expect(inHaven({ x: 252, y: 250, z: 165 }, false)).toBe(false);
    // the canyon floor under the lift is another level
    expect(inHaven({ x: 252, y: 23, z: 165 }, true)).toBe(false);
  });
  it("Tobias's hunt puts its mark on Old Scratch's camp", () => {
    const o = QUESTS.find((q) => q.id === 'sq_old_scratch')!.objectives[0]!;
    const s = SPAWNS.find((q) => q.def === 'elite_old_scratch')!;
    expect(markFor(o)).toMatchObject({ x: s.x, z: s.z });
  });
  it("leaves the way from Rosa's camp to the foot of the climbing rope to whoever is learning the climb: no burrow by it", () => {
    for (const s of SPAWNS.filter((q) => (q.y ?? 250) < 60 && q.def.includes('wyrm')))
      for (let k = 0; k <= 1; k += 0.1) expect(Math.hypot(s.x - (330 + 24 * k), s.z - (292 + 19 * k)), s.id).toBeGreaterThan(40);
  });
  it('holds no camp of the mesa top', () => {
    const inside = SPAWNS.filter((s) => (s.y === undefined || Math.abs(s.y - 250) < 30) && (Math.hypot(s.x - STREETS.x, s.z - STREETS.z) < STREETS.r || onFirstWalk(s.x, s.z)));
    expect(inside.map((s) => s.id)).toEqual([]);
  });
});

describe('what a raid owes whoever holds the street', () => {
  it('points out the nearest after ten seconds without a hit, and stops the clock while nobody is near', () => {
    const w = new RaidWatch();
    const foes = [{ hp: 50, dist: 65 }, { hp: 50, dist: 70 }];
    let r = w.step(0.1, foes);
    for (let t = 0; t < 9.5; t += 0.1) r = w.step(0.1, foes);
    expect(r).toEqual({ runs: false, point: null });
    for (let t = 0; t < 1; t += 0.1) r = w.step(0.1, foes);
    expect(r.point).toBe(foes[0]);
    foes[0]!.hp = 30;
    foes[0]!.dist = 12;
    expect(w.step(0.1, foes)).toEqual({ runs: true, point: null });
    // between waves there is nobody at all
    expect(w.step(0.1, [])).toEqual({ runs: false, point: null });
  });
});

describe.skipIf(!hasBake())('the first quest road, on the ground as built', () => {
  let w: HeadlessWorld;
  let a: Arena;
  let log: ReturnType<typeof watchBlows>;
  beforeAll(async () => {
    stubBrowser();
    await RAPIER.init();
    w = await headlessWorld();
    a = await arena({ level: 1, physics: w.physics, heightAt: w.heightAt });
    log = watchBlows(a);
  }, 900_000);

  /** Move the drifter along a line at a walk; what each frame saw. */
  function walk(pts: readonly (readonly [number, number])[], each: () => void): void {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i]!;
      const [bx, bz] = pts[i + 1]!;
      const s = Math.hypot(bx - ax, bz - az) / WALK;
      const t0 = a.real;
      a.run(s, () => {
        const k = Math.min(1, (a.real - t0) / s);
        const x = ax + (bx - ax) * k;
        const z = az + (bz - az) * k;
        a.player.teleport(x, w.heightAt(x, z) + 0.05, z, 0);
        each();
      });
    }
  }

  it('meets no fight from the lift to the sheriff at level 1', () => {
    a.mobs.addSpawns(SPAWNS);
    (a.state.save.quests as any).mq01 = { state: 'active', objective: 4, count: 0 };
    log.length = 0;
    const roused = new Set<string>();
    const up = new Set<string>();
    const see = () => {
      for (const m of a.mobs.list) {
        if (m.spawnId) up.add(m.spawnId);
        if (m.aggro) roused.add(m.spawnId || m.def.id);
      }
    };
    walk(FIRST_WALK, see);
    // and as a drifter does walk it: wide of the bend, and round behind the mercantile, where the
    // pack had them (down the middle of the road nothing ever met them)
    const stray = [[258, 187], [262, 152], [270, 130], [268, 107]] as const;
    for (const [x, z] of stray) expect(inHaven({ x, y: 250, z }, true), `${x}, ${z}`).toBe(true);
    walk(stray, see);
    a.run(10, see);
    walk([[268, 107], [244, 90], [228, 74]], see);
    // (there were foes to be met)
    expect([...up].filter((id) => id.includes('lift_rustlers')).length).toBeGreaterThan(0);
    expect([...roused]).toEqual([]);
    expect(log).toEqual([]);
  }, 900_000);

  it('a pack already hunting breaks off at the edge of town and goes home', () => {
    (a.state.save.quests as any).mq01 = { state: 'done', objective: 0, count: 0 };
    // stand by the camp until it comes, then make for the streets
    // (the rustlers east of town: Old Scratch lies the other side of the mesa now)
    const camp = SPAWNS.find((s) => s.camp === 'stage_road.east_rustlers')!;
    const by = { x: camp.x - 8, z: camp.z - 4 };
    const pack = () => a.mobs.list.filter((m) => m.spawnId.includes('east_rustlers') && !m.dead);
    a.player.teleport(by.x, w.heightAt(by.x, by.z) + 0.05, by.z, 0);
    a.run(4, () => (a.state.save.hp = 9999));
    expect(pack().some((m) => m.aggro)).toBe(true);
    walk([[by.x, by.z], [288, 112], [262, 96]], () => (a.state.save.hp = 9999));
    a.run(3);
    log.length = 0;
    a.run(25);
    expect(pack().length).toBeGreaterThan(0);
    expect(pack().filter((m) => m.aggro).map((m) => m.spawnId)).toEqual([]);
    expect(log).toEqual([]);
    for (const m of pack()) expect(Math.hypot(m.x - camp.x, m.z - camp.z), m.spawnId).toBeLessThan(20);
  }, 900_000);

  it('the Powder Keg raid does come up Main Street, from either end, to a drifter by the saloon', () => {
    const at = { x: 234, z: 78 };
    for (const [x, z] of [[228, 42], [226, 138]] as const) {
      a.clear();
      a.player.teleport(at.x, w.heightAt(at.x, at.z) + 0.05, at.z, 0);
      expect(inHaven(a.player.pos, false)).toBe(true);
      const raiders = ['tin_cutthroat', 'tin_gunhand', 'tin_cutthroat'].map((id, i) => a.mobs.spawn(id, x + i * 2, w.heightAt(x + i * 2, z), z, 0, { level: 6, rare: false, camp: 'hap:hap_raid' })!);
      raiders.forEach(raidStreet);
      log.length = 0;
      a.run(30, () => (a.state.save.hp = 9999));
      expect(Math.min(...raiders.map((m) => m.dist)), `from ${x}, ${z}`).toBeLessThan(12);
      expect(log.length, `blows from ${x}, ${z}`).toBeGreaterThan(0);
    }
  }, 900_000);

  it('every one of a wave walks in by itself, from one end of the street to a drifter at the other', () => {
    for (const [from, at] of [[[226, 138], [228, 56]], [[228, 42], [226, 128]]] as const) {
      a.clear();
      a.player.teleport(at[0], w.heightAt(at[0], at[1]) + 0.05, at[1], 0);
      const raiders = ['tin_dynamiter', 'tin_cutthroat', 'tin_rifleman', 'tin_sergeant'].map((id, i) => a.mobs.spawn(id, from[0] + i * 2, w.heightAt(from[0] + i * 2, from[1]), from[1], 0, { level: 6, rare: false, camp: 'hap:hap_raid' })!);
      raiders.forEach(raidStreet);
      const best = raiders.map(() => Infinity);
      a.run(32, () => {
        a.state.save.hp = 9999;
        raidAfter(a.player.pos, raiders);
        raiders.forEach((m, i) => (best[i] = Math.min(best[i]!, m.dist)));
      });
      for (const [i, d] of best.entries()) expect(d, `${raiders[i]!.def.id} from ${from}`).toBeLessThan(26);
    }
  }, 900_000);

  it("Old Scratch's camp can be walked to, from the sheriff's and from the trailhead his poster names", () => {
    const map = walkMap(w);
    const camp = SPAWNS.find((s) => s.def === 'elite_old_scratch')!;
    const goal = map.near(camp.x, w.heightAt(camp.x, camp.z), camp.z);
    expect(goal.d).toBeLessThan(3);
    for (const id of ['saloon', 'north_trailhead']) {
      const p = poi(id);
      const from = map.near(p.x, p.y ?? w.heightAt(p.x, p.z), p.z).n;
      const seen = new Set([from]);
      const todo = [from];
      while (todo.length && !seen.has(goal.n)) for (const n of map.to[todo.pop()!]!) if (n >= 0 && !seen.has(n)) seen.add(n), todo.push(n);
      expect(seen.has(goal.n), id).toBe(true);
    }
  }, 900_000);
});
