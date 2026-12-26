// The guns that go on by themselves, in the real hands (auto-fire.ts has its
// own tests for the works alone): how many leave and when, what stops them,
// what a drum half changed is worth, and what they do to the feet and the aim.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { input } from '../input';
import { arena, type Arena } from './arena.node';
import { WEAPONS } from './data/weapons';
import { getWeapon } from './data';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const DEG = 180 / Math.PI;

let a: Arena;
let sounds: string[] = [];
beforeAll(async () => {
  a = await arena({ level: 20 });
  a.state.inv.capacity = 60;
  a.state.damage = () => 0;
  const { bus } = await import('../core/events');
  bus.on('sfx', (e: Any) => sounds.push(e.name));
}, 900_000);
beforeEach(() => {
  trigger(false);
  a.clear();
  a.player.teleport(0, 0, 0, 0);
  a.cam.yaw = 0;
  a.cam.pitch = 0;
  a.combat.setStance('melee');
  a.run(0.6);
  sounds = [];
});
const c = (): Any => a.combat;
const trigger = (on: boolean): void => input.inject.hold('attack' as never, on);
function hold(id: string): void {
  if (!a.state.inv.has(id)) a.state.giveItem(id, 1);
  a.state.equip(id);
  Object.assign(c(), { clips: {}, cds: {}, burst: null, nextShot: null });
  a.state.stamina = a.state.maxStamina;
  a.combat.setStance('gun');
  a.run(0.9);
}
/** Seconds at which rounds leave while `run` runs. */
function rounds(run: () => void): number[] {
  const at: number[] = [];
  const was = c().shoot;
  const t0 = a.g.time;
  c().shoot = (...x: Any[]) => (at.push(a.g.time - t0), was.apply(c(), x));
  try {
    run();
  } finally {
    c().shoot = was;
  }
  return at;
}
const held = (s: number): number[] => rounds(() => (trigger(true), a.run(s), trigger(false)));
const rate = (at: number[]): number => ((at.length - 1) / (at.at(-1)! - at[0]!)) * 60;

describe('the crank gun in the hand', () => {
  it('goes on while it is held, at the rate on its card, and stops when it is let go', () => {
    hold('crank_paymaster');
    const w = getWeapon('crank_paymaster')!;
    const at = held(3);
    expect(rate(at.slice(6))).toBeGreaterThan(w.rpm! * 0.97);
    expect(rate(at.slice(6))).toBeLessThan(w.rpm! * 1.03);
    expect(c().clips.crank_paymaster).toBe(w.mag! - at.length);
    expect(rounds(() => a.run(0.5))).toHaveLength(0);
  });

  it('is slow off the mark: the first rounds come at half the pace of the later ones', () => {
    hold('crank_paymaster');
    const at = held(2);
    expect(at[0]).toBeGreaterThan(0.08);
    expect(at[0]).toBeLessThan(0.25);
    expect(at[1]! - at[0]!).toBeGreaterThan(1.3 * (at[9]! - at[8]!));
  });

  it('a tap is one round', () => {
    hold('crank_paymaster');
    expect(rounds(() => (a.tap('attack'), a.run(0.8)))).toHaveLength(1);
  });

  it('runs dry on the last round, changes the drum by itself, and is still held when it is on', () => {
    hold('crank_paymaster');
    const { mag, reload } = getWeapon('crank_paymaster')!;
    c().clips.crank_paymaster = 10;
    const at = held(1.9);
    expect(at).toHaveLength(10);
    expect(c().loading).not.toBeNull();
    trigger(true);
    const more = rounds(() => a.run(reload! + 0.4));
    trigger(false);
    expect(more.length).toBeGreaterThan(3);
    expect(c().clips.crank_paymaster).toBe(mag! - more.length);
  });

  it('a drum is on or it is not: cut short before it is home the old count stands, after it there is a full one', () => {
    hold('crank_paymaster');
    const { mag, reload } = getWeapon('crank_paymaster')!;
    const load = reload! / a.state.reloadSpeed;
    for (const [share, full] of [[0.4, false], [0.75, true]] as const) {
      c().clips.crank_paymaster = 20;
      a.tap('reload');
      a.run(load * share);
      expect(c().loading, `${share}`).not.toBeNull();
      expect(c().clips.crank_paymaster).toBe(full ? mag : 20);
      const shot = rounds(() => (a.tap('attack'), a.run(0.5)));
      expect(c().loading).toBeNull();
      expect(shot).toHaveLength(1);
      expect(c().clips.crank_paymaster).toBe((full ? mag! : 20) - 1);
      a.run(1);
    }
  });

  it('each beat of the drum has its sound, in order, and the crank goes round once at the end', () => {
    hold('crank_paymaster');
    c().clips.crank_paymaster = 5;
    a.run(0.1);
    const was = c().works.turn;
    sounds = [];
    a.tap('reload');
    a.run(3.2);
    const beats = ['reload_open', 'drum_off', 'load_round', 'drum_wind', 'reload_done'];
    expect(sounds.filter((s) => beats.includes(s))).toEqual(beats);
    // (and before it, down to where it hangs)
    const hung = Math.ceil(was / 4 - 1e-6) * 4;
    expect(c().works.turn).toBeCloseTo(hung + 4, 3);
  });

  it('is heard to wind up and to run down, once each, and each round has the gun\'s own shot', () => {
    hold('crank_paymaster');
    const n = held(1.2).length;
    a.run(1);
    const works = sounds.filter((x) => /^(crank_|shot_)/.test(x));
    expect(works[0]).toBe('crank_up');
    expect(works.at(-1)).toBe('crank_down');
    expect(works.slice(1, -1)).toEqual(Array(n).fill('shot_crank'));
    sounds = [];
    hold('rev_watchmaker');
    held(0.6);
    expect(sounds).toContain('shot_watch');
    expect(sounds.filter((x) => /^crank_|shot_rev/.test(x))).toEqual([]);
  });

  it('opens as it runs and closes when it rests, and climbs no more than a hand can hold', () => {
    hold('crank_paymaster');
    const seen: number[] = [];
    const was = c().shoot;
    c().shoot = (w: Any, s: number, ...x: Any[]) => (seen.push(s), was.call(c(), w, s, ...x));
    let top = 0;
    trigger(true);
    a.run(4, () => (top = Math.max(top, a.cam.pitch)));
    trigger(false);
    a.run(1.5);
    a.tap('attack');
    a.run(0.4);
    c().shoot = was;
    expect(seen[25]!).toBeGreaterThan(seen[0]! + 1);
    expect(seen.at(-1)!).toBeLessThan(seen[0]! + 0.2);
    expect(top * DEG).toBeGreaterThan(1.5);
    expect(top * DEG).toBeLessThan(6);
    expect(Math.abs(a.cam.pitch) * DEG).toBeLessThan(0.4);
  });

  it('is walked slower with while it fires, and only then', () => {
    hold('crank_paymaster');
    const pace = getWeapon('crank_paymaster')!.auto!.pace!;
    expect(a.player.moveScale).toBe(1);
    trigger(true);
    a.run(1);
    expect(a.player.moveScale).toBeCloseTo(pace, 2);
    trigger(false);
    a.run(1);
    expect(a.player.moveScale).toBe(1);
    // (and put up in the middle of it the feet are free at once)
    trigger(true);
    a.run(1);
    a.combat.setStance('melee');
    trigger(false);
    a.run(1 / 60);
    expect(a.player.moveScale).toBe(1);
  });

  it('a roll stops it, and the drum is as it was', () => {
    hold('crank_paymaster');
    trigger(true);
    a.run(1);
    a.tap('dodge');
    a.run(0.1);
    const n = c().clips.crank_paymaster;
    expect(a.player.mode).toBe('roll');
    expect(rounds(() => a.run(0.15))).toHaveLength(0);
    expect(c().clips.crank_paymaster).toBe(n);
    trigger(false);
  });

  it('every twelfth of Twelve Good Men hits three times as hard and goes through two more', () => {
    hold('crank_twelve');
    const w = getWeapon('crank_twelve')!;
    c().rng.next = () => 0;
    a.run(0.1);
    const men = [6, 8, 10].map((z) => a.foe('tin_cutthroat', 0, z, { idle: true, hp: 1e6, level: 20 } as Any));
    a.cam.pitch = Math.atan2(1.1 - a.g.gfx.camera.position.y, 6);
    const hits: number[] = [];
    const mobs = a.mobs as Any;
    const was = mobs.damage;
    mobs.damage = (m: Any, n: number, o: Any) => (hits.push(men.indexOf(m), n), was.call(mobs, m, n, o));
    c().clips.crank_twelve = w.mag! - 11;
    a.tap('attack');
    a.run(0.4);
    const twelfth = hits.splice(0);
    a.cam.pitch = Math.atan2(1.1 - a.g.gfx.camera.position.y, 6);
    a.tap('attack');
    a.run(0.4);
    mobs.damage = was;
    expect(twelfth.filter((_, i) => i % 2 === 0)).toEqual([0, 1, 2]);
    expect(hits.filter((_, i) => i % 2 === 0)).toEqual([0]);
    expect(twelfth[1]! / hits[1]!).toBeGreaterThan(2.7);
    expect(twelfth[1]! / hits[1]!).toBeLessThan(3.3);
  });
});

describe('the others that go on by themselves', () => {
  it('the clockwork pair begins at its full rate and runs down with its spring', () => {
    hold('rev_watchmaker');
    const w = getWeapon('rev_watchmaker')!;
    const at = held(4);
    expect(at.length).toBe(w.mag);
    expect(60 / (at[1]! - at[0]!)).toBeGreaterThan(w.rpm! * 0.85);
    expect(at.at(-1)! - at.at(-2)!).toBeGreaterThan(1.5 * (at[1]! - at[0]!));
  });

  it('the hopper gun goes on while it is held, and takes its shells a handful at a time', () => {
    hold('coach_hopper');
    const w = getWeapon('coach_hopper')!;
    const at = held(2);
    expect(rate(at)).toBeGreaterThan(w.rpm! * 0.95);
    expect(rate(at)).toBeLessThan(w.rpm! * 1.05);
    c().clips.coach_hopper = 0;
    const seen = new Set<number>();
    a.run(3.4, () => seen.add(c().clips.coach_hopper));
    expect([...seen]).toEqual([0, 4, 8]);
  });

  it('no gun that was there before goes on by itself for it', () => {
    for (const w of WEAPONS.filter((x) => x.slot === 'ranged' && !x.auto)) {
      expect(w.loads, w.id).toBeUndefined();
      expect(w.nth, w.id).toBeUndefined();
    }
    hold('lever_express');
    expect(c().works).toBeNull();
    trigger(true);
    a.run(0.5);
    trigger(false);
    expect(a.player.moveScale).toBe(1);
  });
});
