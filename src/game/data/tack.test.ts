import { beforeEach, describe, expect, it } from 'vitest';
import { STEED, STEEDS } from '../../chars/steed';
import { mareMesh } from '../../chars/mareMesh';
import { newGame, PlayerState } from '../rules/player-state';
import { buy, shopStock } from '../rules/shop';
import { getItem } from './items';
import { TACK, TACK_FLAG, tackOf } from './tack';

const done = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { state: 'done', objective: 0, count: 0 }]));

describe("what the mare can wear, at Reed's", () => {
  let p: PlayerState;
  beforeEach(() => {
    p = new PlayerState(newGame());
    p.save.level = 20;
    p.save.money = 50_000;
  });

  it('is on the rail once the town has come so far, and not before', () => {
    for (const t of TACK) {
      const [before, after] = [t.stage - 1, t.stage].map((stage) => shopStock('shop_stable', 20, true, stage as 1 | 2 | 3 | 4).find((l) => l.id === t.id)!);
      expect(before!.locked).toBe(true);
      expect(before!.wait).toBeTruthy();
      expect(after!.locked).toBe(false);
      expect(after!.price).toBeGreaterThan(500);
    }
    expect(buy(p, 'shop_stable', 'tack_red')).toEqual({ ok: false, reason: 'locked' });
    p.save.quests = done('mq05') as never;
    expect(buy(p, 'shop_stable', 'tack_red').ok).toBe(true);
    expect(buy(p, 'shop_stable', 'tack_line')).toEqual({ ok: false, reason: 'locked' });
  });

  it('is fitted by using it, and what was on her comes back', () => {
    const [a, b] = [TACK[0]!.id, TACK[1]!.id];
    p.giveItem(a, 1);
    p.giveItem(b, 1);
    expect(p.useItem(a).ok).toBe(true);
    expect(p.save.flags[TACK_FLAG]).toBe(a);
    expect(p.inv.has(a)).toBe(false);
    expect(p.useItem(b).ok).toBe(true);
    expect(tackOf(p.save.flags[TACK_FLAG])?.id).toBe(b);
    expect(p.inv.has(a)).toBe(true);
    expect(p.inv.has(b)).toBe(false);
  });

  it('gives nothing but looks', () => {
    for (const t of TACK) expect(getItem(t.id)).toMatchObject({ kind: 'consumable', value: 0 });
    for (const t of TACK) for (const k of ['heal', 'healOverTime', 'stamina', 'buff'] as const) expect(getItem(t.id)![k]).toBeUndefined();
  });

  it('is laid on the same points of her, in other colours', () => {
    for (const level of [0, 1, 2] as const) {
      const own = mareMesh(STEEDS.horse_bay!, level, STEED.stirrup).geometry({ skinned: true });
      for (const t of TACK) {
        const geo = mareMesh({ ...STEEDS.horse_bay!, tack: { ...t.tack, bought: true } }, level, STEED.stirrup).geometry({ skinned: true });
        expect(geo.getAttribute('position').count).toBe(own.getAttribute('position').count);
        expect([...geo.getAttribute('position').array]).toEqual([...own.getAttribute('position').array]);
        expect([...geo.getAttribute('color').array]).not.toEqual([...own.getAttribute('color').array]);
      }
    }
  });
});
