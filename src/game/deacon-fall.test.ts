// The great bell comes down, the Deacon goes down the well after it, and is met in the nave again by whoever he beat.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from './arena.node';
import { DeaconFall, FALL } from './deacon-fall';
import type { Mob } from './mobs/mob';

const FLOOR = 336;

describe("the Deacon's last bell", () => {
  let a: Arena;
  let m: Mob;
  let fall: DeaconFall;
  let stopped = 0;
  let past = false;
  const shown = new Map<string, boolean>();
  const rides: { enabled?: () => boolean; use: () => void }[] = [];
  beforeAll(async () => {
    a = await arena({ level: 8, floor: FLOOR, at: { x: 94, z: 230 } });
    Object.assign(a.g, {
      world: { dresser: { hinges: { show: (k: string, on: boolean) => void shown.set(k, on) } } },
      rpg: { interact: { add: (i: (typeof rides)[number]) => void rides.push(i) }, quests: { past: () => past, list: () => [], def: () => undefined } },
    });
  });
  beforeEach(() => {
    a.clear();
    a.combat.gongs.clear();
    a.player.teleport(92, FLOOR, 219, 0);
    m = a.foe('boss_deacon', 97, 219, { idle: true });
    m.setAggro(true);
    stopped = 0;
    past = false;
    shown.clear();
    rides.length = 0;
    fall = new DeaconFall(a.g, { stop: () => void stopped++ });
  });
  const run = (secs: number, each?: () => void): void => {
    let was = a.real;
    a.run(secs, (t) => {
      a.state.save.hp = a.state.maxHp;
      fall.update(t - was);
      was = t;
      each?.();
    });
  };
  const hit = (n: number): boolean => a.g.mobs.damage(m, n, { kind: 'shot', dir: new THREE.Vector3(0, 0, 1) }) as unknown as boolean;

  it('cannot be killed in the nave: it comes down at a quarter of his health, and he runs for the well', () => {
    run(0.5);
    hit(m.maxHp * 5);
    expect(m.dead).toBe(false);
    expect(m.hp).toBe(Math.ceil(m.maxHp * FALL.at));
    run(0.1);
    expect(fall.state).toBe('falling');
    expect(stopped).toBe(1);
    expect(shown.get('tower-bell')).toBe(false);
    expect(shown.get('cistern-bell')).toBe(false);
    const hp = m.hp;
    let far = 0;
    let over = 0;
    run(5.2, () => {
      hit(50);
      far = Math.max(far, m.pos.z);
      if (m.pos.z > 223.5 && m.pos.z < 224.8) over = Math.max(over, m.pos.y - FLOOR);
    });
    expect(m.hp).toBe(hp);
    expect(far).toBeGreaterThan(238);
    // (over what is left of the wall, not through it)
    expect(over).toBeGreaterThan(1.45);
    expect(shown.get('cistern-bell')).toBe(true);
    run(2);
    expect(fall.state).toBe('below');
    expect(m.home.y).toBeLessThan(FLOOR - 9);
    expect(m.mem.below).toBe(1);
    expect(rides[0]!.enabled!()).toBe(true);
  });
  it('the bell in the pool still stops him, not every time it is hit', () => {
    run(0.2);
    hit(m.maxHp * 5);
    run(8);
    expect(fall.state).toBe('below');
    const ring = (): void => [...a.combat.gongs.values()][0]!.struck();
    ring();
    expect(m.openT).toBeCloseTo(FALL.listens, 1);
    m.openT = 0;
    ring();
    expect(m.openT).toBe(0);
    run(FALL.again + 0.5);
    ring();
    expect(m.openT).toBeCloseTo(FALL.listens, 1);
  });
  it('whoever he beat meets him in the nave again, and the bell is in its tower', () => {
    run(0.2);
    hit(m.maxHp * 5);
    run(8);
    m.setAggro(false);
    m.mem.ready = 1;
    m.hp = m.maxHp;
    run(4, () => m.setAggro(false));
    expect(fall.state).toBe('nave');
    expect(m.home.x).toBeCloseTo(97);
    expect(m.home.y).toBeCloseTo(FLOOR);
    expect(shown.get('tower-bell')).toBe(true);
    expect(shown.get('cistern-bell')).toBe(false);
    expect(a.combat.gongs.size).toBe(0);
  });
  it('past the quest the bell lies in the pool, and he dies where he stands', () => {
    past = true;
    run(0.2);
    expect(shown.get('cistern-bell')).toBe(true);
    expect(shown.get('tower-bell')).toBe(false);
    hit(m.maxHp * 5);
    expect(m.dead).toBe(true);
  });
});
