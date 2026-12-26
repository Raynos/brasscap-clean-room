// The guns in the hand (hands-logic.ts, viewmodel.ts, combat.ts), counted.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { input } from '../input';
import { arena, type Arena } from './arena.node';
import { DRAW, DRAW_FIRE, DRAW_SECONDS, Climb, drawPose, planReload, reloadLength, roundsIn } from './hands-logic';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const DEG = 180 / Math.PI;
const GUNS = ['rev_schofield', 'lever_express', 'coach_messenger', 'buffalo_creedmoor', 'crank_paymaster', 'coach_hopper', 'rev_watchmaker'];

describe('the draw, by its keys', () => {
  it('has the grip by frame 8, comes 25 cm straight up the pouch, goes 4.2 degrees high and settles at 550 ms', () => {
    expect(DRAW_SECONDS).toBeCloseTo(0.55, 6);
    const at = (f: number) => [...drawPose('revolvers', f / 60, [])];
    expect(at(DRAW.clear)[1]! - at(DRAW.grip)[1]!).toBeCloseTo(0.25, 2);
    expect(at(DRAW.over)[3]! * DEG).toBeCloseTo(4.2, 1);
    for (const c of at(DRAW.end)) expect(Math.abs(c)).toBeLessThan(1e-9);
    // no frame of it jumps
    let last = at(0);
    for (let f = 0.5; f <= DRAW.end; f += 0.5) {
      const p = at(f);
      expect(Math.abs(p[3]! - last[3]!)).toBeLessThan(0.14);
      expect(Math.hypot(p[0]! - last[0]!, p[1]! - last[1]!, p[2]! - last[2]!)).toBeLessThan(0.04);
      last = p;
    }
  });
});

describe('a reload, round by round', () => {
  it('takes the gun its full time when empty and less when it is not, a round at a time', () => {
    const p = planReload('lever', 14, 14, 1.6);
    expect(reloadLength(p)).toBeCloseTo(1.6, 6);
    expect(reloadLength(planReload('lever', 2, 14, 1.6))).toBeLessThan(0.9);
    let last = 0;
    for (let t = 0; t <= 1.6; t += 1 / 120) {
      const n = roundsIn(p, t);
      expect(n - last).toBeLessThanOrEqual(1);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
    expect(last).toBe(14);
  });
});

describe('the kick', () => {
  it('is the same every string, comes home if left alone, and is not taken back twice from a hand that held it', () => {
    const string = () => {
      const c = new Climb();
      return Array.from({ length: 6 }, () => {
        const s = c.shot(2, 0, 1);
        c.settle(0.1);
        return s;
      });
    };
    expect(string()).toEqual(string());
    const c = new Climb();
    let aim = 0;
    for (let i = 0; i < 6; i++) aim += c.shot(2, 0, 1)[0];
    expect(aim * DEG).toBeGreaterThan(3);
    for (let i = 0; i < 90; i++) aim += c.settle(1 / 60)[0];
    expect(Math.abs(aim * DEG)).toBeLessThan(0.1);
    // held down by the player: nothing left to give back
    let held = 0;
    for (let i = 0; i < 6; i++) {
      const up = c.shot(2, 0, 1)[0];
      held += up - up;
      c.pull(0, -up);
    }
    for (let i = 0; i < 90; i++) held += c.settle(1 / 60)[0];
    expect(Math.abs(held * DEG)).toBeLessThan(0.05);
  });
});

describe('in the hand', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 20 });
    a.state.inv.capacity = 60;
    a.state.damage = () => 0;
  }, 900_000);
  beforeEach(() => {
    a.clear();
    a.player.teleport(0, 0, 0, 0);
    a.cam.yaw = 0;
    a.cam.pitch = 0;
    a.combat.setStance('melee');
    a.run(0.6);
  });
  const vm = () => (a.combat as Any).vm;
  const hold = (id: string): void => {
    if (!a.state.inv.has(id)) a.state.giveItem(id, 1);
    a.state.equip(id);
    (a.combat as Any).clips = {};
    a.combat.setStance('gun');
  };

  it('the barrel is on the mark, at the hip and aimed, on every shape of screen', () => {
    for (const [w, h] of [[402, 874], [874, 402], [1440, 900]]) {
      a.g.gfx.camera.aspect = w! / h!;
      a.g.gfx.camera.updateProjectionMatrix();
      for (const id of GUNS) {
        hold(id);
        a.run(1.2);
        for (const ads of [false, true]) {
          if (ads) a.tap('aim');
          a.run(1);
          const c = a.combat as Any;
          expect(vm().offMark(c.far) * DEG, `${id} ${w}x${h} ${ads ? 'aimed' : 'hip'}`).toBeLessThan(1);
        }
        a.tap('aim');
        a.combat.setStance('melee');
        a.run(0.3);
      }
    }
    a.g.gfx.camera.aspect = 402 / 874;
  });

  it('nothing goes off before the gun is up, and a pull made early goes as soon as it is', () => {
    hold('rev_schofield');
    const c = a.combat as Any;
    let t = 0;
    let first = -1;
    const was = c.shoot;
    c.shoot = (...x: Any[]) => ((first = first < 0 ? t : first), was.apply(c, x));
    a.run(0.15);
    t = 0.15;
    a.tap('attack');
    a.run(0.6, () => (t += 1 / 60));
    c.shoot = was;
    expect(first).toBeGreaterThan(DRAW_FIRE - 0.04);
    expect(first).toBeLessThan(DRAW_FIRE + 0.1);
  });

  it('every click is a shot, also one made before the hammer is back', () => {
    hold('rev_navy');
    a.run(1);
    const c = a.combat as Any;
    let shots = 0;
    const was = c.shoot;
    c.shoot = (...x: Any[]) => (shots++, was.apply(c, x));
    // (a click in 0.25 s, a shot in 0.4)
    for (let i = 0; i < 3; i++) {
      a.tap('attack');
      a.run(0.25);
    }
    a.run(0.8);
    c.shoot = was;
    expect(shots).toBe(3);
  });

  it('a reload broken off keeps what is home', () => {
    hold('lever_express');
    a.run(0.8);
    const c = a.combat as Any;
    c.clips.lever_express = 2;
    a.tap('reload');
    const seen = new Set<number>();
    a.run(0.7, () => seen.add(c.clips.lever_express));
    const n = c.clips.lever_express;
    expect(n).toBeGreaterThan(3);
    expect(n).toBeLessThan(14);
    expect([...seen].length).toBeGreaterThanOrEqual(n - 2);
    a.tap('attack');
    a.run(0.1);
    expect(c.loading).toBeNull();
    expect(c.clips.lever_express).toBe(n - 1);
  });

  it('asked to aim while the guns are open, they come up when they are shut', () => {
    hold('rev_navy');
    a.run(1);
    const c = a.combat as Any;
    c.clips.rev_navy = 1;
    a.tap('reload');
    a.run(0.2);
    a.tap('aim');
    a.run(0.1);
    expect(c.loading).not.toBeNull();
    expect(c.adsOn).toBe(false);
    a.run(4);
    expect(c.loading).toBeNull();
    expect(c.adsOn).toBe(true);
    // (and a second click in that time takes it back)
    c.adsOn = false;
    c.clips.rev_navy = 1;
    a.tap('reload');
    a.run(0.2);
    a.tap('aim');
    a.run(0.1);
    a.tap('aim');
    a.run(4);
    expect(c.adsOn).toBe(false);
  });

  it('left alone the aim comes home after a string; fought, it stays put through it', () => {
    hold('rev_schofield');
    a.run(0.8);
    const start = a.cam.pitch;
    input.inject.hold('attack' as never, true);
    let top = 0;
    a.run(1.5, () => (top = Math.max(top, a.cam.pitch - start)));
    input.inject.hold('attack' as never, false);
    expect(top * DEG).toBeGreaterThan(1);
    a.run(1.2);
    expect(Math.abs(a.cam.pitch - start) * DEG).toBeLessThan(0.3);
  });
});
