import { beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { AGAIN, BossAgain, stepBack } from './boss-again';
import type { Game } from './game';

const mob = (id: string) => ({ def: { id, boss: true }, hp: 1000, maxHp: 1000, aggro: true, dead: false });

describe('another try at a great one', () => {
  let m: ReturnType<typeof mob>;
  let st: { dead: boolean; save: { level: number }; bestTonic: () => string | null; giveItem: (id: string, n: number) => number };
  let had = 0;
  let b: BossAgain;
  const begin = (id: string) => {
    had = 0;
    m = mob(id);
    st = { dead: false, save: { level: 12 }, bestTonic: () => (had ? 'x' : null), giveItem: (_, n) => (had += n) };
    b = new BossAgain({ state: st, mobs: { list: [m] } } as unknown as Game);
  };
  const falls = (low: number) => {
    m.hp = low * 1000;
    b.update();
    st.dead = true;
    b.update();
    st.dead = false;
    m.hp = 1000;
    m.aggro = false;
    b.update();
    expect(m.hp).toBe(1000);
    m.aggro = true;
    b.update();
  };
  beforeEach(() => bus.clear());

  for (const id of Object.keys(AGAIN)) {
    it(`${id}: a step back from the furthest, above the turn it leads to, and two bottles`, () => {
      const [far] = AGAIN[id]!.steps;
      begin(id);
      falls(far!.past - 0.05);
      expect(m.hp).toBe(Math.ceil(far!.from * 1000));
      expect(far!.from).toBeGreaterThan(far!.past);
      expect(had).toBe(2);
      // (once: beaten back to the full by leaving, it is whole)
      m.hp = 1000;
      b.update();
      expect(m.hp).toBe(1000);
    });
  }

  it('whoever had it no further than the first of it begins again, and nobody who has not fallen is given anything', () => {
    begin('boss_ma_hobb');
    falls(0.9);
    expect(m.hp).toBe(1000);
    m.hp = 200;
    b.update();
    m.hp = 1000;
    b.update();
    expect(m.hp).toBe(1000);
    expect(had).toBe(0);
    expect(stepBack('boss_ma_hobb', 0.6)?.from).toBeCloseTo(0.74);
    expect(stepBack('boss_ma_hobb', 0.1)?.from).toBeCloseTo(0.48);
  });
});
