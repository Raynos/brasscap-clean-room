import { describe, expect, it } from 'vitest';
import { deskIdle, hudShow, LINGER, QUEST_OPEN, type HudFacts } from './quiet-logic';

const rest: HudFacts = { fight: false, hp: 100, hpMax: 100, stamina: 3, staminaMax: 3, sinceStir: Infinity, sinceQuest: Infinity };

describe('a quiet HUD', () => {
  it('keeps the desktop keys until both recent input and the last ability have settled', () => {
    expect(deskIdle(3, 4, false, Infinity)).toBe(false);
    expect(deskIdle(5, 4, true, Infinity)).toBe(false);
    expect(deskIdle(5, 4, false, 0)).toBe(false);
    expect(deskIdle(5, 4, false, LINGER - .01)).toBe(false);
    expect(deskIdle(5, 4, false, LINGER)).toBe(true);
    expect(deskIdle(5, 9, false, LINGER)).toBe(false);
  });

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
