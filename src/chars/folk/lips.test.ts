import { describe, expect, it } from 'vitest';
import { spoken } from './face';
import { aloud, lips, mouth } from './lips';

const at = (l: ReturnType<typeof mouth>, t: number) => {
  const o: Record<string, number> = {};
  spoken(l, t, o);
  return o;
};

describe('a mouth made from words', () => {
  const text = "You'll be the one with the hole in the hat. Come in, before Pratt sells you a bag.";
  const line = mouth(text, 5);

  it('takes as long as the line does, in order, and ends shut', () => {
    const t = line.keys.map((k) => k[0]!);
    for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]!);
    expect(t[t.length - 1]).toBeCloseTo(5, 1);
    expect(line.keys[line.keys.length - 1]!.slice(1).every((v) => v === 0)).toBe(true);
  });

  it('says "Here." with a small mouth and no pout: sixty people do, close by', () => {
    const here = mouth('Here.', 0.8);
    for (let t = 0; t < 0.8; t += 0.01) {
      const o = at(here, t);
      expect((o.pucker ?? 0) + (o.funnel ?? 0)).toBe(0);
      expect(o.jaw ?? 0).toBeLessThan(0.31);
    }
    expect(at(here, 0.35).jaw).toBeGreaterThan(0.2);
    // (that word and no other)
    expect(mouth('There.', 0.8).keys.some((k) => k[1 + mouth('There.').moves.indexOf('pucker')]! > 0)).toBe(true);
  });

  it('opens and shuts many times, and shuts its lips for a b, an m and a p', () => {
    let opens = 0;
    let was = 0;
    let shut = 0;
    for (let t = 0; t < 5; t += 0.01) {
      const o = at(line, t);
      const jaw = o.jaw ?? 0;
      if (jaw > 0.35 && was <= 0.35) opens++;
      was = jaw;
      if ((o.close ?? 0) > 0.6) shut++;
    }
    expect(opens).toBeGreaterThan(8);
    expect(shut).toBeGreaterThan(8);
  });

  it('is still at the full stop', () => {
    // the longest time with the mouth shut inside the line
    let most = 0;
    let run = 0;
    for (let t = 0.3; t < 4.6; t += 0.01) {
      run = (at(line, t).jaw ?? 0) < 0.05 ? run + 0.01 : 0;
      most = Math.max(most, run);
    }
    expect(most).toBeGreaterThan(0.12);
  });

  it('copes with nothing, and with numbers', () => {
    expect(mouth('…').keys.length).toBeGreaterThanOrEqual(2);
    expect(mouth('40').keys.length).toBeGreaterThanOrEqual(2);
  });

  it('tells who speaks, and hushes', () => {
    const n = lips.n;
    aloud('amos', 'Coffee?', 1);
    expect(lips).toMatchObject({ who: 'amos', n: n + 1 });
    expect(lips.line).not.toBeNull();
    aloud(null);
    expect(lips).toMatchObject({ who: '', line: null, n: n + 2 });
  });
});
