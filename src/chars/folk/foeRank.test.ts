import { describe, expect, it } from 'vitest';
import { FIGHT, share, type Rank, type Seat } from './foeRank';

/** the dearest foe there is (a gunhand and his revolver), and a cheap one */
const DEAR = [1430, 2190, 5740, 9690] as const;
const CHEAP = [1240, 1940, 4040, 6850] as const;
const at = (d: number, cost: readonly number[] = DEAR, level: Rank = 1, fills = false): Seat => ({ d, fills, level, cost: [...cost] as Seat['cost'], to: 1 });
const given = (seats: Seat[]) => [...seats].sort((a, b) => a.d - b.d).map((s) => s.to);
const shared = (seats: Seat[]) => (share(seats), given(seats));

describe('who of a fight is drawn how well', () => {
  it('keeps any fight of eight to the purse, wherever they stand', () => {
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4000; i++) {
      const seats = Array.from({ length: 8 }, () => at(2 + r() * 28, r() < 0.5 ? DEAR : CHEAP, Math.floor(r() * 4) as Rank));
      const cost = share(seats);
      expect(cost).toBe(seats.reduce((n, s) => n + s.cost[s.to], 0));
      expect(cost).toBeLessThanOrEqual(FIGHT);
      expect(seats[0]!.d > 9 || seats[0]!.to === 3, `the nearest, at ${seats[0]!.d}`).toBe(true);
    }
  });

  it('draws a small fight as it was: three whole, the next half, the rest plain', () => {
    expect(shared([at(3, CHEAP), at(4, CHEAP), at(5, CHEAP), at(6, CHEAP), at(12, CHEAP)])).toEqual([3, 3, 3, 2, 1]);
    expect(shared([at(4), at(5)])).toEqual([3, 3]);
    expect(shared([at(10), at(12), at(20)])).toEqual([1, 1, 0]);
  });

  it('gives the two nearest their whole bodies at the cost of the furthest', () => {
    const got = shared([at(3), at(4), at(10), at(11), at(12), at(13), at(14), at(15)]);
    expect(got.slice(0, 2)).toEqual([3, 3]);
    expect(got.at(-1)).toBe(0);
  });

  it('never thins whoever fills the lens', () => {
    const seats = Array.from({ length: 8 }, (_, i) => at(1.5 + i * 0.1, DEAR, 3, i < 3));
    share(seats);
    expect(given(seats)).toEqual([3, 3, 3, 1, 1, 1, 1, 1]);
  });

  it('does not swap two who stand level', () => {
    const crowd = () => Array.from({ length: 6 }, () => at(8));
    const a = at(5), b = at(5.1);
    share([a, b, ...crowd()]);
    expect([a.to, b.to]).toEqual([3, 2]);
    for (let i = 0; i < 20; i++) {
      a.level = a.to;
      b.level = b.to;
      a.d = 5 + (i % 2) * 0.2;
      share([a, b, ...crowd()]);
      expect([a.to, b.to]).toEqual([3, 2]);
    }
  });
});
