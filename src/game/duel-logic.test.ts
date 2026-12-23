import { describe, expect, it } from 'vitest';
import { getEnemy } from './data/enemies';
import { QUESTS, questScripts } from './data/quests';
import { DUELS, HEAD_UP, firstCrossing, getDuel, judgeShot, muzzleOffset, standoff, lesson } from './duel-logic';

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
  expect([lesson('draw', true), lesson('aim', true)]).toEqual(['Tap to draw', 'Tap when the ring is red']);
  expect(lesson('draw', false)).toBe('Click to draw');
});
