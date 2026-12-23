// The last platform (docs/v3/build/underhalt.md): who waits on the strip, where a save wakes, and the lever.
import { describe, expect, it } from 'vitest';
import { poi } from '../../world/pois';
import { nearestTrackS, trackFrame } from '../../world/rail';
import { QUESTS } from '../data/quests';
import { CROWE_LEDGE, SCRIPT_SPOTS, UNDERHALT_STRIP, wakesAtCrowe, wakesAtUnderhalt } from './logic';
import { questPostAt } from './posts';

/** Metres along the strip from its middle, and out from the middle of the rails to the platform side. */
function onLine(x: number, z: number): { a: number; o: number } {
  const s = nearestTrackS(x, z), f = trackFrame(s);
  return { a: s - nearestTrackS(UNDER.x - 13, UNDER.z + 8.1), o: -((x - f.x) * f.nx + (z - f.z) * f.nz) };
}
const UNDER = poi('underhalt')!;

describe('the platform at Underhalt', () => {
  const who = ['sam', 'sato', 'wen'].map((n) => ({ n, s: SCRIPT_SPOTS[`${n}_platform`]! })).map(({ n, s }) => ({ n, x: UNDER.x + s.dx, z: UNDER.z + s.dz, y: s.y }));

  it('has Sam, Sato, Wen and the drifter on the boards, back from the edge, and not on top of each other', () => {
    const all = [...who, { n: 'you', ...UNDERHALT_STRIP }];
    for (const p of all) {
      const { a, o } = onLine(p.x, p.z);
      expect(p.y, p.n).toBe(21.75);
      expect(Math.abs(a), p.n).toBeLessThan(7.5);
      expect(o, p.n).toBeGreaterThan(2.5);
      expect(o, p.n).toBeLessThan(6);
      for (const q of all) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z), `${p.n} and ${q.n}`).toBeGreaterThan(1.4);
    }
  });

  it('wakes a save within reach of Sam, looking at them', () => {
    const sam = who[0]!, u = UNDERHALT_STRIP;
    expect(Math.hypot(sam.x - u.x, sam.z - u.z)).toBeLessThan(2.4);
    const off = Math.atan2(sam.x - u.x, sam.z - u.z) - u.yaw;
    expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(0.1);
  });

  it('has the points thrown from the platform side, clear of the rails and of the lever', () => {
    const at = questPostAt('deep_line_points', UNDER);
    expect(onLine(at.x, at.z).o).toBeGreaterThan(3);
    expect(Math.hypot(at.x - 335, at.z - 474)).toBeGreaterThan(0.32 + 0.6);
  });
});

it('whoever dies or loads in quest 13 wakes where the train waits, until the Queen is dead', () => {
  const at = (state: string, i: number) => wakesAtUnderhalt({ stateOf: () => state, objectiveIndex: () => i });
  expect([0, 1, 2, 3, 4, 5].map((i) => at('active', i))).toEqual([true, true, true, true, true, false]);
  expect(at('ready', -1)).toBe(false);
  expect(at('done', -1)).toBe(false);
  expect(at('available', -1)).toBe(false);
});

it('whoever dies at Crowe wakes on the ledge over his hall, and nowhere else in the quest', () => {
  const step = QUESTS.find((q) => q.id === 'mq12')!.objectives.findIndex((o) => o.type === 'kill' && o.enemy === 'boss_crowe');
  const at = (i: number, p: { x: number; y: number; z: number }) => wakesAtCrowe({ stateOf: () => 'active', objectiveIndex: () => i }, p);
  const floor = { x: 393, y: 6, z: 422 };
  expect(at(step, floor)).toBe(true);
  expect(at(step, CROWE_LEDGE)).toBe(true);
  expect(at(step - 1, floor)).toBe(false);
  expect(at(step + 1, floor)).toBe(false);
  // (in the yard at Underhalt, or on the ground above)
  expect(at(step, { x: 304, y: 20, z: 442 })).toBe(false);
  expect(at(step, { x: 393, y: 160, z: 422 })).toBe(false);
});
