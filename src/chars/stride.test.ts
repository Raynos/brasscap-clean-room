import { describe, expect, it } from 'vitest';
import { Stride, cadence } from './stride';

const DT = 1 / 60;

/** Walk a body in a straight line and report what its feet did, in world metres along the line. */
function go(speed: number, secs: number, moveAngle = 0, st = new Stride(), phase0 = 0) {
  const run = Math.min(1, Math.max(0, (speed - 2.2) / 2.6));
  const sprint = Math.min(1, Math.max(0, (speed - 5.4) / 2.2));
  let phase = phase0;
  let body = 0;
  let slide = 0;
  let flight = 0;
  let reach = 0;
  const steps: number[] = [];
  const was = [
    { down: false, w: 0 },
    { down: false, w: 0 },
  ];
  const n = Math.round(secs / DT);
  for (let k = 0; k < n; k++) {
    if (speed > 0.25) phase = (phase + DT * cadence(speed, sprint)) % 1;
    body += speed * DT;
    st.update(DT, phase, speed, moveAngle, 0, 0, run, sprint);
    if (st.stepped) steps.push(st.stepped);
    if (!st.feet[0].down && !st.feet[1].down) flight++;
    for (let i = 0; i < 2; i++) {
      const f = st.feet[i]!;
      // along the line of travel, in the world
      const w = body + f.x * Math.sin(moveAngle) + f.z * Math.cos(moveAngle);
      if (f.down && was[i]!.down) slide = Math.max(slide, Math.abs(w - was[i]!.w));
      if (f.down) reach = Math.max(reach, Math.hypot(f.x, f.z));
      was[i]!.down = f.down;
      was[i]!.w = w;
    }
  }
  return { st, phase, slide, flight, reach, steps, frames: n };
}

describe('stride', () => {
  for (const [name, speed] of [
    ['an amble', 1.0],
    ['a walk', 1.9],
    ['a run', 5.4],
    ['a sprint', 7.9],
  ] as const) {
    it(`a foot that is down does not move over the ground at ${name}`, () => {
      const r = go(speed, 4);
      expect(r.slide).toBeLessThan(1e-6);
      expect(r.steps.length).toBeGreaterThan(5);
    });
  }

  it('does not slide going backwards or sideways either', () => {
    expect(go(1.9, 3, Math.PI).slide).toBeLessThan(1e-6);
    expect(go(1.9, 3, Math.PI / 2).slide).toBeLessThan(1e-6);
  });

  it('the feet take turns, one footfall for each half of the cycle', () => {
    const r = go(1.9, 6);
    for (let i = 1; i < r.steps.length; i++) expect(r.steps[i]).not.toBe(r.steps[i - 1]);
    const want = 6 * cadence(1.9, 0) * 2;
    expect(Math.abs(r.steps.length - want)).toBeLessThanOrEqual(2);
  });

  it('a walk always has a foot on the ground, a run has a flight in every step', () => {
    expect(go(1.2, 5).flight).toBe(0);
    const run = go(5.4, 5);
    expect(run.flight).toBeGreaterThan(run.frames * 0.25);
  });

  it('a planted foot stays within the leg\'s reach', () => {
    for (const v of [1.0, 1.9, 3.5, 5.4, 7.9]) expect(go(v, 4).reach).toBeLessThan(0.78);
  });

  it('comes to rest with both feet on their marks after a stop, from any point of the stride', () => {
    for (let p = 0; p < 1; p += 0.1) {
      const r = go(5.4, 2 + p * 0.3, 0, new Stride(), p);
      const rest = go(0, 1.2, 0, r.st, r.phase);
      expect(rest.st.unsettled).toBe(false);
      for (const f of rest.st.feet) {
        expect(f.down).toBe(true);
        expect(Math.hypot(Math.abs(f.x) - 0.125, f.z)).toBeLessThan(0.1);
      }
      // and stays there
      expect(go(0, 1, 0, rest.st, rest.phase).steps.length).toBe(0);
    }
  });

  it('standing, the left foot steps out to a mark ahead and back again, the right stays', () => {
    const st = new Stride();
    for (let k = 0; k < 40; k++) st.update(DT, 0, 0, 0, 0, 0, 0, 0, 0.25);
    expect(st.feet[0].down).toBe(true);
    expect(st.feet[0].z).toBeCloseTo(0.25, 5);
    expect(st.feet[1].z).toBe(0);
    for (let k = 0; k < 40; k++) st.update(DT, 0, 0, 0, 0, 0, 0, 0, 0);
    expect(st.feet[0].z).toBeCloseTo(0, 5);
    expect(st.unsettled).toBe(false);
  });

  it('a foot leaves the ground at once on a start from rest', () => {
    for (let p = 0; p < 1; p += 0.125) {
      const st = new Stride();
      const r = go(1.9, 0.2, 0, st, p);
      expect(r.st.feet[0].down && r.st.feet[1].down).toBe(false);
    }
  });
});
