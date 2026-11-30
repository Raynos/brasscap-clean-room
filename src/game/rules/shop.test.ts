import { beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { getWeapon } from '../data';
import { PlayerState } from './player-state';
import { buy, sell, sellValue, shopStock } from './shop';

beforeEach(() => bus.clear());

describe('shop', () => {
  it('gates stock by level', () => {
    const at1 = shopStock('shop_gunsmith', 1).map((l) => l.id);
    expect(at1).toContain('knife_bowie');
    expect(at1).not.toContain('rev_navy');
    expect(shopStock('shop_gunsmith', 2).map((l) => l.id)).toContain('rev_navy');
    const locked = shopStock('shop_gunsmith', 1, true).find((l) => l.id === 'rev_navy');
    expect(locked?.locked).toBe(true);
    expect(shopStock('no_shop', 5)).toEqual([]);
  });

  it('buys with money and bag space', () => {
    const p = new PlayerState();
    expect(buy(p, 'shop_gunsmith', 'rev_navy')).toEqual({ ok: false, reason: 'locked' });
    p.save.level = 2;
    expect(buy(p, 'shop_gunsmith', 'rev_navy')).toEqual({ ok: false, reason: 'money' });
    const price = getWeapon('rev_navy')!.price;
    p.addMoney(price);
    const before = p.money;
    expect(buy(p, 'shop_gunsmith', 'rev_navy')).toEqual({ ok: true, money: -price });
    expect(p.money).toBe(before - price);
    expect(p.inv.count('rev_navy')).toBe(1);
    expect(buy(p, 'shop_gunsmith', 'jerky')).toEqual({ ok: false, reason: 'not-stocked' });
  });

  it('refuses when the bags are full', () => {
    const p = new PlayerState();
    p.addMoney(1000);
    p.inv.capacity = p.inv.used;
    expect(buy(p, 'shop_general', 'coffee', 20)).toEqual({ ok: false, reason: 'bags-full' });
  });

  it('sells junk and gear, never quest items', () => {
    const p = new PlayerState();
    p.giveItem('coyote_pelt', 3);
    const m = p.money;
    expect(sell(p, 'coyote_pelt', 3)).toEqual({ ok: true, money: 3 * sellValue('coyote_pelt') });
    expect(p.money).toBe(m + 3 * sellValue('coyote_pelt'));
    p.giveItem('deacons_ledger');
    expect(sell(p, 'deacons_ledger')).toEqual({ ok: false, reason: 'unsellable' });
    expect(sell(p, 'rev_navy')).toEqual({ ok: false, reason: 'not-owned' });
    expect(sellValue('rev_navy')).toBe(Math.floor(getWeapon('rev_navy')!.price / 4));
    expect(sellValue('rev_ash_and_ember')).toBeGreaterThan(sellValue('rev_navy'));
  });
});
