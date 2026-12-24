import { describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import type { Game } from '../game';
import { Chat } from './chat';
import { AmbientClock, answer, ChatLog, earshot, moneyText, pickSpeaker, QUICK, REPLY_MAX, replyDelay, tabOf, type Channel } from './chat-logic';

/** A small seeded generator so the rate test is stable. */
function lcg(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const line = (channel: Channel, forYou: boolean, at = 0) => ({ at, who: 'Mags', text: 'x', channel, forYou });

describe('chat as a log', () => {
  it('says about one passing line a minute, never two close together', () => {
    const clock = new AmbientClock(lcg(3), 0);
    const said: number[] = [];
    for (let t = 0; t < 3600; t += 0.1) if (clock.due(t)) said.push(t);
    // an hour: about sixty lines
    expect(said.length).toBeGreaterThanOrEqual(50);
    expect(said.length).toBeLessThanOrEqual(70);
    for (let i = 1; i < said.length; i++) {
      expect(said[i]! - said[i - 1]!).toBeGreaterThanOrEqual(45 - 0.11);
      expect(said[i]! - said[i - 1]!).toBeLessThanOrEqual(75 + 0.11);
    }
  });

  it('counts on the badge only lines meant for the drifter, until the log is opened', () => {
    const log = new ChatLog();
    log.add(line('say', false));
    log.add(line('loot', false));
    log.add(line('money', false));
    expect(log.badge).toBe(0);
    log.add(line('say', true));
    log.add(line('quest', true));
    expect(log.badge).toBe(2);
    log.markSeen();
    expect(log.badge).toBe(0);
    log.add(line('say', false));
    log.add(line('say', true));
    expect(log.badge).toBe(1);
  });

  it('keeps talk and the ledger (loot and money) on separate tabs', () => {
    expect(tabOf('say')).toBe('talk');
    expect(tabOf('quest')).toBe('talk');
    expect(tabOf('loot')).toBe('ledger');
    expect(tabOf('money')).toBe('ledger');
    const log = new ChatLog();
    log.add(line('say', false));
    log.add(line('money', false));
    log.add(line('loot', false));
    expect(log.tab('talk').length).toBe(1);
    expect(log.tab('ledger').map((l) => l.channel)).toEqual(['money', 'loot']);
    expect(moneyText(12)).toBe('+$12');
    expect(moneyText(-5)).toBe('-$5');
  });

  it('answers every quick reply and emote within ten seconds', () => {
    const r = lcg(11);
    for (let i = 0; i < 200; i++) {
      const d = replyDelay(r);
      expect(d).toBeGreaterThan(0);
      expect(d).toBeLessThanOrEqual(Math.min(10, REPLY_MAX));
    }
    for (const q of QUICK) {
      const a = answer(q.id, r);
      expect(a.text.length).toBeGreaterThan(2);
    }
    expect(answer('where', r, 'the Lazy K').text).toContain('Lazy K');
  });

  it('hears only people near enough, nearer ones more often', () => {
    const people = [
      { name: 'Near', lines: ['a'], dist: 3 },
      { name: 'Far', lines: ['b'], dist: 25 },
      { name: 'Gone', lines: ['c'], dist: 80 },
    ];
    const r = lcg(5);
    const count: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      const s = pickSpeaker(people, r)!;
      count[s.name] = (count[s.name] ?? 0) + 1;
    }
    expect(count.Gone).toBeUndefined();
    expect(count.Near!).toBeGreaterThan(count.Far!);
    expect(pickSpeaker([{ name: 'x', lines: ['a'], dist: 90 }], r)).toBeNull();
  });

  it('keeps only the last 150 lines', () => {
    const log = new ChatLog();
    for (let i = 0; i < 400; i++) log.add(line('say', false, i));
    expect(log.lines.length).toBe(150);
    expect(log.lines[0]!.at).toBe(250);
  });
});

describe('what is called out near the drifter', () => {
  const chat = new Chat({ hud: { chatBadge() {} }, player: { pos: { x: 0, z: 0 } } } as unknown as Game, () => [], { drifters: [], folk: [] } as never);
  const talk = () => chat.log.tab('talk').map((l) => `${l.who}: ${l.text}`);

  it('is written down: a shout, a warning, a remark in passing, and none of it asks for an answer', () => {
    bus.emit('heard', { who: 'Tin Rider', text: "It's the sheriff's dog!" });
    bus.emit('remark', { id: '71.01', pos: { x: 0, y: 0, z: 0 } });
    expect(talk()).toEqual(["Tin Rider: It's the sheriff's dog!", 'Ada Larkin: A dollar a day and all the trouble you can carry. Pay is the same either way.']);
    expect(chat.log.badge).toBe(0);
  });

  it('is written down once, though it comes by two ways, and again when it is said again later', () => {
    const n = talk().length;
    bus.emit('heard', { who: 'Tin Rider', text: 'Over here!' });
    bus.emit('heard', { who: 'Tin Rider', text: 'Over here!' });
    expect(talk().length).toBe(n + 1);
    chat.tick(5);
    bus.emit('heard', { who: 'Tin Rider', text: 'Over here!' });
    expect(talk().length).toBe(n + 2);
  });

  it('names who is within earshot, nearest first, and says so when there is nobody', () => {
    const p = (name: string, dist: number) => ({ name, dist });
    expect(earshot([])).toBe('Nobody within earshot');
    expect(earshot([p('Mags', 40)])).toBe('Nobody within earshot');
    expect(earshot([p('Mags', 9), p('Rosa', 4)])).toBe('Near you: Rosa, Mags');
    expect(earshot([p('Mags', 9), p('Rosa', 4), p('A miner', 12), p('A miner', 13), p('Pim', 20)])).toBe('Near you: Rosa and 3 more');
    expect(earshot([p('Brother Ignacio Vela', 9), p('Big Mags Dolan', 4)]), 'too long for the row').toBe('Near you: Big Mags Dolan and 1 more');
  });
});
