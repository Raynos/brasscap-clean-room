import { describe, expect, it } from 'vitest';
import { hasBake, loadHeightField } from '../world/heightfield.node';
import { hushOf, isUnder, soundscape, type Where } from './place';
import { echoes, feel, SOUND } from './space';

const at = (o: Partial<Where>): Where => ({ y: 250, overhead: 0, under: false, town: Infinity, river: 400, mission: Infinity, dust: 0, rain: 0, train: 0, hush: 0, ...o });

describe('what a place sounds like', () => {
  it('has more wind the higher, and the canyon only in the canyon', () => {
    const [floor, mesa, high] = [soundscape(at({ y: 20, river: 30 })), soundscape(at({})), soundscape(at({ y: 480 }))];
    expect(floor.wind).toBeLessThan(mesa.wind);
    expect(mesa.wind).toBeLessThan(high.wind);
    expect(floor.canyon).toBeGreaterThan(0.95);
    expect(mesa.canyon).toBe(0);
  });

  it('hears the river from the ledges and not from the mesa', () => {
    expect(soundscape(at({ y: 120, river: 110 })).river).toBeGreaterThan(0.5);
    expect(soundscape(at({ river: 300 })).river).toBe(0);
    // beside it the loop with a place of its own takes over
    expect(soundscape(at({ y: 12, river: 8 })).river).toBe(0);
  });

  it('shuts the world out down a mine', () => {
    const s = soundscape(at({ y: 60, under: true, overhead: 90, town: Infinity }));
    expect(s.cave).toBe(0.72);
    expect(s.wind + s.canyon + s.town + s.birds + s.insects + s.river).toBeLessThan(0.05);
    expect(isUnder(8, false)).toBe(false);
    expect(isUnder(8, true)).toBe(true);
  });

  it('turns the storm on with the dust, and the birds off', () => {
    expect(soundscape(at({ dust: 1 }))).toMatchObject({ storm: 1, birds: 0, insects: 0 });
    expect(soundscape(at({ rain: 1 }))).toMatchObject({ rain: 1, birds: 0 });
    expect(soundscape(at({})).storm).toBe(0);
  });

  it('hushes the birds before anyone has seen you', () => {
    expect(hushOf([], 99)).toBe(0);
    expect(hushOf([{ d: 90, aware: false }], 99)).toBe(0);
    // most enemies see 25 to 35 m
    expect(hushOf([{ d: 48, aware: false }], 99)).toBe(1);
    expect(hushOf([{ d: 200, aware: true }], 99)).toBe(1);
    expect(hushOf([], 1)).toBe(1);
    expect(soundscape(at({ hush: 1 }))).toMatchObject({ birds: 0, insects: 0 });
  });
});

describe('what a shot comes back from', () => {
  it('is as late as the wall is far, and nothing on a plain', () => {
    expect(echoes(feel(() => 0, 0, 0, 0)).taps).toEqual([]);
    // a wall 100 m to the east, 60 m tall
    const w = feel((x) => (x > 100 ? 60 : 0), 0, 0, 0);
    const e = echoes(w);
    expect(e.taps.length).toBeGreaterThan(0);
    const first = Math.min(...e.taps.map((t) => t.time));
    expect(first).toBeGreaterThan((2 * 95) / SOUND);
    expect(first).toBeLessThan((2 * 145) / SOUND);
    expect(Math.sin(e.taps[0]!.a)).toBeGreaterThan(0.6);
  });

  it('gives way to the room down a mine', () => {
    const walls = [{ d: 40, a: 0, k: 1 }];
    expect(echoes(walls, { under: 1 }).taps.length === 0 || echoes(walls, { under: 1 }).taps[0]!.gain < 0.06).toBe(true);
  });

  it.skipIf(!hasBake())('differs from the canyon floor to the high rim of the real map', () => {
    const h = loadHeightField()!;
    const here = (x: number, y: number, z: number) => echoes(feel((a, b) => h.heightAt(a, b), x, y, z));
    const [halt, preacher] = [here(264, 19, 206), here(92, 402, 30)];
    expect(halt.taps.length).toBeGreaterThanOrEqual(4);
    expect(halt.tail).toBeGreaterThan(0.8);
    expect(preacher.tail).toBeLessThan(0.5);
  });
});
