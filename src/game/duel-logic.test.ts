import { describe, expect, it } from 'vitest';
import { getEnemy } from './data/enemies';
import { QUESTS, questScripts } from './data/quests';
import { DUELS, HEAD_UP, firstCrossing, getDuel, judgeShot, muzzleOffset, standoff, lesson, mareInWay, mareWaits, stepAside, waitsForTap } from './duel-logic';

describe('duels', () => {
  it('every duel a quest opens exists, and its man is a real enemy', () => {
    const opened = QUESTS.flatMap((q) => questScripts(q).filter((s) => s.startsWith('duel:open:')).map((s) => s.slice('duel:open:'.length)));
    expect(opened.length).toBeGreaterThan(2);
    for (const id of opened) expect(getDuel(id), id).toBeDefined();
    for (const d of DUELS) {
      expect(getEnemy(d.enemy), d.enemy).toBeDefined();
      const paces = Math.hypot(d.foe.x - d.mark.x, d.foe.z - d.mark.z);
      expect(paces).toBeGreaterThan(10);
      expect(paces).toBeLessThan(20);
    }
  });

  it('the muzzle comes up from the holster, passes his hat, and steadies on his chest', () => {
    expect(muzzleOffset(0).y).toBeLessThan(-1.5);
    let peak = -9;
    for (let t = 0; t < 1; t += 0.01) peak = Math.max(peak, muzzleOffset(t).y);
    expect(Math.abs(peak - HEAD_UP)).toBeLessThan(0.14);
    for (let t = 1.2; t < 3; t += 0.05) expect(judgeShot(muzzleOffset(t, 0.3), 0.36)).toBe('body');
  });

  it('a shot is a miss wide of him, a body shot on the chest, a head shot at the hat', () => {
    expect(judgeShot({ x: 0, y: 0 }, 0.4)).toBe('body');
    expect(judgeShot({ x: 0.5, y: 0 }, 0.4)).toBe('miss');
    expect(judgeShot({ x: 0, y: HEAD_UP }, 0.4)).toBe('head');
    expect(judgeShot({ x: 0, y: -1 }, 0.4)).toBe('miss');
  });

  it('each man can be beaten by a quick hand, and the later ones ask for more', () => {
    const human = 0.25; // seconds from the bell to the first tap
    let prev = Infinity;
    for (const d of DUELS) {
      // the snap shot as the muzzle first crosses him always beats his draw
      expect(human + firstCrossing(d.zone), d.id).toBeLessThan(d.draw);
      expect(d.draw).toBeLessThan(prev);
      prev = d.draw;
    }
  });

  it('the bell never rings at once, and his feints all come before it', () => {
    let seed = 1;
    const rand = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const d of DUELS) {
      for (let i = 0; i < 40; i++) {
        const s = standoff(d, rand);
        expect(s.bell).toBeGreaterThan(2);
        expect(s.feints.length).toBe(d.feints);
        for (const f of s.feints) expect(f).toBeLessThan(s.bell - 0.4);
      }
    }
  });
});

it('the first duel says each tap in turn, in the words of the device in hand', () => {
  expect([lesson('draw', true), lesson('aim', true)]).toEqual(['Tap to draw', 'Tap again!']);
  expect(lesson('draw', false)).toBe('Click to draw');
});

describe('the first duel waits for a tap', () => {
  it('at the bell, and again when the ring is on him; never in between', () => {
    expect(waitsForTap(0.3, -1, { x: 0, y: 0 }, 0.5)).toBe(false);
    expect(waitsForTap(0.6, -1, { x: 0, y: 0 }, 0.5)).toBe(true);
    expect(waitsForTap(0.8, 0.6, muzzleOffset(0.05), 0.5)).toBe(false);
    expect(waitsForTap(3, 0.6, muzzleOffset(2.4), 0.5)).toBe(true);
    // wherever it waits, a tap is a hit
    for (let t = 0; t < 3; t += 0.01) for (const d of DUELS) if (waitsForTap(9, 0, muzzleOffset(t, 0.3), d.zone)) expect(judgeShot(muzzleOffset(t, 0.3), d.zone)).not.toBe('miss');
  });
});

describe('the street is empty for a duel', () => {
  const jim = getDuel('act_duel_dandy_jim')!;
  it('whoever is on the line, behind him in the lens, or behind the drifter goes to the side they are on', () => {
    for (const p of [{ x: 227, z: 60 }, { x: 229.5, z: 66 }, { x: 230, z: 40 }, { x: 226.5, z: 75 }]) {
      const to = stepAside(p, jim)!;
      expect(to, JSON.stringify(p)).not.toBeNull();
      expect(Math.sign(to.x - 228)).toBe(Math.sign(p.x - 228));
      expect(Math.abs(to.x - 228)).toBeGreaterThanOrEqual(3);
      expect(to.z).toBeCloseTo(p.z);
      expect(stepAside(to, jim)).toBeNull();
    }
    const [l, r] = [-1, 1].map((k) => Math.sign(stepAside({ x: 227, z: 60 }, jim, k)!.x - 228));
    expect(l).toBe(-r!);
  });
  it('the porches are nobody\'s line of fire', () => {
    for (const x of [219.8, 236.2]) for (const z of [52, 61, 75]) expect(stepAside({ x, z }, jim)).toBeNull();
  });
  it('the mare waits at a rail, eight metres and more from the drifter and the lens', () => {
    expect(mareInWay({ x: 228, z: 76 }, jim)).toBe(true);
    expect(mareInWay({ x: 233.1, z: 72 }, jim)).toBe(true);
    const spots = mareWaits(jim);
    expect(spots[0]!.x === 222.9 || spots[0]!.x === 233.1).toBe(true);
    for (const d of DUELS) {
      const w = mareWaits(d);
      expect(w.length).toBeGreaterThan(3);
      for (const s of w) for (const b of [0, 2, 4]) {
        const k = b / Math.hypot(d.foe.x - d.mark.x, d.foe.z - d.mark.z);
        expect(Math.hypot(s.x - d.mark.x + (d.foe.x - d.mark.x) * k, s.z - d.mark.z + (d.foe.z - d.mark.z) * k)).toBeGreaterThanOrEqual(8 - 1e-6);
      }
    }
  });
});
