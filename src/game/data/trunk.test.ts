import { describe, expect, it } from 'vitest';
import { PlayerState, newGame } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { allItemIds, mustDef } from '.';
import { inTrunk, SHELF_SLOTS, stow, stowable, trunkRoom, TRUNK_SLOTS, unstow } from './trunk';
import { drawStake, stakeDue, wantFlag } from './wants';

const ALL_ITEMS = allItemIds().map(mustDef);
const ordinary = ALL_ITEMS.filter((d) => stowable(d.id));
const rider = (): PlayerState => {
  const st = new PlayerState(newGame());
  st.save.bags.splice(0);
  return st;
};

describe('the trunk in room nine', () => {
  it('keeps a stack through a reload and gives it back whole', () => {
    const st = rider();
    const stack = ordinary.find((d) => d.type === 'item' && d.stack >= 5)!;
    st.giveItem(stack.id, 5);
    expect(stow(st, 0)).toBe(5);
    expect(st.save.bags).toEqual([]);
    const again = new PlayerState(normalizeSave(JSON.parse(JSON.stringify(st.save)))!);
    expect(inTrunk(again)).toEqual([{ id: stack.id, count: 5 }]);
    expect(unstow(again, 0)).toBe(5);
    expect(again.inv.count(stack.id)).toBe(5);
    expect(inTrunk(again)).toEqual([]);
  });
  it('takes nothing that a job asks for', () => {
    const st = rider();
    for (const d of ALL_ITEMS.filter((x) => x.type === 'item' && (x.kind === 'quest' || x.kind === 'collectible'))) {
      expect(stowable(d.id), d.id).toBe(false);
      st.giveItem(d.id, 1);
      expect(stow(st, 0), d.id).toBe(0);
      st.takeItem(d.id, 1);
    }
  });
  it('is full when it is full, grows with the wall, and full bags lose nothing', () => {
    const st = rider();
    const guns = ordinary.filter((d) => d.type === 'weapon');
    const put = (n: number) => {
      let went = 0;
      for (let i = 0; i < n; i++) {
        st.giveItem(guns[i % guns.length]!.id, 1);
        went += stow(st, 0);
        st.save.bags.splice(0);
      }
      return went;
    };
    expect(trunkRoom(st)).toBe(TRUNK_SLOTS);
    expect(put(TRUNK_SLOTS + 3)).toBe(TRUNK_SLOTS);
    st.setFlag(wantFlag('wall'), 1);
    expect(put(SHELF_SLOTS + 3)).toBe(SHELF_SLOTS);
    while (st.giveItem(guns[0]!.id, 1) === 0);
    expect(unstow(st, 0)).toBe(0);
    expect(inTrunk(st)).toHaveLength(TRUNK_SLOTS + SHELF_SLOTS);
  });
});

describe('a tenth of the bank', () => {
  it('pays by the hour ridden, keeps four hours, and once', () => {
    const st = rider();
    expect(stakeDue(st)).toBe(0);
    st.setFlag(wantFlag('stake'), 1);
    st.setFlag('want-stake-paid', 100);
    st.save.playSeconds = 100 + 3600;
    expect(drawStake(st)).toBe(90);
    expect(drawStake(st)).toBe(0);
    st.save.playSeconds += 40 * 3600;
    const had = st.money;
    expect(drawStake(st)).toBe(360);
    expect(st.money).toBe(had + 360);
  });
});
