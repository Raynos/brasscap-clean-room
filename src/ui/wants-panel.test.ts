import { afterEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../core/events';
import { getWant, hasWant, saving, shown, WANTS } from '../game/data/wants';
import { PlayerState } from '../game/rules/player-state';
import { WantsPanel } from './wants-panel';

vi.mock('./wants.css', () => ({}));
afterEach(() => bus.clear());

function panel(quests: number, money: number) {
  const state = new PlayerState();
  for (let i = 1; i <= quests; i++) state.save.quests[`mq${String(i).padStart(2, '0')}`] = { state: 'done', objective: 0, count: 0 };
  state.save.money = money;
  const said: string[] = [];
  const asked: (() => void)[] = [];
  const p = new WantsPanel({ state, play: () => {}, flash: (t) => said.push(t), confirm: (_t, _x, _ok, fn) => asked.push(fn), render: () => {}, clear: () => {}, save: () => {} });
  return { state, p, said, asked };
}

describe('the shelves and the Journal', () => {
  it('asks before it takes the money, and says what was got', () => {
    const { state, p, said, asked } = panel(1, 20);
    p.act('want-buy', 'cup');
    expect(state.money).toBe(20);
    asked[0]!();
    expect(state.money).toBe(5);
    expect(said).toEqual([getWant('cup')!.got]);
    // (pressed twice in a hurry, it is paid once)
    asked[0]!();
    expect(state.money).toBe(5);
    expect(p.shelf('shop_saloon', null)).toBeNull();
  });

  it('shows what is too dear, says how much is short, and lets it be saved for', () => {
    const { state, p } = panel(3, 30);
    const page = p.shelf('shop_stable', 'want:bell')!;
    expect(page.foot).toContain('disabled');
    expect(page.foot).toContain('$60 short');
    p.act('want-save', 'bell');
    expect(saving(state)?.id).toBe('bell');
    expect(p.journal(null, true).key).toBe('want:bell');
    expect(p.journal(null, false).key).toBe('');
  });

  it('keeps the gun\'s plate: moved to another gun for nothing', () => {
    const { state, p, asked } = panel(3, getWant('gun')!.price);
    state.save.equipped.ranged = 'rev_navy';
    p.act('want-name', '2');
    p.act('want-buy', 'gun');
    asked[0]!();
    expect(state.save.flags['want:gun']).toBe('rev_navy:2');
    state.save.equipped.ranged = 'lever_brass';
    expect(p.shelf('shop_gunsmith', 'want:gun')!.foot).not.toContain('disabled');
    p.act('want-buy', 'gun');
    expect(state.save.flags['want:gun']).toBe('lever_brass:2');
    expect(state.money).toBe(0);
    state.save.equipped.ranged = null;
    expect(p.shelf('shop_gunsmith', 'want:gun')!.foot).toContain('No gun in hand');
  });

  it('does not say a gun can be paid for before its level', () => {
    const { state, p } = panel(10, 99999);
    state.save.level = 15;
    p.act('want-save', 'item:coach_howdah');
    expect(saving(state)?.id).toBe('item:coach_howdah');
    expect(p.journal('want:item:coach_howdah', true).detail).toContain('yours to buy at level 16');
    expect(p.journal('want:item:coach_howdah', true).detail).not.toContain('you can pay for it');
  });

  it('puts nothing on show that is not in the world yet', () => {
    const { p, state } = panel(13, 99999);
    expect(p.posters()).toBe('');
    state.setFlag('train_owned', 1);
    expect(p.posters()).toContain('want-buy" data-arg="whistle"');
    const page = p.journal(null, true);
    for (const x of WANTS) expect(page.list.includes(`want:${x.id}"`), x.id).toBe(shown(state, x) && !hasWant(state, x.id));
  });
});
