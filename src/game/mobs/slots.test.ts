import { describe, expect, it } from 'vitest';
import { ATTACKERS, BOSS_ENGAGE, HIT_FIRST, SLOT_DROP, SLOT_IDLE, WARN_LEAD, assignSlots, edgeWarn, landsIn, type SlotCandidate } from './slots-logic';

const c = (uid: number, dist: number, o: Partial<SlotCandidate> = {}): SlotCandidate => ({ uid, dist, boss: false, held: false, ...o });

describe('attack slots', () => {
  it('lets two attack at once, the nearest, however many are roused', () => {
    const all = [c(1, 12), c(2, 3), c(3, 8), c(4, 5), c(5, 20), c(6, 2.5), c(7, 9), c(8, 30), c(9, 14), c(10, 6)];
    const s = assignSlots(all);
    expect(s.size).toBe(ATTACKERS);
    expect([...s].sort()).toEqual([2, 6]);
  });

  it('keeps a slot with whoever has it, so a newcomer at arm\'s length waits', () => {
    const s = assignSlots([c(1, 9, { held: true }), c(2, 7, { held: true }), c(3, 1.5)]);
    expect([...s].sort()).toEqual([1, 2]);
  });

  it('frees a slot when a holder falls or drifts off, and the nearest waiting takes it', () => {
    // holder 1 is gone from the list (dead or calmed); holder 2 has drifted too far
    const s = assignSlots([c(2, SLOT_DROP + 1, { held: true }), c(3, 11), c(4, 13), c(5, 40)]);
    expect([...s].sort()).toEqual([3, 4]);
  });

  it('takes the slot off a holder that has not attacked in a while, when someone waits (a hand on another car)', () => {
    const s = assignSlots([c(1, 6, { held: true, idle: SLOT_IDLE + 1 }), c(2, 4, { held: true, idle: 1 }), c(3, 12), c(4, 14)]);
    expect([...s].sort()).toEqual([2, 3]);
    // nobody waiting: the idle one keeps it
    expect([...assignSlots([c(1, 6, { held: true, idle: 99 }), c(2, 4, { held: true, idle: 1 })])].sort()).toEqual([1, 2]);
  });

  it('puts one the drifter has just hit first in line for a free slot', () => {
    const s = assignSlots([c(1, 3, { held: true, idle: 1 }), c(2, 5), c(3, 13, { hitAgo: 1 })]);
    expect([...s].sort()).toEqual([1, 3]);
    // but it does not push a working holder out
    expect([...assignSlots([c(1, 3, { held: true, idle: 1 }), c(2, 5, { held: true, idle: 2 }), c(3, 13, { hitAgo: 0.5 })])].sort()).toEqual([1, 2]);
    expect(HIT_FIRST).toBeGreaterThan(0);
  });

  it('gives a boss in the fight one slot, so her crew come one at a time', () => {
    const crew = [c(2, 4), c(3, 6), c(4, 8), c(5, 10)];
    const s = assignSlots([c(1, 6, { boss: true }), ...crew]);
    expect(s.has(1)).toBe(true);
    expect(s.size).toBe(2);
    expect(s.has(2)).toBe(true);
  });

  it('does not count a boss far off until she closes in', () => {
    const s = assignSlots([c(1, BOSS_ENGAGE + 20, { boss: true }), c(2, 4), c(3, 6), c(4, 8)]);
    expect(s.has(1)).toBe(true);
    expect([...s].filter((u) => u !== 1).sort()).toEqual([2, 3]);
  });

  it('times a blow to where it lands', () => {
    expect(landsIn({ kind: 'melee', windup: 0.5, recover: 0.4, reach: 2, arc: 90, mult: 1 }, 0.2)).toBeCloseTo(0.3);
    expect(landsIn({ kind: 'shot', windup: 0.85, recover: 0.6, shots: 1, interval: 0, spread: 2, mult: 1 }, 0)).toBeCloseTo(0.85);
    expect(landsIn({ kind: 'leap', windup: 0.8, recover: 0.8, air: 0.7, reach: 1.8, mult: 1.5 }, 0.5)).toBeCloseTo(1.0);
    expect(landsIn({ kind: 'throw', windup: 0.8, recover: 0.7, fuse: 1.6, radius: 4.5, mult: 1 }, 1)).toBeCloseTo(1.4);
  });

  it('shows the edge for an attacker off screen in the last 0.6 s only', () => {
    expect(edgeWarn(WARN_LEAD, false)).toBe(true);
    expect(edgeWarn(0.2, false)).toBe(true);
    expect(edgeWarn(0.2, true)).toBe(false);
    expect(edgeWarn(WARN_LEAD + 0.05, false)).toBe(false);
    expect(edgeWarn(-0.1, false)).toBe(false);
  });
});
