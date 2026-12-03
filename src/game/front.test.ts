import { describe, expect, it } from 'vitest';
import { POIS } from '../world/pois';
import { ROADS } from '../world/roads';
import { bootState, frontNext, isDirect, LOAD_STAGES, LoadProgress, RIDE_IN, rideHeading, type FrontEvent, type FrontState } from './front-logic';

const saved = { hasSave: true, direct: false };
const fresh = { hasSave: false, direct: false };

function run(events: FrontEvent[], f = saved, s: FrontState = 'loading'): FrontState {
  for (const e of events) s = frontNext(s, e, f);
  return s;
}

describe('the front door', () => {
  it('goes title, then continue or a new game with a ride in, then play', () => {
    expect(run(['loaded'])).toBe('title');
    expect(run(['loaded', 'continue'])).toBe('play');
    expect(run(['loaded', 'new'])).toBe('ridein');
    expect(run(['loaded', 'new', 'skip'])).toBe('play');
    expect(run(['loaded', 'new', 'arrived'])).toBe('play');
    expect(run(['loaded', 'continue', 'quit'])).toBe('title');
  });

  it('cannot continue without a save, and a test URL goes straight in', () => {
    expect(run(['loaded', 'continue'], fresh)).toBe('title');
    expect(run(['loaded'], { hasSave: false, direct: true })).toBe('play');
    expect(isDirect('?new&peace&touch')).toBe(true);
    expect(isDirect('?lvl=4&gear')).toBe(true);
    expect(isDirect('?touch')).toBe(true);
    expect(isDirect('')).toBe(false);
    expect(isDirect('?title')).toBe(false);
    expect(isDirect('?title&touch')).toBe(false);
    expect(bootState('')).toBe('title');
    expect(bootState('?ride')).toBe('ridein');
    expect(bootState('?new&touch')).toBe('play');
  });

  it('ignores events that do not belong to a state', () => {
    expect(run(['skip'], saved, 'title')).toBe('title');
    expect(run(['new'], saved, 'play')).toBe('play');
    expect(run(['continue'], saved, 'loading')).toBe('loading');
  });

  it('tracks the load by stage: the bar follows what has really finished and never goes back', () => {
    const p = new LoadProgress();
    expect(p.fraction).toBe(0);
    expect(p.label).toBe(LOAD_STAGES[0]!.label);
    p.done('physics');
    const a = p.fraction;
    p.set('fetch', 0.5);
    const b = p.fraction;
    expect(b).toBeGreaterThan(a);
    expect(p.label).toBe('Riding in the maps');
    // a stage reporting finishes the ones before it
    p.set('world', 0.1);
    expect(p.label).toBe('Raising Brasscap');
    const c = p.fraction;
    expect(c).toBeGreaterThan(b);
    // a stage cannot run backwards
    p.set('world', 0);
    expect(p.fraction).toBe(c);
    for (const s of LOAD_STAGES) p.done(s.id);
    expect(p.fraction).toBeCloseTo(1, 6);
    expect(p.label).toBe('Ride out');
    expect(LOAD_STAGES.reduce((t, s) => t + s.weight, 0)).toBeCloseTo(1, 6);
  });
});

describe('the ride in', () => {
  // the stage road and what stands beside it in Brasscap (places/brasscap.ts)
  const road = ROADS.find((r) => r.id === 'stage_north')!.pts;
  const TOWER = { x: 240, z: 41, r: 1.9 * Math.SQRT2 };
  const POLES = [
    [243.5, 47],
    [241, 30],
    [254.5, 14],
  ];
  /** Walk it as front.ts does: the camera turns toward rideHeading, the drifter runs the way it looks. */
  function ride(seconds = RIDE_IN) {
    const trail = POIS.find((p) => p.id === 'north_trailhead')!;
    let x = trail.x;
    let z = trail.z;
    let yaw = trail.yaw ?? 0;
    const dt = 1 / 60;
    let nearTower = Infinity;
    let nearPole = Infinity;
    for (let t = 0; t < seconds; t += dt) {
      const want = rideHeading(x, z, road);
      const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += Math.max(-0.9 * dt, Math.min(0.9 * dt, d));
      x += Math.sin(yaw) * 5.4 * dt;
      z += Math.cos(yaw) * 5.4 * dt;
      nearTower = Math.min(nearTower, Math.hypot(x - TOWER.x, z - TOWER.z) - TOWER.r);
      for (const [px, pz] of POLES) nearPole = Math.min(nearPole, Math.hypot(x - px!, z - pz!));
    }
    return { x, z, yaw, nearTower, nearPole };
  }

  it('follows the stage road past the water tower and the poles, and ends looking down Main Street', () => {
    const r = ride();
    // clear of the tower's legs by more than a body, and of every pole by more than a shoulder
    expect(r.nearTower).toBeGreaterThan(1.5);
    expect(r.nearPole).toBeGreaterThan(1);
    // in at the head of Main Street, turned down it (+z, a little west)
    expect(r.z).toBeGreaterThan(36);
    expect(r.x).toBeGreaterThan(226);
    expect(r.x).toBeLessThan(236);
    const street = Math.atan2(228 - r.x, 90 - r.z);
    expect(Math.abs(Math.atan2(Math.sin(r.yaw - street), Math.cos(r.yaw - street)))).toBeLessThan(0.35);
  });

  it('steers for a point on along the line, and straight on past its end', () => {
    const line: [number, number][] = [
      [0, 0],
      [0, 10],
      [10, 10],
    ];
    // on the first leg, far from the corner: straight down it
    expect(rideHeading(0, 1, line, 2)).toBeCloseTo(0, 6);
    // near the corner the point ahead is round it
    expect(rideHeading(0, 9, line, 3)).toBeGreaterThan(0.5);
    // off the line to the west, it steers back toward it
    expect(rideHeading(-2, 2, line, 2)).toBeGreaterThan(0);
    // past the end: on along the last leg
    expect(rideHeading(12, 10, line, 2)).toBeCloseTo(Math.PI / 2, 6);
  });
});
