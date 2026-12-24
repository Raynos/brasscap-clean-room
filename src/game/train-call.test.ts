import { expect, it } from 'vitest';
import { callAt, EARSHOT, heardFrom } from './train-call';

const lapOf = (lap: number, d: number, home: boolean) => [0, 1, 2, 3, 4].map((i) => callAt(i, 5, lap, d, home)).filter(Boolean);

it('is heard at every place on the line by whoever is near it, and once a lap from the rim', () => {
  for (let lap = 0; lap < 12; lap++) {
    expect(lapOf(lap, 100, false)).toHaveLength(5);
    expect(lapOf(lap, 300, false)).toEqual(['plain']);
    expect(lapOf(lap, 300, true)).toHaveLength(1);
  }
});

it('plays the four notes only when Sam has the engine: each time at the Halt, now and then from below', () => {
  expect(callAt(0, 5, 1, 100, false)).toBe('plain');
  expect(callAt(0, 5, 1, 100, true)).toBe('four');
  expect(callAt(2, 5, 1, 100, true)).toBe('plain');
  const far = Array.from({ length: 12 }, (_, lap) => lapOf(lap, 300, true)[0]);
  expect(far.filter((c) => c === 'four')).toHaveLength(4);
});

it('lays what is out of earshot at its edge, in its own direction', () => {
  const ear = { x: 228, y: 252, z: 90 };
  const p = heardFrom({ x: 0, y: 0, z: 0 }, { x: 260, y: 24, z: 206 }, ear);
  expect(Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z)).toBeCloseTo(EARSHOT);
  expect((p.x - ear.x) / (p.z - ear.z)).toBeCloseTo(32 / 116);
  expect(heardFrom({ x: 0, y: 0, z: 0 }, { x: 230, y: 250, z: 95 }, ear)).toEqual({ x: 230, y: 250, z: 95 });
});
