// A gun that runs while the trigger is held (auto-fire.ts): the rate it was
// given, whatever the frame rate; up in a third of a second; still when it is
// let go or empty.
import { describe, expect, it } from 'vitest';
import { AutoFire, coneLands, emptied } from './auto-fire';
import { getWeapon, WEAPONS } from './data/weapons';

const crank = getWeapon('crank_paymaster')!;
const pair = getWeapon('rev_watchmaker')!;

/** Hold it for `secs` at `fps`: when each round left. */
function hold(w: typeof crank, secs: number, fps: number, o: { until?: number; rounds?: number } = {}) {
  const a = new AutoFire(w.auto!);
  let rounds = o.rounds ?? w.mag!;
  const at: number[] = [];
  const spin: number[] = [];
  a.pull();
  for (let t = 0; t < secs; t += 1 / fps) {
    const n = a.step(1 / fps, { held: t < (o.until ?? Infinity), rounds, mag: w.mag!, rpm: w.rpm! });
    rounds -= n;
    for (let i = 0; i < n; i++) at.push(t);
    spin.push(a.spin);
  }
  return { a, at, spin, rounds };
}

describe('the crank gun, held', () => {
  it.each([20, 30, 60, 144])('at %i frames a second it keeps its rate to the round', (fps) => {
    const at = hold(crank, 13, fps, { rounds: 999 }).at.filter((t) => t >= 1);
    const rate = (60 * (at.length - 1)) / (at.at(-1)! - at[0]!);
    expect(rate).toBeGreaterThan(crank.rpm! * 0.985);
    expect(rate).toBeLessThan(crank.rpm! * 1.015);
  });

  it('is up to it in a third of a second, and slower before', () => {
    const { at, spin } = hold(crank, 2, 120);
    expect(spin.findIndex((s) => s >= 1) / 120).toBeCloseTo(0.33, 1);
    // the first is out before anybody thinks it is broken
    expect(at[0]!).toBeGreaterThan(0.08);
    expect(at[0]!).toBeLessThan(0.18);
    expect(at[1]! - at[0]!).toBeGreaterThan((60 / crank.rpm!) * 1.2);
    expect(at[8]! - at[7]!).toBeCloseTo(60 / crank.rpm!, 1);
  });

  it('stops with the finger, runs down by itself, and closes its cone', () => {
    const { a, at, rounds } = hold(crank, 3, 60, { until: 1 });
    expect(at.at(-1)!).toBeLessThan(1);
    expect(rounds).toBe(crank.mag! - at.length);
    expect(a.on).toBe(false);
    expect(a.spin).toBe(0);
    expect(a.heat).toBe(0);
    // while it runs down it turns and nothing comes out
    const b = new AutoFire(crank.auto!);
    for (let i = 0; i < 60; i++) b.step(1 / 60, { held: true, rounds: 40, mag: 48, rpm: 500 });
    const was = b.turn;
    expect(b.step(1 / 60, { held: false, rounds: 40, mag: 48, rpm: 500 })).toBe(0);
    expect(b.turn).toBeGreaterThan(was);
    expect(b.spin).toBeGreaterThan(0.9);
  });

  it('stops when the drum is empty, with no round more than was in it', () => {
    const { a, at, rounds } = hold(crank, 12, 60);
    expect(at.length).toBe(crank.mag);
    expect(rounds).toBe(0);
    expect(a.on).toBe(false);
    expect(at.at(-1)!).toBeCloseTo(emptied(crank.auto!, crank.rpm!, crank.mag!), 1);
  });

  it('a tap is a round, though the finger is gone before the barrels are up; and taps are no quicker than holding on', () => {
    expect(hold(crank, 1, 60, { until: 0.03 }).at.length).toBe(1);
    const a = new AutoFire(crank.auto!);
    let shots = 0;
    for (let i = 0; i < 600; i++) {
      if (i % 4 === 0) a.pull();
      shots += a.step(1 / 60, { held: i % 4 < 2, rounds: 999, mag: 48, rpm: 500 });
    }
    expect(shots).toBeLessThanOrEqual((500 / 60) * 10);
  });
});

describe('the clockwork pair', () => {
  it('goes at once, and tires: twice as long between the last two as between the first', () => {
    const { at } = hold(pair, 6, 240);
    expect(at.length).toBe(12);
    expect(at[0]!).toBeLessThan(0.01);
    expect(at[1]! - at[0]!).toBeLessThan((60 / pair.rpm!) * 1.15);
    expect(at[11]! - at[10]!).toBeGreaterThan((60 / pair.rpm!) * 1.7);
  });
});

it('a wider cone and a longer way both land less, and never more than all', () => {
  expect(coneLands(1, 5)).toBe(1);
  let last = 1.01;
  for (const far of [8, 14, 20, 30, 50]) {
    const n = coneLands(3, far);
    expect(n).toBeLessThan(last);
    expect(coneLands(4, far)).toBeLessThan(n);
    last = n;
  }
  expect(last).toBeGreaterThan(0);
});

it('nothing that came before runs by itself, and all that do have a magazine for it', () => {
  const autos = WEAPONS.filter((w) => w.auto);
  expect(autos.map((w) => w.cls).filter((c) => c !== 'crank').sort()).toEqual(['coachgun', 'revolvers']);
  for (const w of WEAPONS.filter((x) => x.cls === 'crank')) {
    expect(w.auto, w.id).toBeTruthy();
    expect(w.rpm, w.id).toBeGreaterThanOrEqual(480);
    expect(w.rpm, w.id).toBeLessThanOrEqual(540);
    expect(w.mag, w.id).toBeGreaterThanOrEqual(45);
    expect(w.mag, w.id).toBeLessThanOrEqual(60);
    // a drum goes on whole
    expect(w.loads, w.id).toBe(w.mag);
  }
});
