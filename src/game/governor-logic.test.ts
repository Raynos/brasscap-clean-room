import { describe, expect, it } from 'vitest';
import { DESK, GOV, type GovState, PHONE, type Room, govStart, govern, isPlayers, screenFrame, typical } from './governor-logic';

/**
 * A machine: what the graphics chip takes at each of the scales, and the script. The two overlap: a
 * frame is as long as the longer of them, and never shorter than the screen's own.
 */
const run = (room: Room, chip: (at: number, i: number) => number, windows: number, { hz = 60, script = 4 } = {}) => {
  let s: GovState = govStart(room);
  const at: number[] = [s.at];
  const screen = 1000 / hz;
  for (let i = 0; i < windows; i++) at.push((s = govern(s, { ms: Math.max(screen, chip(s.at, i), script + 1), script, screen }, room)).at);
  return { s, at, last: at.at(-1), softest: Math.max(...at), steps: at.filter((a, i) => i > 0 && a !== at[i - 1]).length };
};

describe.each([['a phone', PHONE], ['a desk', DESK]])('frame-rate governor: %s', (_, room) => {
  it('leaves a machine that keeps up alone, on any screen', () => {
    expect(run(room, () => 9, 200).steps).toBe(0);
    expect(run(room, () => 6, 200, { hz: 120 }).steps).toBe(0);
    expect(run(room, () => 6, 200, { hz: 240 }).steps).toBe(0);
  });

  it('steps down after two slow windows in a row, not one', () => {
    const w = (ms: number) => ({ ms, script: 4, screen: 1000 / 60 });
    const feed = (ms: number[]) => ms.reduce((s, m) => govern(s, w(m), room), govStart(room)).at;
    expect(feed([30])).toBe(0);
    expect(feed([30, 16, 30, 16, 30])).toBe(0);
    expect(feed([30, 30])).toBe(1);
  });

  it('goes softer when the chip is behind, and stops where that is enough', () => {
    const r = run(room, (at) => 24 - at * 8, 12);
    expect(r.last).toBe(1);
    expect(r.steps).toBe(1);
  });

  it('never softens the picture for a slow script', () => {
    expect(run(room, () => 4, 300, { script: 44 }).steps).toBe(0);
    expect(run(room, () => 4, 300, { script: 12, hz: 120 }).steps).toBe(0);
  });

  it('takes the sharp picture back when softer was no faster', () => {
    const r = run(room, () => 25, 30);
    expect(r.last).toBe(0);
    expect(r.steps).toBe(room.scales.length);
    // (and asks again ever more seldom: half an hour of it)
    const long = run(room, () => 25, 1200);
    expect(long.at.filter((a) => a > 0).length).toBeLessThan(60);
    expect(long.steps).toBeLessThanOrEqual(5 * room.scales.length);
  });

  it('climbs back at 60 a second, where no frame ever says there is room', () => {
    const r = run(room, (at, i) => (i < 8 ? 40 - at * 4 : 10), 120);
    expect(r.softest).toBeGreaterThan(0);
    expect(r.last).toBe(0);
  });

  it('tries sharper ever more seldom: no pumping', () => {
    const r = run(room, (at) => 24 - at * 8, 1200); // half an hour
    expect(r.steps).toBeLessThan(16);
    expect(r.s.wait).toBe(GOV.waitMost);
  });

  it('stays sharp at 90 on a fast screen: it does not chase 120', () => {
    expect(run(room, (at) => 11 - at * 3, 1200, { hz: 120 }).steps).toBe(0);
    expect(run(room, () => 13, 1200, { hz: 120 }).steps).toBe(0); // (77)
  });

  it('goes only a little softer under 75 on a fast screen, and stays there but for a rare try', () => {
    const r = run(room, (at) => 15 - at * 3, 1200, { hz: 120 });
    expect(r.softest).toBe(1);
    expect(r.steps).toBeLessThan(16);
    expect(r.at.filter((a) => a === 0).length).toBeLessThan(40); // (of half an hour's 1200 windows)
    expect(run(room, (at) => 17 - at * 1.2, 12, { hz: 120 }).softest).toBe(room.mild);
  });

  it('starts softer after the chip was taken away', () => {
    expect(room.scales[govStart(room, 0.8).at]).toBeLessThanOrEqual(0.8);
    expect(govStart(room, 0.3).at).toBe(room.scales.length - 1);
  });
});

describe('what the governor goes by', () => {
  it('does not take a hitch for slowness', () => {
    expect(typical([...Array(88).fill(16.7), 100, 100])).toBeCloseTo(16.7);
  });

  it('knows a fast screen by its shortest frames, though most are missed', () => {
    expect(screenFrame([16.7, 16.7, 8.3, 16.7, 16.7, 25, 16.7, 16.7, 8.4, 16.7])).toBeCloseTo(8.3);
    expect(screenFrame(Array(50).fill(16.7))).toBeCloseTo(16.7);
  });

  it('works for a player and never for a tool', () => {
    expect(['', '?ride&drifter=2', '?back=1', '?play&gov'].every(isPlayers)).toBe(true);
    expect(['?play', '?at=1,2', '?back=1&noao'].some(isPlayers)).toBe(false);
  });
});
