import { beforeEach, describe, expect, it } from 'vitest';
import { bus, type GameEvents } from '../../core/events';
import { getGear, getItem } from '../data';
import { BASE_BAG_SLOTS } from './inventory';
import { MAX_LEVEL, playerBaseHp, playerBaseStamina, xpToNext } from './leveling';
import { newGame, PlayerState } from './player-state';

function record<K extends keyof GameEvents>(type: K): GameEvents[K][] {
  const out: GameEvents[K][] = [];
  bus.on(type, (p) => out.push(p));
  return out;
}

beforeEach(() => bus.clear());

describe('new game', () => {
  it('starts a level 1 drifter with a common bowie knife', () => {
    const s = newGame();
    expect(s.level).toBe(1);
    expect(s.equipped.melee).toBe('knife_bowie');
    expect(s.equipped.ranged).toBeNull();
    expect(s.hp).toBe(playerBaseHp(1));
    const p = new PlayerState(s);
    expect(p.weapon('melee')?.rarity).toBe('common');
    expect(p.weapon('melee')?.reqLevel).toBe(1);
    expect(p.hasItem('tonic_small')).toBe(true);
    expect(p.bagCapacity).toBe(BASE_BAG_SLOTS);
  });
});

describe('derived stats', () => {
  it('adds gear and buffs to the level baseline', () => {
    const p = new PlayerState();
    const vest = getGear('coat_homespun_vest')!;
    expect(p.maxHp).toBe(playerBaseHp(1));
    expect(p.maxStamina).toBe(playerBaseStamina(1));
    expect(p.armor).toBeGreaterThanOrEqual(vest.armor!);
    const armor = p.armor;
    p.addBuff('armor', 20, 5, 'test');
    p.addBuff('power', 0.1, 5, 'test');
    expect(p.armor).toBe(armor + 20);
    expect(p.power).toBeCloseTo(0.1);
    p.update(6);
    expect(p.armor).toBe(armor);
    expect(p.power).toBe(0);
  });

  it('applies move and reload modifiers from gear', () => {
    const s = newGame();
    s.level = 12;
    s.equipped.boots = 'boots_vaquera';
    s.equipped.coat = 'coat_brocade_vest';
    const p = new PlayerState(s);
    expect(p.moveSpeed).toBeCloseTo(1.05);
    expect(p.reloadSpeed).toBeCloseTo(1.1);
    expect(p.maxStamina).toBe(playerBaseStamina(12) + 15);
  });
});

describe('xp and levels', () => {
  it('levels up, carries over, full-heals and emits', () => {
    const p = new PlayerState();
    const gained = record('xp:gained');
    const ups = record('player:levelup');
    p.damage(50);
    const need = xpToNext(1) + xpToNext(2);
    expect(p.gainXp(need + 7)).toBe(2);
    expect(p.level).toBe(3);
    expect(p.xp).toBe(7);
    expect(p.hp).toBe(p.maxHp);
    expect(gained).toEqual([{ amount: need + 7, total: 7 }]);
    expect(ups).toEqual([{ level: 2 }, { level: 3 }]);
  });

  it('stops at the cap', () => {
    const p = new PlayerState();
    p.gainXp(10_000_000);
    expect(p.level).toBe(MAX_LEVEL);
    expect(p.xp).toBe(0);
    expect(p.gainXp(500)).toBe(0);
  });
});

describe('money, damage and healing', () => {
  it('never goes broke below zero', () => {
    const p = new PlayerState();
    const ev = record('money:changed');
    expect(p.addMoney(10)).toBe(true);
    expect(p.addMoney(-100)).toBe(false);
    expect(p.money).toBe(15);
    expect(ev).toEqual([{ delta: 10, total: 15 }]);
  });

  it('dies at zero and stays dead until revived', () => {
    const p = new PlayerState();
    const died = record('player:died');
    expect(p.damage(30, 'coyote')).toBe(30);
    expect(p.heal(10)).toBe(10);
    expect(p.damage(1000, 'rustler')).toBe(80);
    expect(p.dead).toBe(true);
    expect(died).toEqual([{ source: 'rustler' }]);
    expect(p.heal(50)).toBe(0);
    expect(p.damage(5)).toBe(0);
    p.revive(0.5);
    expect(p.hp).toBe(50);
  });

  it('spends and regenerates stamina after a pause', () => {
    const p = new PlayerState();
    expect(p.spendStamina(60)).toBe(true);
    expect(p.spendStamina(60)).toBe(false);
    p.update(0.5);
    expect(p.stamina).toBe(40);
    p.update(10);
    expect(p.stamina).toBe(p.maxStamina);
  });
});

describe('items', () => {
  it('uses tonics with a shared cooldown', () => {
    const p = new PlayerState();
    const used = record('item:used');
    const lost = record('item:lost');
    expect(p.useItem('tonic_small')).toEqual({ ok: false, reason: 'full' });
    p.damage(80);
    expect(p.useItem('tonic_small')).toEqual({ ok: true });
    expect(p.hp).toBe(20 + getItem('tonic_small')!.heal!);
    expect(p.useItem('tonic_small')).toEqual({ ok: false, reason: 'cooldown' });
    p.update(getItem('tonic_small')!.cooldown! + 0.1);
    expect(p.useItem('tonic_small')).toEqual({ ok: true });
    expect(used.length).toBe(2);
    expect(lost).toEqual([
      { itemId: 'tonic_small', count: 1 },
      { itemId: 'tonic_small', count: 1 },
    ]);
    expect(p.inv.count('tonic_small')).toBe(1);
  });

  it('heals over time with food', () => {
    const p = new PlayerState();
    p.damage(90);
    expect(p.useItem('jerky').ok).toBe(true);
    const hot = getItem('jerky')!.healOverTime!;
    for (let t = 0; t < hot.seconds + 1; t += 0.1) p.update(0.1);
    expect(p.hp).toBe(10 + hot.amount);
  });

  it('applies snake oil buffs', () => {
    const p = new PlayerState();
    p.giveItem('oil_vigor');
    expect(p.useItem('oil_vigor').ok).toBe(true);
    expect(p.power).toBeCloseTo(getItem('oil_vigor')!.buff!.amount);
  });

  it('saddlebag upgrades add slots', () => {
    const p = new PlayerState();
    p.giveItem('saddlebag_strap');
    expect(p.useItem('saddlebag_strap').ok).toBe(true);
    expect(p.bagCapacity).toBe(BASE_BAG_SLOTS + 4);
    expect(p.inv.capacity).toBe(BASE_BAG_SLOTS + 4);
    expect(p.inv.count('saddlebag_strap')).toBe(0);
  });

  it('give and take emit bus events', () => {
    const p = new PlayerState();
    const gained = record('item:gained');
    expect(p.giveItem('coyote_pelt', 3)).toBe(0);
    expect(p.takeItem('coyote_pelt', 5)).toBe(false);
    expect(p.takeItem('coyote_pelt', 2)).toBe(true);
    expect(gained).toEqual([{ itemId: 'coyote_pelt', count: 3 }]);
  });

  it('picks the strongest tonic', () => {
    const p = new PlayerState();
    p.giveItem('tonic_strong');
    expect(p.bestTonic()).toBe('tonic_strong');
  });

  it('equips through the state and emits', () => {
    const p = new PlayerState();
    const ev = record('item:equipped');
    p.giveItem('rev_navy');
    expect(p.equip('rev_navy')).toEqual({ ok: false, reason: 'level' });
    p.gainXp(xpToNext(1));
    expect(p.equip('rev_navy').ok).toBe(true);
    expect(ev).toEqual([{ itemId: 'rev_navy', slot: 'ranged' }]);
  });
});

describe('flags and bests', () => {
  it('keeps flags and personal bests', () => {
    const p = new PlayerState();
    p.setFlag('met_larkin', 1);
    expect(p.getFlag('met_larkin')).toBe(1);
    expect(p.setBest('act_bottles', 10)).toBe(true);
    expect(p.setBest('act_bottles', 8)).toBe(false);
    expect(p.setBest('act_horse_race', 62.5, false)).toBe(true);
    expect(p.setBest('act_horse_race', 58.1, false)).toBe(true);
    expect(p.best('act_horse_race')).toBe(58.1);
  });
});
