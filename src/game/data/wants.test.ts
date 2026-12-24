import { afterEach, describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { PAYROLL } from '../extras/payroll';
import { PlayerState } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { getDef } from './index';
import { LADDER, PAYROLL_THRICE, purse } from './purse';
import { QUESTS } from './quests';
import { buyWant, coatOn, getWant, hangCoat, hasWant, LONG_COAT, rungs, seenOn, saveFor, saving, shown, WANTS, whyNot } from './wants';

afterEach(() => bus.clear());

/** A save with the first `n` main quests handed in. */
function after(n: number, money = 0): PlayerState {
  const st = new PlayerState();
  for (let i = 1; i <= n; i++) st.save.quests[`mq${String(i).padStart(2, '0')}`] = { state: 'done', objective: 0, count: 0 };
  st.save.money = money;
  return st;
}

describe('the ladder', () => {
  it('has twenty things on it, each with its words', () => {
    expect(WANTS).toHaveLength(20);
    expect(new Set(WANTS.map((x) => x.id)).size).toBe(20);
    for (const x of WANTS) {
      expect(x.price, x.id).toBeGreaterThan(0);
      // (a row of the phone's list, and the line under it)
      expect(x.name.length, x.id).toBeLessThanOrEqual(30);
      expect(x.note.length, x.id).toBeLessThanOrEqual(100);
      if (x.needs) expect(getWant(x.needs), x.id).toBeDefined();
    }
  });

  it.each(['road', 'most'] as const)('keeps the next thing in sight but not in hand, from quest 3 to the end (%s)', (way) => {
    const rows = purse(way, LADDER).filter((r) => r.id >= 'mq03' || r.id === 'after');
    for (const r of rows) {
      expect(r.next, `${r.id}: nothing left to want`).toBeDefined();
      expect(r.short, r.id).toBeGreaterThan(0);
      expect(r.short, r.id).toBeLessThan(3.5);
    }
    const mid = rows.map((r) => r.short).sort((a, b) => a - b)[rows.length >> 1]!;
    expect(mid).toBeLessThan(2);
  });

  it('takes up the money that used to pile up', () => {
    const last = (l: typeof LADDER) => purse('most', l).at(-1)!.left;
    expect(last(LADDER)).toBeLessThan(last([]) / 4);
  });

  it('counts the payroll at what it pays', () => {
    expect(PAYROLL.reduce((n, p) => n + p.pay, 0)).toBe(PAYROLL_THRICE);
  });

  it('is nothing to fight with, and no quest asks for any of it', () => {
    const asked = JSON.stringify(QUESTS);
    for (const x of WANTS) {
      expect(getDef(x.id), x.id).toBeUndefined();
      expect(asked).not.toContain(`want:${x.id}`);
    }
  });
});

describe('buying', () => {
  it('is paid once, and is there after a reload', () => {
    const st = after(1, 40);
    expect(buyWant(st, 'cup')).toBe(true);
    expect(st.money).toBe(25);
    expect(buyWant(st, 'cup')).toBe(false);
    expect(st.money).toBe(25);
    const again = new PlayerState(normalizeSave(JSON.parse(JSON.stringify(st.save))));
    expect(hasWant(again, 'cup')).toBe(true);
  });

  it('never takes money it does not sell for', () => {
    const st = after(1, 500);
    // (the bell is on the wall before there is a mare to hang it on)
    expect(shown(st, getWant('bell')!)).toBe(true);
    expect(whyNot(st, getWant('bell')!)).toBe('First get a horse');
    expect(buyWant(st, 'bell')).toBe(false);
    expect(buyWant(st, 'piano')).toBe(false);
    for (const x of WANTS.filter((x) => x.soon)) expect(buyWant(after(13, 99999), x.id), x.id).toBe(false);
    expect(st.money).toBe(500);
    const poor = after(3, getWant('bell')!.price - 1);
    expect(whyNot(poor, getWant('bell')!)).toBe('$1 short');
    expect(buyWant(poor, 'bell')).toBe(false);
  });

  it('keeps the name cut in the gun', () => {
    const st = after(3, getWant('gun')!.price);
    expect(buyWant(st, 'gun', '')).toBe(false);
    expect(buyWant(st, 'gun', 'rev_navy:0')).toBe(true);
    expect(st.save.flags['want:gun']).toBe('rev_navy:0');
  });
});

describe('saving for one thing', () => {
  it('is one of what is on show, and goes when it is bought', () => {
    const st = after(3, 100);
    expect(saving(st)).toBeUndefined();
    saveFor(st, 'piano');
    expect(saving(st)).toBeUndefined();
    saveFor(st, 'longcoat');
    expect(saving(st)?.price).toBe(getWant('longcoat')!.price);
    saveFor(st, 'bell');
    expect(saving(st)?.id).toBe('bell');
    expect(buyWant(st, 'bell')).toBe(true);
    expect(saving(st)).toBeUndefined();
    saveFor(st, 'longcoat');
    saveFor(st, 'longcoat');
    expect(saving(st)).toBeUndefined();
  });

  it('lists the railway car by its next stage', () => {
    const st = after(13);
    expect(rungs(st).some((r) => r.id === 'car')).toBe(false);
    st.setFlag('train_owned', 1);
    expect(rungs(st).find((r) => r.id === 'car')?.price).toBe(250);
    st.setFlag('rail:car', 4);
    expect(rungs(st).some((r) => r.id === 'car')).toBe(false);
  });
});

describe('the long coat', () => {
  it('is seen over whatever is worn, comes off, and leaves what is worn alone', () => {
    const st = after(2, getWant('longcoat')!.price);
    st.save.equipped.coat = 'coat_serape';
    expect(seenOn(st.save).coat).toBe('coat_serape');
    hangCoat(st);
    expect(coatOn(st.save.flags)).toBe(false);
    const armor = st.armor;
    expect(buyWant(st, 'longcoat')).toBe(true);
    expect(seenOn(st.save).coat).toBe(LONG_COAT);
    expect(st.save.equipped.coat).toBe('coat_serape');
    expect(st.armor).toBe(armor);
    hangCoat(st);
    expect(seenOn(st.save).coat).toBe('coat_serape');
    expect(hasWant(st, 'longcoat')).toBe(true);
  });
});
