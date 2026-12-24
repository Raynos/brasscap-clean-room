// Fair fights: the counts in docs/V3-MASTER-PLAN.md section 4 that are about
// foes. On the build before them four foes landed 122 blows in a minute on a
// drifter who stood still, and a wind-up could be 0.45 s.
import { beforeAll, describe, expect, it } from 'vitest';
import { input } from '../../input';
import { arena, watchBlows, type Arena } from '../arena.node';
import { ENEMIES } from '../data';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { QUERY_SOLID, RAPIER } from '../../physics/physics';
import { BlowClock, CLEAR, LOOK, REST, Unseen, WARN, clearSpot, fairAttack, inSight, warningOf } from './fair-logic';
import type { Attack } from './types';

describe('the numbers', () => {
  it('a wind-up that is too short is stretched to a full second, and a long one left alone', () => {
    const slash: Attack = { kind: 'melee', windup: 0.45, recover: 0.4, reach: 2, arc: 90, mult: 1 };
    expect(warningOf(fairAttack(slash))).toBeCloseTo(WARN, 6);
    const slam: Attack = { kind: 'aoe', windup: 1.3, recover: 1, radius: 4, mult: 1, at: 'self' };
    expect(fairAttack(slam)).toBe(slam);
    // the air time of a pounce counts: it can be seen coming
    const leap: Attack = { kind: 'leap', windup: 0.5, air: 0.45, recover: 0.5, reach: 1, mult: 1 };
    expect(fairAttack(leap).windup).toBeCloseTo(0.55, 6);
    // the flight of a swoop or a gob of spit does not: to somebody close there is none
    const swoop: Attack = { kind: 'swoop', windup: 0.5, recover: 0.7, speed: 13, reach: 1.4, mult: 1 };
    expect(fairAttack(swoop).windup).toBeCloseTo(WARN, 6);
    const spit: Attack = { kind: 'spit', windup: 0.6, recover: 0.7, speed: 15, radius: 1, mult: 1 };
    expect(fairAttack(spit).windup).toBeCloseTo(WARN, 6);
  });

  it('a bird does not begin its dive from where it cannot be seen; one on the ground gives time to turn round', () => {
    const swoop: Attack = { kind: 'swoop', windup: 1, recover: 0.7, speed: 13, reach: 1.4, mult: 1 };
    const slash: Attack = { kind: 'melee', windup: 1, recover: 0.4, reach: 2, arc: 90, mult: 1 };
    const mark: Attack = { kind: 'aoe', windup: 1, recover: 1, radius: 3, mult: 1, at: 'player' };
    const u = new Unseen();
    expect(inSight(swoop, { x: 0.3, y: 0.3, z: 0.9 })).toBe(true);
    // up behind the bars: nothing to see of a bird, and a giant's boots
    expect(inSight(swoop, { x: 0, y: 0.8, z: 0.9 })).toBe(false);
    expect(inSight(slash, { x: 0, y: 1.8, z: 0.9 })).toBe(true);
    // behind the lens, and off the side
    for (const at of [{ x: 0, y: 0, z: 1.2 }, { x: -1.1, y: 0.2, z: 0.9 }]) {
      expect(inSight(swoop, at)).toBe(false);
      expect(inSight(slash, at)).toBe(false);
      expect(inSight(mark, at)).toBe(true);
    }
    let bird = 0;
    let first = Infinity;
    for (let t = 0; t < 10; t += 0.1) {
      if (u.may(1, swoop, false, t)) bird++;
      if (u.may(2, slash, false, t)) first = Math.min(first, t);
    }
    expect(bird).toBe(0);
    expect(first).toBeCloseTo(LOOK, 0);
    expect(u.may(1, swoop, true, 11)).toBe(true);
    // each blow from out of sight is owed the wait again
    u.done(2);
    expect(u.may(2, slash, false, 11)).toBe(false);
  });

  it('the next blow waits its turn, a burst owes a rest for every round', () => {
    const c = new BlowClock();
    const slash = fairAttack({ kind: 'melee', windup: 1, recover: 0.4, reach: 2, arc: 90, mult: 1 });
    const burst: Attack = { kind: 'shot', windup: 1, recover: 0.5, shots: 3, interval: 0.3, spread: 3, mult: 1 };
    expect(c.open(0, slash)).toBe(true);
    c.book(0, slash);
    expect(c.open(0.5, slash)).toBe(false);
    expect(c.open(REST, slash)).toBe(true);
    c.book(REST, burst);
    expect(c.open(REST * 3, slash)).toBe(false);
    expect(c.open(REST * 4, slash)).toBe(true);
  });

  it('looks for the nearest clear ground, nearest side first', () => {
    expect(clearSpot(0, 0, 4, 0, () => true)).toEqual({ x: 0, z: 0 });
    const s = clearSpot(0, 0, 4, 0, (_x, z) => z > 1.8)!;
    expect(s.z).toBeGreaterThan(1.8);
    expect(Math.abs(s.x)).toBeLessThan(0.7);
    expect(clearSpot(0, 0, 4, 0, () => false)).toBeNull();
  });
});

describe('a minute with every foe there is', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 10 });
  });

  it('no blow from any of them lands under a second after its first sign', () => {
    const short: string[] = [];
    const quiet: string[] = [];
    const log = watchBlows(a);
    for (const d of ENEMIES) {
      if (d.id === 'boss_silver_queen') continue; // fought from the train (queen-logic.test.ts)
      // (a drifter who walks meets the bats closer than one who stands: 0.83 s, by the Judge's count)
      for (const how of ['still', 'strafe', 'back']) {
        a.clear();
        a.mobs.blows.free = -Infinity;
        a.player.teleport(0, 0, 0, 0);
        log.length = 0;
        a.foe(d.id, 0, Math.min(6, d.range * 0.8 + 1.5));
        a.run(d.boss ? 40 : 20, () => input.inject.move(how === 'strafe' ? 0.8 : 0, how === 'back' ? -0.6 : 0));
        if (how === 'still' && !log.length) quiet.push(d.id);
        for (const b of log) if (b.warning < WARN - 0.03) short.push(`${d.id} ${b.kind} ${b.warning.toFixed(2)} (${how})`);
      }
    }
    input.inject.move(0, 0);
    expect(short).toEqual([]);
    expect(quiet).toEqual([]);
  }, 900_000);

  const CROWDS: [string, number, string[]][] = [
    ['two cutthroats and two gunhands', 6, ['tin_cutthroat', 'tin_gunhand', 'tin_cutthroat', 'tin_gunhand']],
    ['a rifle camp and a raid on top of it', 8, ['tin_rifleman', 'tin_rifleman', 'tin_dynamiter', 'tin_dynamiter', 'tin_cutthroat', 'cougar']],
    ['rustlers and coyotes, level 2', 2, ['rustler', 'rustler', 'rustler_gun', 'coyote']],
    ['the deep: crawlers, a wyrm, a guard', 16, ['deep_crawler', 'deep_crawler', 'silverback_wyrm', 'tinplate_guard']],
  ];
  for (const [name, level, ids] of CROWDS) {
    it(`under 40 blows a minute on one who stands still: ${name}`, () => {
      const log = watchBlows(a);
      a.clear();
      a.state.save.level = level;
      a.player.teleport(0, 0, 0, 0);
      a.mobs.fight.peakSlotted = 0;
      ids.forEach((id, i) => a.foe(id, Math.sin(i * 1.7) * 7, Math.cos(i * 1.7) * 7, { level }));
      const t0 = a.g.time;
      a.run(60);
      const n = log.filter((b) => b.t >= t0).length;
      expect(n).toBeLessThan(40);
      // and it is still a fight
      expect(n).toBeGreaterThan(8);
      expect(a.mobs.fight.peakSlotted).toBeLessThanOrEqual(level <= 3 ? 1 : 2);
    }, 900_000);
  }

  it('a long gun paints its spot a full second before the ball comes', async () => {
    // (0.45 s, and the eagle-eye on Ma Hobb's landing was often behind a post)
    for (const id of ['tin_eagle_eye', 'tinplate_sniper']) {
      const a = await arena({ level: 12 });
      const m = a.foe(id, 0, 16);
      m.setAggro(true);
      let marked = -1;
      const gaps: number[] = [];
      const warn = a.mobs.warn.bind(a.mobs);
      a.mobs.warn = (...o: Parameters<typeof warn>) => {
        marked = a.game.time;
        return warn(...o);
      };
      const hurt = a.mobs.hurtPlayer.bind(a.mobs);
      a.mobs.hurtPlayer = (...o: Parameters<typeof hurt>) => {
        if (o[2]?.kind === 'shot') gaps.push(a.game.time - marked);
        return hurt(...o);
      };
      a.run(20, () => {
        a.state.save.hp = a.state.maxHp;
      });
      expect(gaps.length, id).toBeGreaterThan(1);
      expect(Math.min(...gaps), id).toBeGreaterThan(WARN - 0.03);
    }
  });

  it('a stick of dynamite goes off inside its own mark', () => {
    const mobs = a.mobs as unknown as { bomb: (...x: unknown[]) => void; warn: (...x: unknown[]) => void; explode: (...x: unknown[]) => void; bombs: { at: { x: number; z: number } }[] };
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    const m = a.foe('boss_ma_hobb', 0, 14, { idle: true });
    let far = 0;
    let n = 0;
    const was = mobs.explode;
    mobs.explode = function (pos: unknown, ...r: unknown[]) {
      const p = pos as { x: number; z: number };
      far = Math.max(far, Math.min(...mobs.bombs.map((b) => Math.hypot(b.at.x - p.x, b.at.z - p.z))));
      n++;
      was.call(mobs, pos, ...r);
    };
    for (let i = 0; i < 12; i++) {
      const to = a.player.pos.clone().set(Math.sin(i) * 5, 0, Math.cos(i * 2) * 5);
      mobs.bomb(m, m.wpos.clone().setY(1.5), to, 1.6, 4, 0.01);
      a.run(2.2);
    }
    mobs.explode = was;
    expect(n).toBe(12);
    // (each bounced on, 1.2 m in Ma Hobb's own fight: 5 in 47 of them hurt a drifter who had got clear)
    expect(far).toBeLessThan(0.3);
  }, 120_000);

  it('a boss alone keeps to it too', () => {
    const log = watchBlows(a);
    for (const id of ['boss_deacon', 'boss_bess', 'boss_ma_hobb', 'boss_crowe', 'boss_hanged_judge', 'boss_gentleman_ash']) {
      a.clear();
      a.state.save.level = 18;
      a.player.teleport(0, 0, 0, 0);
      const m = a.foe(id, 0, 6);
      m.hp = Math.round(m.maxHp * 0.25); // its last and busiest third
      log.length = 0;
      a.run(60);
      expect(log.length, id).toBeLessThan(40);
      // (one who stands still: a burst of six owes six rests, and the Deacon lands five)
      expect(log.length, id).toBeGreaterThanOrEqual(5);
    }
  }, 900_000);

  it('a duelist who fans his gun at somebody who stands still hits them at least once, a second after he begins; whoever rolls is missed', () => {
    const log = watchBlows(a);
    for (const id of ['boss_hanged_judge', 'boss_gentleman_ash']) {
      a.clear();
      a.player.teleport(0, 0, 0, 0);
      const m = a.foe(id, 0, 9);
      for (let i = 0; i < 12; i++) {
        a.run(0.5);
        while (m.busy) a.run(0.1);
        a.player.teleport(0, 0, 0, 0);
        a.mobs.blows.free = -Infinity;
        log.length = 0;
        expect(m.attack({ kind: 'shot', windup: 0.75, recover: 0.9, shots: 6, interval: 0.12, spread: 7, first: 2, mult: 0.65 }), id).toBe(true);
        a.run(2.2);
        expect(log.length, `${id}, fan ${i}`).toBeGreaterThan(0);
        expect(log[0]!.warning, `${id}, fan ${i}`).toBeGreaterThan(0.8);
      }
      let hits = 0;
      for (let i = 0; i < 12; i++) {
        a.run(0.5);
        while (m.busy) a.run(0.1);
        a.player.teleport(0, 0, 0, 0);
        a.mobs.blows.free = -Infinity;
        log.length = 0;
        expect(m.attack({ kind: 'shot', windup: 0.75, recover: 0.9, shots: 6, interval: 0.12, spread: 7, first: 2, mult: 0.65 }), id).toBe(true);
        // (rolling as the first goes off, and through the others)
        a.run(0.95);
        a.tap('dodge');
        a.run(0.5);
        hits += log.length;
        a.run(1.5);
      }
      expect(hits, `${id}, fans at a roll`).toBeLessThan(4);
    }
  }, 120_000);
});

describe.skipIf(!hasBake())('wyrms in the real places', () => {
  it('a hundred risings and more: always clear of walls, always behind a full second of warning', async () => {
    const w = await headlessWorld();
    const a = await arena({ level: 12, physics: w.physics, heightAt: w.heightAt });
    const up = new RAPIER.Cylinder(0.5, CLEAR - 0.05);
    let risings = 0;
    let near = 0;
    let short = 0;
    // Perdition, the bench camp, the flat under it, the Halt
    const PLACES: [number, number][] = [[388, 92], [420, 300], [270, 410], [250, 60], [150, 330], [330, 210]];
    let place = 0;
    for (let tries = 0; risings < 120 && tries < 40; tries++) {
      const [px, pz] = PLACES[place++ % PLACES.length]!;
      const x = px + Math.sin(tries * 2.4) * (4 + (tries % 5) * 4);
      const z = pz + Math.cos(tries * 2.4) * (4 + (tries % 5) * 4);
      a.clear();
      w.physics.ensureTerrain({ x, y: w.heightAt(x, z), z });
      a.player.teleport(x, w.heightAt(x, z) + 0.5, z, 0);
      const m = a.foe(tries % 2 ? 'canyon_wyrm' : 'wyrmling', x + 6, z + 2);
      const painted: { x: number; z: number; t: number }[] = [];
      const mobs = a.mobs as unknown as { warn: (...r: number[]) => void };
      const warn = Object.getPrototypeOf(a.mobs).warn as (...r: unknown[]) => void;
      mobs.warn = (...r) => {
        painted.push({ x: r[0]!, z: r[2]!, t: a.g.time });
        warn.apply(a.mobs, r);
      };
      a.state.damage = () => 0;
      let was = m.burrowed;
      a.run(45, () => {
        if (was && !m.burrowed) {
          risings++;
          const ring = painted.filter((q) => Math.hypot(q.x - m.pos.x, q.z - m.pos.z) < 0.5).at(-1);
          if (!ring || a.g.time - ring.t < WARN - 0.03) short++;
          let hit = false;
          w.physics.world.intersectionsWithShape({ x: m.pos.x, y: m.pos.y + 1.6, z: m.pos.z }, { x: 0, y: 0, z: 0, w: 1 }, up, (c) => ((hit = true), void c, false), undefined, QUERY_SOLID, undefined, undefined, (c) => c.shapeType() !== RAPIER.ShapeType.TriMesh);
          if (hit) near++;
        }
        was = m.burrowed;
      });
    }
    expect(risings).toBeGreaterThanOrEqual(100);
    expect({ near, short }).toEqual({ near: 0, short: 0 });
  }, 900_000);
});

describe('a wyrm whose place is taken while its ring is on the ground', () => {
  it('stays under, and comes up somewhere clear', async () => {
    const a = await arena({ level: 12 });
    a.player.teleport(0, 0, 0, 0);
    a.state.damage = () => 0;
    const m = a.foe('wyrmling', 6, 2);
    let box: { x: number; z: number } | null = null;
    let up: { x: number; z: number } | null = null;
    const warn = a.mobs.warn.bind(a.mobs);
    a.mobs.warn = (...o: Parameters<typeof warn>) => {
      if (!box) {
        box = { x: o[0], z: o[2] };
        a.physics.addBox(a.player.pos.clone().set(o[0] + 1, 1.5, o[2]), a.player.pos.clone().set(0.1, 1.5, 1));
      }
      return warn(...o);
    };
    let was = m.burrowed;
    a.run(40, () => {
      if (was && !m.burrowed && box) up ??= { x: m.pos.x, z: m.pos.z };
      was = m.burrowed;
    });
    expect(box).not.toBeNull();
    expect(up).not.toBeNull();
    expect(Math.hypot(up!.x - box!.x - 1, up!.z - box!.z)).toBeGreaterThan(CLEAR - 0.1);
  });
});

describe('a happening beside a camp', () => {
  it('is not staged at a living camp, and a camp further off stays out of it unless it is shot at', async () => {
    const a = await arena({ level: 6 });
    a.g.rpg.region = 'needles';
    a.mobs.addSpawns([
      { id: 'c1', def: 'tin_gunhand', x: 0, z: 20, camp: 'c' },
      { id: 'c2', def: 'tin_gunhand', x: 4, z: 20, camp: 'c' },
    ]);
    expect(a.mobs.campNear(10, 20)).toBe(true);
    expect(a.mobs.campNear(60, 20)).toBe(false);
    a.state.damage = () => 0;
    a.mobs.hush = { x: 0, z: 0, r: 60 };
    a.run(6);
    expect(a.mobs.list.length).toBe(2);
    expect(a.mobs.inCombat).toBe(0);
    a.mobs.damage(a.mobs.list[0]!, 1, { dir: a.player.pos.clone().set(0, 0, 1) });
    a.run(1);
    expect(a.mobs.inCombat).toBeGreaterThan(0);
    // and with nothing on, they notice as they always did
    a.clear();
    a.mobs.hush = null;
  });
});
