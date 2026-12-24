import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import type { SaveData } from '../defs';
import { PlayerState } from '../rules/player-state';
import { buy, shopStock } from '../rules/shop';
import { against, atFitchs, fullWord, inOrder, nextBag } from './counter';
import { getWeapon, SHOPS } from './index';
import { purse } from './purse';
import { rungs, saveFor, saving } from './wants';

/** The drifters of the whole runs, as they were after quests 5, 8, 10 and 13. */
const run = (quest: string): PlayerState => new PlayerState(JSON.parse(readFileSync(`docs/v3/checks/saves/quest-${quest}.json`, 'utf8')) as SaveData);

beforeEach(() => bus.clear?.());

describe("under Fitch's glass", () => {
  it.each(['05', '08', '10', '13'])('there is something better than the gun in hand and not to be had today (run %s)', (quest) => {
    const st = run(quest);
    const glass = atFitchs(st);
    expect(glass.length).toBeGreaterThan(0);
    for (const l of glass) {
      expect(against(st, l.id)!, l.id).toBeGreaterThan(1);
      expect(l.locked || l.price > st.money, l.id).toBe(true);
    }
  });

  it('there always is, for one who does the road and buys the best they can', () => {
    for (const r of purse('road').filter((x) => x.level >= 2 && x.level < 19)) {
      const st = new PlayerState();
      Object.assign(st.save, { level: r.level, money: Math.max(0, r.left) });
      const best = (slot: 'melee' | 'ranged'): string | null => {
        const can = SHOPS.flatMap((s) => s.stock).filter((l) => l.level <= r.level).map((l) => getWeapon(l.id)).filter((w) => w?.slot === slot && w.price > 0 && w.price <= r.gear + r.left);
        st.save.equipped[slot] = null;
        return can.sort((a, b) => b!.reqLevel - a!.reqLevel || b!.price - a!.price)[0]?.id ?? null;
      };
      Object.assign(st.save.equipped, { melee: best('melee'), ranged: best('ranged'), ranged2: null });
      expect(atFitchs(st).length, `${r.id}, level ${r.level}, $${r.left}`).toBeGreaterThan(0);
    }
  });

  it('is read first, and what is worse than the gun in hand last', () => {
    const st = run('10');
    const { glass, rest } = inOrder(st, shopStock('shop_gunsmith', st.level, true, 4, st.save.flags));
    expect(glass.length).toBeGreaterThan(0);
    const better = rest.map((l) => (against(st, l.id) ?? 1) >= 1);
    expect(better.indexOf(false)).toBeGreaterThan(0);
    expect(better.lastIndexOf(true)).toBeLessThan(better.indexOf(false));
  });

  it('can be saved for, stays on the list when it can be paid, and leaves it when it is bought', () => {
    const st = run('10');
    st.save.money = 500;
    const gun = atFitchs(st).find((l) => !l.locked)!;
    saveFor(st, `item:${gun.id}`);
    expect(saving(st)?.price).toBe(gun.price);
    st.save.money = gun.price;
    expect(saving(st)?.price).toBe(gun.price);
    st.inv.capacity = 99;
    expect(buy(st, 'shop_gunsmith', gun.id).ok).toBe(true);
    expect(saving(st)).toBeUndefined();
    expect(rungs(st).some((r) => r.id === `item:${gun.id}`)).toBe(false);
  });
});

describe('the bags', () => {
  it.each(['05', '08', '10', '13'])('are not full of trinkets: a third of them is free after quest %s', (quest) => {
    const st = run(quest);
    expect(st.inv.used / st.inv.capacity).toBeLessThan(0.67);
  });

  it('a bigger one is bought with full bags, is on the saddle at once, and is sold once', () => {
    const st = run('10');
    st.save.money = 5000;
    st.inv.capacity = st.inv.used;
    const had = st.bagCapacity;
    const bag = nextBag(st)!;
    expect(fullWord(st)).toContain(bag.name);
    expect(rungs(st).some((r) => r.id === `item:${bag.id}`)).toBe(true);
    expect(buy(st, 'shop_stable', bag.id).ok).toBe(true);
    expect(st.inv.count(bag.id)).toBe(0);
    expect(st.bagCapacity).toBe(had + bag.slots);
    expect(buy(st, 'shop_stable', bag.id)).toEqual({ ok: false, reason: 'not-stocked' });
    expect(shopStock('shop_stable', st.level, true, 4, st.save.flags).some((l) => l.id === bag.id)).toBe(false);
    expect(nextBag(st)!.id).not.toBe(bag.id);
  });

  it('there are four of them, each dearer than the last, and then no more', () => {
    const st = run('13');
    st.save.money = 9000;
    const paid: number[] = [];
    for (let b = nextBag(st); b; b = nextBag(st)) {
      paid.push(b.price);
      expect(buy(st, 'shop_stable', b.id).ok, b.id).toBe(true);
    }
    expect(paid).toHaveLength(4);
    expect(paid).toEqual([...paid].sort((a, b) => a - b));
    expect(fullWord(st)).toBe('Saddlebags full');
  });
});
