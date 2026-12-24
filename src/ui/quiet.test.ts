import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { learning, markUse, type Flags } from './moves-logic';
import { barShown, hudShow, LINGER, mouseBy, QUEST_OPEN, sheetsShown, type BarFacts, type HudFacts } from './quiet-logic';

const rest: HudFacts = { fight: false, hp: 100, hpMax: 100, stamina: 3, staminaMax: 3, sinceStir: Infinity, sinceQuest: Infinity };

describe('a quiet HUD', () => {
  it('shows health only in a fight, when not full, or a moment after', () => {
    expect(hudShow(rest).bars).toBe(false);
    expect(hudShow({ ...rest, fight: true }).bars).toBe(true);
    expect(hudShow({ ...rest, hp: 60 }).bars).toBe(true);
    expect(hudShow({ ...rest, stamina: 2.4 }).bars).toBe(true);
    expect(hudShow({ ...rest, sinceStir: LINGER - 0.5 }).bars).toBe(true);
    expect(hudShow({ ...rest, sinceStir: LINGER + 0.5 }).bars).toBe(false);
    // the gun out: its rounds are on the hotbar
    expect(hudShow({ ...rest, armed: true }).bars).toBe(true);
  });

  it('keeps the tracker to one objective line at rest, and opens it when a quest moves or a fight is on', () => {
    expect(hudShow(rest).tracker).toBe('line');
    expect(hudShow({ ...rest, sinceQuest: 1 }).tracker).toBe('full');
    expect(hudShow({ ...rest, sinceQuest: QUEST_OPEN + 1 }).tracker).toBe('line');
    expect(hudShow({ ...rest, fight: true }).tracker).toBe('full');
  });
});

describe('the moves and the sheet buttons', () => {
  const road: BarFacts = { always: false, learning: false, fight: false, sinceMove: Infinity, sinceSheet: Infinity };

  it('are away on the road, and nothing about walking or looking round is asked', () => {
    expect(barShown(road)).toBe(false);
    expect(sheetsShown(road)).toBe(false);
    // (the old rule woke them on every step: judge, release 2, U3)
    const src = readFileSync(new URL('./moves.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/sinceMove = 0[^\n]*(moveX|lookX)|(moveX|lookX)[^\n]*sinceMove = 0/);
  });

  it('come with a foe, a blow, a drawn gun or a key of theirs, and leave a while after', () => {
    expect(barShown({ ...road, fight: true })).toBe(true);
    expect(barShown({ ...road, sinceMove: 0 })).toBe(true);
    expect(barShown({ ...road, sinceMove: LINGER - 0.01 })).toBe(true);
    expect(barShown({ ...road, sinceMove: LINGER })).toBe(false);
    // the sheets have nothing to do with a fight
    expect(sheetsShown({ ...road, fight: true, sinceMove: 0 })).toBe(false);
    expect(sheetsShown({ ...road, sinceSheet: 1 })).toBe(true);
    expect(barShown({ ...road, sinceSheet: 1 })).toBe(false);
  });

  it('never leave when the settings say so, nor while somebody new is learning them', () => {
    for (const f of [{ ...road, always: true }, { ...road, learning: true }]) {
      expect(barShown(f)).toBe(true);
      expect(sheetsShown(f)).toBe(true);
    }
  });

  it('a loose mouse finds them by going where they stand', () => {
    const W = 1728, H = 998, k = 1.08;
    expect(mouseBy(W - 40, H - 40, W, H, k)).toBe('sheets');
    expect(mouseBy(W - 340 * k, H - 50, W, H, k)).toBe('sheets');
    expect(mouseBy(W / 2, H - 40, W, H, k)).toBe('bar');
    expect(mouseBy(W / 2, H / 2, W, H, k)).toBeNull();
    expect(mouseBy(W - 40, H / 2, W, H, k)).toBeNull();
  });
});

describe('a move tried', () => {
  const on = ['attack', 'dodge', 'jump'];

  it('the bar stays for a new drifter until each move has been tried once, or the first quest is over', () => {
    const f: Flags = {};
    expect(learning(f, false, on)).toBe(true);
    markUse(f, 'attack');
    markUse(f, 'dodge');
    expect(learning(f, false, on)).toBe(true);
    expect(learning(f, true, on)).toBe(false);
    markUse(f, 'jump');
    expect(learning(f, false, on)).toBe(false);
    // a skill come with a new blade is new again
    expect(learning(f, false, [...on, 'sabre_whirl'])).toBe(true);
  });
});
