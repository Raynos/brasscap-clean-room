import { describe, expect, it } from 'vitest';
import { loadHeightField } from '../world/heightfield.node';
import { RAIL_Y, trackPath } from '../world/layout';
import { HUNT, ahead, healthFor, inSpan, phaseFor, spans, standSpeed } from './queen-logic';

describe('queen hunt: the line', () => {
  it('finds stretches, and joins one that runs through the start', () => {
    const on = (s: number) => (s >= 20 && s < 40) || s >= 90 || s < 10;
    const got = spans(100, 5, on);
    expect(got).toEqual([
      { s0: 20, s1: 40 },
      { s0: 90, s1: 110 },
    ]);
    expect(inSpan(got[1]!, 95, 100)).toBe(true);
    expect(inSpan(got[1]!, 5, 100)).toBe(true);
    expect(inSpan(got[1]!, 50, 100)).toBe(false);
  });

  it('measures forward round the loop', () => {
    expect(ahead(10, 30, 100)).toBe(20);
    expect(ahead(90, 10, 100)).toBe(20);
  });

  it('runs for the trestle, brakes in time and stands on the middle of it', () => {
    const tr = [{ s0: 300, s1: 360 }];
    expect(standSpeed(0, tr, 1000, HUNT.run).speed).toBe(HUNT.run);
    // a train braking at HUNT.brake from the speed asked, every metre of the way, never overruns
    let s = 150;
    let v: number = HUNT.run;
    const dt = 1 / 60;
    let stood = false;
    for (let i = 0; i < 60 * 60 && !stood; i++) {
      const want = standSpeed(s, tr, 1000, HUNT.run);
      v += Math.max(-HUNT.brake * dt, Math.min(1.6 * dt, want.speed - v));
      s += v * dt;
      if (want.on && v < 0.3) stood = true;
    }
    expect(stood).toBe(true);
    expect(s).toBeGreaterThan(322);
    expect(s).toBeLessThan(338);
  });

  it('picks a hunt up where it was left', () => {
    expect(healthFor(0)).toBe(1);
    expect(phaseFor(healthFor(1))).toBe(2);
    expect(phaseFor(healthFor(2))).toBe(3);
  });
});

describe('queen hunt: the railroad as baked', () => {
  const hf = loadHeightField();
  const path = trackPath();
  const p: [number, number, number] = [0, 0, 0];
  const under = (s: number) => {
    path.at(s, p);
    return hf!.heightAt(p[0], p[2]);
  };

  it.skipIf(!hf)('has a trestle long enough to stop a train on, out in the open', () => {
    const trestles = spans(path.length, 4, (s) => under(s) < RAIL_Y - HUNT.drop);
    const tunnels = spans(path.length, 4, (s) => under(s) > RAIL_Y + HUNT.wall);
    expect(trestles.length).toBeGreaterThanOrEqual(1);
    expect(Math.max(...trestles.map((t) => t.s1 - t.s0))).toBeGreaterThan(30);
    for (const t of trestles) for (const u of tunnels) expect(inSpan(u, (t.s0 + t.s1) / 2, path.length)).toBe(false);
  });

  it.skipIf(!hf)('has open ground beside the line for her to come up in, between the tunnels', () => {
    const t: [number, number, number] = [0, 0, 0];
    let open = 0;
    let n = 0;
    for (let s = 0; s < path.length; s += 5) {
      if (under(s) > RAIL_Y + HUNT.wall) continue;
      n++;
      path.at(s, p);
      path.tangent(s, t);
      for (const side of [-1, 1]) {
        const h = hf!.heightAt(p[0] + t[2] * HUNT.lateral * side, p[2] - t[0] * HUNT.lateral * side);
        if (h < RAIL_Y + HUNT.wall) {
          open++;
          break;
        }
      }
    }
    expect(open / n).toBeGreaterThan(0.85);
  });
});
