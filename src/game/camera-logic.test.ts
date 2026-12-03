import { describe, expect, it } from 'vitest';
import { ARM, armPlan, DEATH, deathEl, deathWeight, heroAlpha, keepPitch, lieYaw, segDist, tightness } from './camera-logic';

const cranes = (...free: number[]) => [0.45, 0.8, 1.15].map((a, i) => ({ a, free: free[i]! }));
/** Room with the view turned: nearer left, nearer right, further left, further right. */
const sides = (...free: number[]) => ([-1, 1, -1, 1] as const).map((turn, i) => ({ turn, free: free[i] ?? 0 }));

describe('armPlan', () => {
  it('goes straight back when there is room', () => {
    expect(armPlan({ want: 4.3, straight: 4.3, cranes: cranes(0, 0, 0), sides: sides() })).toEqual({ crane: 0, turn: 0 });
    expect(armPlan({ want: 4.3, straight: ARM.craneAt, cranes: cranes(9, 9, 9), sides: sides(9, 9, 9, 9) })).toEqual({ crane: 0, turn: 0 });
  });

  it('cranes to the angle that buys the most real room, while it is not steep', () => {
    expect(armPlan({ want: 4.3, straight: 1, cranes: cranes(1.2, 3, 3.1), sides: sides() }).crane).toBe(0.8);
  });

  it('never ends close behind him when nothing gives room: the highest crane that loses nothing', () => {
    // a wall at his back and nothing better up or aside: the eye goes up over his shoulder all the same
    const p = armPlan({ want: 4.3, straight: 0.6, cranes: cranes(0.6, 0.62, 0.5), sides: sides(0.6, 0.6, 0.6, 0.6) });
    expect(p.crane).toBe(0.8);
    expect(p.turn).toBe(0);
  });

  it('turns along the wall toward the side with room (a wagon at his back)', () => {
    const p = armPlan({ want: 4.3, straight: 0.7, cranes: cranes(0.7, 0.7, 0.7), sides: sides(0.9, 3.2) });
    expect(p.turn).toBe(1);
    expect(armPlan({ want: 4.3, straight: 0.7, cranes: cranes(0.7, 0.7, 0.7), sides: sides(0.8, 0.9, 3, 1) }).turn).toBe(-1);
  });

  it('prefers a turn to a steep crane, and takes the steep crane when no side has room', () => {
    expect(armPlan({ want: 4.3, straight: 0.7, cranes: cranes(0.7, 0.8, 3), sides: sides(0.7, 2.5) })).toEqual({ crane: 0, turn: 1 });
    expect(armPlan({ want: 4.3, straight: 0.7, cranes: cranes(0.7, 0.8, 3), sides: sides(0.7, 0.7) })).toEqual({ crane: 1.15, turn: 0 });
  });

  it('does not turn when a low crane already gives a comfortable arm', () => {
    expect(armPlan({ want: 4.3, straight: 0.7, cranes: cranes(2.5, 2, 2), sides: sides(4, 4, 4, 4) })).toEqual({ crane: 0.45, turn: 0 });
  });
});

describe('tightness', () => {
  it('is 0 at a comfortable arm and 1 craned or short', () => {
    expect(tightness(0, 4.3)).toBe(0);
    expect(tightness(0.45, 4.3)).toBe(1);
    expect(tightness(0, 1.2)).toBe(1);
    expect(tightness(0, 2.1)).toBeCloseTo(0.5, 5);
  });
});

describe('keepPitch', () => {
  const halfV = 0.5;
  it('leaves a pitch that already holds him alone', () => {
    expect(keepPitch(-0.1, -0.2, halfV)).toBe(-0.1);
  });
  it('looks down when he would drop under the hotbar', () => {
    // seen 1 rad down, looking level: he would sit at twice the half frame below the middle
    expect(keepPitch(0, -1, halfV)).toBeCloseTo(-1 + 0.4 * halfV, 6);
  });
  it('looks up when he would rise over the top', () => {
    expect(keepPitch(-1, 0, halfV)).toBeCloseTo(-0.55 * halfV, 6);
  });
});

describe('heroAlpha', () => {
  it('is whole at a distance, gone at the lens, smooth between', () => {
    expect(heroAlpha(2)).toBe(1);
    expect(heroAlpha(0)).toBe(0);
    const a = heroAlpha(0.5);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(1);
    expect(heroAlpha(0.6)).toBeGreaterThan(a);
  });
  it('is whole or gone in a set shot, never a ghost', () => {
    expect(heroAlpha(0.6, true)).toBe(0);
    expect(heroAlpha(1, true)).toBe(1);
  });
});

describe('segDist', () => {
  it('measures to the nearest point of a body axis', () => {
    expect(segDist(1, 1, 0, 0, 0, 0, 0, 2, 0)).toBeCloseTo(1, 6);
    expect(segDist(0, 3, 0, 0, 0, 0, 0, 2, 0)).toBeCloseTo(1, 6);
    expect(segDist(0, -1, 0, 0, 0, 0, 0, 0, 0)).toBeCloseTo(1, 6);
  });
});

describe('the death shot', () => {
  it('eases in over its time and holds', () => {
    expect(deathWeight(0)).toBe(0);
    expect(deathWeight(DEATH.ease / 2)).toBeCloseTo(0.5, 6);
    expect(deathWeight(DEATH.ease * 3)).toBe(1);
  });
  it('rises only as far as it must to have room', () => {
    expect(deathEl([6, 6, 6], 5.4)).toBe(DEATH.els[0]);
    expect(deathEl([1, 5, 6], 5.4)).toBe(DEATH.els[1]);
    expect(deathEl([1, 2, 1.5], 5.4)).toBe(DEATH.els[1]);
  });
});

describe('lieYaw', () => {
  it('keeps his heading on flat ground', () => {
    expect(lieYaw(1.2, 0.1, -0.1)).toBe(1.2);
  });

  it('turns him along the contour of a steep slope, the nearer way', () => {
    // the ground rises to the north (-z): facing south (yaw 0), down the hill
    const a = lieYaw(0, 0, -1.9);
    // along the contour: no step up or down the slope
    expect(Math.cos(a) * -1.9).toBeCloseTo(0, 5);
    expect(Math.abs(Math.sin(a))).toBeCloseTo(1, 5);
    // the nearer way round from a heading a little east of south
    expect(lieYaw(0.3, 0, -1.9)).toBeCloseTo(Math.PI / 2, 5);
    expect(lieYaw(-0.3, 0, -1.9)).toBeCloseTo(-Math.PI / 2, 5);
  });
});
