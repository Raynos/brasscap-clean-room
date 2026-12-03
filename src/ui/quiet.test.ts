import { describe, expect, it } from 'vitest';
import { hudShow, LINGER, QUEST_OPEN, TOAST_HOLD, TOAST_KEEP, ToastQueue, type HudFacts } from './quiet-logic';

const rest: HudFacts = { fight: false, hp: 100, hpMax: 100, stamina: 3, staminaMax: 3, sinceStir: Infinity, sinceQuest: Infinity };

describe('a quiet HUD', () => {
  it('shows health only in a fight, when not full, or a moment after', () => {
    expect(hudShow(rest).bars).toBe(false);
    expect(hudShow({ ...rest, fight: true }).bars).toBe(true);
    expect(hudShow({ ...rest, hp: 60 }).bars).toBe(true);
    expect(hudShow({ ...rest, stamina: 2.4 }).bars).toBe(true);
    expect(hudShow({ ...rest, sinceStir: LINGER - 0.5 }).bars).toBe(true);
    expect(hudShow({ ...rest, sinceStir: LINGER + 0.5 }).bars).toBe(false);
  });

  it('keeps the tracker to one objective line at rest, and opens it when a quest moves or a fight is on', () => {
    expect(hudShow(rest).tracker).toBe('line');
    expect(hudShow({ ...rest, sinceQuest: 1 }).tracker).toBe('full');
    expect(hudShow({ ...rest, sinceQuest: QUEST_OPEN + 1 }).tracker).toBe('line');
    expect(hudShow({ ...rest, fight: true }).tracker).toBe('full');
  });

  it('shows one toast at a time, the rest in turn', () => {
    const q = new ToastQueue();
    q.push({ text: 'a', kind: 'info' });
    q.push({ text: 'b', kind: 'info' });
    q.push({ text: 'c', kind: 'warn' });
    const shown: string[] = [];
    for (let t = 0; t < 20; t += 0.1) {
      const n = q.tick(0.1);
      if (n) shown.push(n.text);
    }
    expect(shown).toEqual(['a', 'b', 'c']);
    // the last one held its slot for the full time
    expect(q.now).toBeNull();
  });

  it('holds a lone toast the full time, says repeated words once, and keeps the queue short', () => {
    const q = new ToastQueue();
    q.push({ text: 'Saddlebags full', kind: 'warn' });
    q.tick(0.1);
    q.push({ text: 'Saddlebags full', kind: 'warn' });
    expect(q.queued).toBe(0);
    let held = 0;
    while (!q.tick(0.1) && q.now) held += 0.1;
    expect(held).toBeGreaterThan(TOAST_HOLD - 0.3);
    const r = new ToastQueue();
    r.push({ text: 'Level up', kind: 'level' });
    for (let i = 0; i < 10; i++) r.push({ text: `loot ${i}`, kind: 'loot' });
    expect(r.queued).toBe(TOAST_KEEP);
    // the level-up kept its place
    expect(r.tick(0.1)!.text).toBe('Level up');
  });
});
