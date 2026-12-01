import { describe, expect, it } from 'vitest';
import { GAIT_BANDS, Stride, gaitAt, strideLength } from './gait';

const WALK = 1.9;
const TROT = 4.6;
const CANTER = 8.6;
const GALLOP = 13;

/** The order the hooves land in over `seconds` at a speed, and when (in strides). */
function beats(speed: number, seconds: number, hz = 240): { hoof: number; at: number }[] {
  const st = new Stride();
  st.set(0, speed);
  const out: { hoof: number; at: number }[] = [];
  for (let t = 0; t < seconds; t += 1 / hz) {
    st.step(1 / hz, speed);
    for (let i = 0; i < 4; i++) if (st.struck & (1 << i)) out.push({ hoof: i, at: st.clock });
  }
  return out;
}

/** How many hooves are down at a point in the stride. */
function down(speed: number, clock: number): number {
  const st = new Stride();
  st.set(clock, speed);
  let n = 0;
  for (let i = 0; i < 4; i++) if (st.cycle(i) < st.gait.duty) n++;
  return n;
}

describe('gaits', () => {
  it('each named speed is one clean gait', () => {
    expect(gaitAt(WALK).mix).toEqual([1, 0, 0, 0]);
    expect(gaitAt(TROT).mix).toEqual([0, 1, 0, 0]);
    expect(gaitAt(CANTER).mix).toEqual([0, 0, 1, 0]);
    expect(gaitAt(GALLOP).mix).toEqual([0, 0, 0, 1]);
  });

  it('the mix always sums to one, through every change of gait', () => {
    for (let s = 0; s < 16; s += 0.1) {
      const m = gaitAt(s).mix;
      expect(m[0] + m[1] + m[2] + m[3]).toBeCloseTo(1, 6);
      for (const w of m) expect(w).toBeGreaterThanOrEqual(0);
    }
  });

  it('strides lengthen with speed and the beat quickens', () => {
    let last = 0;
    let lastHz = 0;
    for (const s of [WALK, TROT, CANTER, GALLOP]) {
      const len = strideLength(s);
      expect(len).toBeGreaterThan(last);
      expect(s / len).toBeGreaterThan(lastHz);
      last = len;
      lastHz = s / len;
    }
    // a gallop is two to three strides a second, not a sewing machine
    expect(GALLOP / strideLength(GALLOP)).toBeLessThan(3);
  });

  it('a walk is four even beats: each hind, then the fore on its own side', () => {
    const b = beats(WALK, 6).map((x) => x.hoof);
    const i = b.indexOf(2);
    expect(b.slice(i, i + 4)).toEqual([2, 0, 3, 1]);
    // and never fewer than two feet on the ground
    for (let c = 0; c < 1; c += 0.01) expect(down(WALK, c)).toBeGreaterThanOrEqual(2);
  });

  it('a trot strikes in diagonal pairs, with air between them', () => {
    // near fore (bit 1) with off hind (8), off fore (2) with near hind (4)
    const st = new Stride();
    st.set(0, TROT);
    let pairs = 0;
    let singles = 0;
    for (let t = 0; t < 3; t += 1 / 240) {
      st.step(1 / 240, TROT);
      if (st.struck === 9 || st.struck === 6) pairs++;
      else if (st.struck) singles++;
    }
    expect(pairs).toBeGreaterThan(4);
    expect(singles).toBe(0);
    let air = 0;
    for (let k = 0; k < 100; k++) if (down(TROT, k / 100) === 0) air++;
    expect(air).toBeGreaterThan(4);
  });

  it('a gallop is four beats and then a moment with every hoof off the ground', () => {
    // off hind, near hind, off fore, near fore
    const b = beats(GALLOP, 3).map((x) => x.hoof);
    const i = b.indexOf(3);
    expect(b.slice(i, i + 4)).toEqual([3, 2, 1, 0]);
    let air = 0;
    for (let k = 0; k < 100; k++) if (down(GALLOP, k / 100) === 0) air++;
    expect(air).toBeGreaterThan(15);
    expect(air).toBeLessThan(45);
  });

  it('every hoof lands once a stride at every gait', () => {
    for (const s of [WALK, TROT, CANTER, GALLOP]) {
      const b = beats(s, 5);
      const strides = b[b.length - 1]!.at - b[0]!.at;
      for (let i = 0; i < 4; i++) {
        const n = b.filter((x) => x.hoof === i).length;
        expect(Math.abs(n - strides)).toBeLessThanOrEqual(1.5);
      }
    }
  });

  it('stands silent', () => {
    expect(beats(0, 2)).toEqual([]);
  });

  it('no hoof skips or doubles a beat while the gait changes', () => {
    // run up through every gait and back down: each hoof's landings stay about a stride apart
    const st = new Stride();
    const last = [NaN, NaN, NaN, NaN];
    let worst = 0;
    let least = Infinity;
    for (let t = 0; t < 24; t += 1 / 120) {
      const speed = t < 12 ? 1 + t * 1.1 : 1 + (24 - t) * 1.1;
      st.step(1 / 120, speed);
      for (let i = 0; i < 4; i++) {
        if (!(st.struck & (1 << i))) continue;
        if (last[i] === last[i]) {
          worst = Math.max(worst, st.clock - last[i]!);
          least = Math.min(least, st.clock - last[i]!);
        }
        last[i] = st.clock;
      }
    }
    expect(worst).toBeLessThan(1.5);
    expect(least).toBeGreaterThan(0.7);
  });

  it('after a change of gait the hooves settle back onto the beat', () => {
    const st = new Stride();
    st.set(0, WALK);
    for (let t = 0; t < 4; t += 1 / 120) st.step(1 / 120, GALLOP);
    for (let i = 0; i < 4; i++) {
      let e = st.clock - st.gait.offs[i]! - st.hoof[i]!;
      e -= Math.round(e);
      expect(Math.abs(e)).toBeLessThan(0.02);
    }
  });

  it('the bands are in order and clear of the named speeds', () => {
    expect(GAIT_BANDS.walkTrot[0]).toBeGreaterThan(WALK);
    expect(GAIT_BANDS.walkTrot[1]).toBeLessThan(TROT);
    expect(GAIT_BANDS.trotCanter[0]).toBeGreaterThan(TROT);
    expect(GAIT_BANDS.trotCanter[1]).toBeLessThan(CANTER);
    expect(GAIT_BANDS.canterGallop[0]).toBeGreaterThan(CANTER);
    expect(GAIT_BANDS.canterGallop[1]).toBeLessThan(GALLOP);
  });
});
