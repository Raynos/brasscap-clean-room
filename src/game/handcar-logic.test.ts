import { describe, expect, it } from 'vitest';
import { trackPath } from '../world/layout';
import { ACTIVITIES } from './data/activities';
import { HC, against, goodStroke, offBeat, step, stroke, strokeRate, topSpeed } from './handcar-logic';

/** The course's legs, measured on the real line: out to the east portal gate and back to the Halt gate. */
function legs(): { out: number; back: number } {
  const act = ACTIVITIES.find((a) => a.id === 'act_handcar')!;
  const tp = trackPath();
  const p: [number, number, number] = [0, 0, 0];
  const near = (x: number, z: number): number => {
    let best = 0;
    let bd = Infinity;
    for (let s = 0; s < tp.length; s += 0.5) {
      tp.at(s, p);
      const d = (p[0] - x) ** 2 + (p[2] - z) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  };
  const portal = near(act.checkpoints![0]!.x, act.checkpoints![0]!.z);
  const halt = near(act.checkpoints![1]!.x, act.checkpoints![1]!.z);
  // she starts a few metres short of the Halt gate, and a gate is 4.5 m deep
  return { out: halt - 6 - portal - 4.5, back: halt - portal - 4.5 };
}

type Style = 'steady' | 'rhythm' | 'anger';

/** Seconds for the whole course, pumping in one of three ways. */
function run(style: Style): number {
  const { out, back } = legs();
  const dt = 1 / 60;
  let t = 0;
  let v = 0;
  let heat = 0;
  let phase = 0.5;
  let tapT = 0;
  for (const leg of [out, back]) {
    let d = 0;
    let braking = false;
    while (t < 400) {
      const prev = phase;
      phase += strokeRate(v) * dt;
      heat = Math.max(0, heat - HC.cool * dt);
      // out: brake so as to stop at the gate; back: run through it
      if (leg === out && !braking && (v * v) / (2 * HC.brake) >= leg - d) braking = true;
      let tap = false;
      if (!braking) {
        if (style === 'rhythm') tap = Math.floor(prev) !== Math.floor(phase);
        if (style === 'anger') {
          tapT += dt;
          if (tapT >= 0.2) {
            tapT = 0;
            tap = true;
          }
        }
      }
      if (tap) ({ v, heat } = stroke(v, heat, phase));
      v = step(v, heat, phase, !braking, braking, dt);
      d += v * dt;
      t += dt;
      if (leg === out ? braking && v < 0.05 : d >= leg) break;
    }
    // turning her round
    if (leg === out) {
      t += 0.5;
      v = 0;
    }
  }
  return t;
}

describe('handcar: the beam', () => {
  it('has a good stroke at the top of the near handle and nowhere else', () => {
    expect(goodStroke(0)).toBe(true);
    expect(goodStroke(3.96)).toBe(true);
    expect(goodStroke(0.1)).toBe(true);
    expect(goodStroke(0.5)).toBe(false);
    expect(goodStroke(0.25)).toBe(false);
    expect(offBeat(7.9)).toBeCloseTo(0.1, 6);
  });

  it('beats faster the faster she rolls, up to a limit a thumb can keep', () => {
    expect(strokeRate(0)).toBeCloseTo(HC.rateMin, 6);
    expect(strokeRate(8)).toBeGreaterThan(strokeRate(4));
    expect(strokeRate(40)).toBe(HC.rateMax);
    expect(HC.rateMax).toBeLessThanOrEqual(2);
  });

  it('rewards rhythm and punishes anger', () => {
    const good = stroke(5, 0.2, 0.02);
    expect(good.good).toBe(true);
    expect(good.v).toBeGreaterThan(5);
    expect(good.heat).toBeGreaterThan(0.2);
    const bad = stroke(5, 0.6, 0.5);
    expect(bad.good).toBe(false);
    expect(bad.v).toBeLessThan(5);
    expect(bad.heat).toBeLessThan(0.6);
    expect(topSpeed(1)).toBeGreaterThan(topSpeed(0) + 4);
  });

  it('rolls to a stop when left alone, and stops short on the brake', () => {
    let v = 8;
    let d = 0;
    for (let i = 0; i < 60 * 3; i++) {
      v = step(v, 0, 0, false, true, 1 / 60);
      d += v / 60;
    }
    expect(v).toBe(0);
    expect(d).toBeLessThan(6);
    v = 8;
    for (let i = 0; i < 60 * 40; i++) v = step(v, 0, 0, false, false, 1 / 60);
    expect(v).toBe(0);
  });
});

describe('handcar: Pump in Rhythm, on the real line', () => {
  const act = ACTIVITIES.find((a) => a.id === 'act_handcar')!;
  const [bronze, silver, gold] = act.medals as [number, number, number];

  it('gives bronze to steady pumping, but not silver', () => {
    const t = run('steady');
    expect(t).toBeLessThan(bronze - 4);
    expect(t).toBeGreaterThan(silver + 2);
  });

  it('gives gold to perfect rhythm, with a little to spare and no more', () => {
    const t = run('rhythm');
    expect(t).toBeLessThan(gold - 2);
    expect(t).toBeGreaterThan(gold - 14);
  });

  it('is slower in anger than with no taps at all', () => {
    expect(run('anger')).toBeGreaterThan(run('steady') + 5);
  });
});

describe('handcar: the train', () => {
  const L = 1150;
  it('knows the head from the tail, round the join of the loop', () => {
    expect(against(300, 200, 70, L)).toBe('clear');
    expect(against(201, 200, 70, L)).toBe('head');
    expect(against(190, 200, 70, L)).toBe('head');
    expect(against(131, 200, 70, L)).toBe('tail');
    expect(against(127, 200, 70, L)).toBe('clear');
    expect(against(1, 1149.5, 70, L)).toBe('head');
    expect(against(1100, 10, 70, L)).toBe('tail');
  });
});
