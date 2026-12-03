import { describe, expect, it } from 'vitest';
import { ARM, armPlan, BODY, bodyAlpha, DEATH, deathEl, deathWeight, heroAlpha, keepPitch, lieYaw, pickShoulder, POST, postHold, segDist, segSegDist, SIDE, sideSwing, tightness } from './camera-logic';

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

describe('pickShoulder', () => {
  it('stays over the shoulder it is on while that has room', () => {
    expect(pickShoulder(1, 4.3, 4.3, 4.3)).toBe(1);
    expect(pickShoulder(-1, ARM.craneAt, 4.3, 4.3)).toBe(-1);
  });
  it('crosses to the other shoulder when this one starts against a well and that one has room', () => {
    expect(pickShoulder(1, 0.06, 4.3, 4.3)).toBe(-1);
    expect(pickShoulder(-1, 0.3, 2, 4.3)).toBe(1);
  });
  it('does not cross for a little more room', () => {
    expect(pickShoulder(1, 1.5, 1.9, 4.3)).toBe(1);
  });
});

describe('postHold', () => {
  it('passes a post that stays well in front of the lens', () => {
    expect(postHold(4.3, 1.2)).toBe(4.3);
    expect(postHold(4.3, 4.3 - POST.clear)).toBe(4.3);
  });
  it('stops short of one that would stand at the lens, which is never a lunge', () => {
    expect(postHold(4.3, 3.6)).toBe(3.6);
    for (let at = 0; at < 4.3; at += 0.1) expect(postHold(4.3, at)).toBeGreaterThanOrEqual(4.3 - POST.clear);
  });
  it('leaves the arm alone with nothing on it', () => {
    expect(postHold(3, 3)).toBe(3);
    expect(postHold(3, 9)).toBe(3);
  });
});

describe('sideSwing', () => {
  it('swings the arm round him for a foe hidden straight in front, toward the side it leans to', () => {
    const l = sideSwing(0.2, 2, 1);
    expect(l.swing).toBeCloseTo(SIDE.orbit, 6);
    expect(l.side).toBe(1);
    const r = sideSwing(-0.2, 2, 1);
    expect(r.swing).toBeCloseTo(-SIDE.orbit, 6);
    expect(r.side).toBe(-1);
  });
  it('keeps its side for a foe dead ahead', () => {
    expect(sideSwing(0.01, 2, -1).side).toBe(-1);
    expect(sideSwing(-0.01, 2, 1).side).toBe(1);
  });
  it('lets go of a foe already off to the side, or far off', () => {
    expect(sideSwing(SIDE.open, 2, 1).swing).toBe(0);
    expect(sideSwing(0.1, SIDE.far + 1, 1).swing).toBe(0);
    expect(Math.abs(sideSwing(0.7, 2, 1).swing)).toBeLessThan(SIDE.orbit);
    expect(Math.abs(sideSwing(0.1, 9, 1).swing)).toBeLessThan(SIDE.orbit);
  });
});

describe('bodyAlpha', () => {
  it('is whole away from the lens and gone at it', () => {
    expect(bodyAlpha(3, false)).toBe(1);
    expect(bodyAlpha(BODY.gone, false)).toBe(0);
    expect(bodyAlpha(0.6, false)).toBeGreaterThan(0);
    expect(bodyAlpha(0.6, false)).toBeLessThan(1);
  });
  it('is faint across the line from the lens to him', () => {
    expect(bodyAlpha(3, true)).toBe(BODY.across);
  });
});

describe('segSegDist', () => {
  it('measures crossing, parallel and end-to-end segments', () => {
    expect(segSegDist([0, 0, 0, 2, 0, 0], [1, -1, 0.5, 1, 1, 0.5])).toBeCloseTo(0.5, 6);
    expect(segSegDist([0, 0, 0, 2, 0, 0], [0, 1, 0, 2, 1, 0])).toBeCloseTo(1, 6);
    expect(segSegDist([0, 0, 0, 1, 0, 0], [3, 0, 0, 3, 2, 0])).toBeCloseTo(2, 6);
    expect(segSegDist([0, 0, 0, 0, 0, 0], [1, 0, 0, 1, 1, 0])).toBeCloseTo(1, 6);
  });
});
