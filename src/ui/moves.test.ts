import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game } from '../game/game';
import { input, type Action } from '../input';
import { MoveBar } from './moves';
import { LINGER } from './quiet-logic';

const DT = 1 / 60;
/** An element, as far as the bar asks for one. */
const box = (...cls: string[]) => {
  const set = new Set(cls);
  return {
    dataset: {} as Record<string, string>,
    addEventListener: () => {},
    classList: { contains: (c: string) => set.has(c), toggle: (c: string, on: boolean) => (on ? set.add(c) : set.delete(c)) },
  };
};

describe('the bar in play', () => {
  const heard: Record<string, (e: unknown) => void> = {};
  let g: { state: { hp: number; xp: number; save: { flags: Record<string, number>; quests: Record<string, { state: string }> } }; mobs: { inCombat: number; noticing: number }; combat: { stance: string }; cam: { fpTarget: number } };
  let bar: MoveBar, actions: ReturnType<typeof box>, menu: ReturnType<typeof box>, xp: ReturnType<typeof box>;
  /** Seconds of play; `each` is done with every frame's input. */
  const run = (secs: number, each?: () => void) => {
    for (let t = 0; t < secs; t += DT) {
      each?.();
      input.beginFrame(DT);
      bar.update(DT, g as unknown as Game, true);
      input.endFrame();
    }
  };
  const tap = (a: Action) => (input.inject.tap(a), run(DT));

  beforeEach(() => {
    vi.stubGlobal('addEventListener', (k: string, f: (e: unknown) => void) => (heard[k] = f));
    vi.stubGlobal('innerWidth', 1728);
    vi.stubGlobal('innerHeight', 998);
    g = { state: { hp: 100, xp: 5, save: { flags: {}, quests: { mq01: { state: 'done' } } } }, mobs: { inCombat: 0, noticing: 0 }, combat: { stance: 'melee' }, cam: { fpTarget: 0 } };
    [actions, menu, xp] = [box(), box(), box()];
    const btns = new Map([['attack', box('only-tp')], ['fire', box('only-fp')], ['dodge', box()], ['jump', box()], ['swap', box()], ['mount', box('hide')]]);
    bar = new MoveBar(...([actions, menu, xp, btns, () => 1] as unknown as ConstructorParameters<typeof MoveBar>));
    run(LINGER + 0.5);
  });
  afterEach(() => {
    input.inject.move(0, 0);
    vi.unstubAllGlobals();
  });

  it('walks and looks about for a minute without one square on the glass (judge, release 2, U3)', () => {
    let seen = 0;
    run(60, () => {
      input.inject.move(0.3, 1);
      input.inject.look(0.01, 0);
      if (bar.shown.bar || bar.shown.sheets) seen++;
    });
    expect(seen).toBe(0);
    for (const e of [actions, menu, xp]) expect(e.classList.contains('away')).toBe(true);
  });

  it('is there in the frame a foe looks up, all through the fight, and goes a while after', () => {
    g.mobs.noticing = 1;
    run(DT);
    expect(bar.shown).toEqual({ bar: true, sheets: false });
    g.mobs.noticing = 0;
    g.mobs.inCombat = 2;
    run(30);
    expect(bar.shown.bar).toBe(true);
    g.mobs.inCombat = 0;
    run(LINGER - 0.5);
    expect(bar.shown.bar).toBe(true);
    run(1);
    expect(bar.shown.bar).toBe(false);
  });

  it('comes with a blow, a gun drawn, a move of its own and a skill on its way back; mending does not hold it', () => {
    const comes = (f: () => void) => {
      run(LINGER + 0.5);
      expect(bar.shown.bar).toBe(false);
      f();
      run(DT);
      expect(bar.shown.bar).toBe(true);
    };
    comes(() => (g.state.hp -= 10));
    comes(() => (g.combat.stance = 'gun'));
    comes(() => tap('jump'));
    comes(() => bar.stir());
    run(LINGER + 0.5, () => (g.state.hp = Math.min(100, g.state.hp + 0.01)));
    expect(bar.shown.bar).toBe(false);
  });

  it("the sheet buttons come with a sheet's key, or a loose mouse on its way to them, and not with a fight", () => {
    tap('map');
    expect(bar.shown).toEqual({ bar: false, sheets: true });
    run(LINGER + 0.5);
    heard.pointermove!({ pointerType: 'mouse', clientX: 860, clientY: 500 });
    run(DT);
    expect(bar.shown.sheets).toBe(false);
    heard.pointermove!({ pointerType: 'mouse', clientX: 1690, clientY: 960 });
    run(DT);
    expect(bar.shown).toEqual({ bar: false, sheets: true });
  });

  it('stays for a new drifter until each square has been used, or the first quest is over; and always if the settings say so', () => {
    g.state.save.quests.mq01 = { state: 'active' };
    run(20);
    expect(bar.shown).toEqual({ bar: true, sheets: true });
    tap('attack');
    tap('jump');
    run(20);
    expect(bar.shown.bar).toBe(true);
    // (the last: the gun's own square, the second gun's and the horse not yet owned are not on this bar)
    tap('dodge');
    run(LINGER + 0.5);
    expect(bar.shown).toEqual({ bar: false, sheets: false });
    bar.always = true;
    run(20);
    expect(bar.shown).toEqual({ bar: true, sheets: true });
  });
});
