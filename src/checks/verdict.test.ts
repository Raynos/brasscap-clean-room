// A bot's run is green only when the quest log says so (tools/bots/verdict.ts, used by tools/bots/run.mjs).
import { describe, expect, it } from 'vitest';
import { MAINS, asked, wrongs, type States } from '../../tools/bots/verdict';

const all = (s: string): States => Object.fromEntries(MAINS.map((id) => [id, s]));

describe('what a bot run says of itself', () => {
  it('is right when the quest it was sent for is done', () => {
    expect(wrongs({ until: 'mq05', first: { mq05: 'available' }, last: { mq05: 'done' } })).toEqual([]);
    expect(wrongs({ first: all('locked'), last: all('done') })).toEqual([]);
  });

  // (what was green on GitHub on the night of 23 December)
  it('is wrong when the bot gave up, when its time was up, when it was stopped, and when the page is gone', () => {
    expect(wrongs({ until: 'mq12', first: { mq12: 'available' }, last: { mq12: 'active' }, done: 'stopped at mq12.5 after 900 s of trying' })).toEqual(['not done: mq12 (active); the bot: stopped at mq12.5 after 900 s of trying']);
    expect(wrongs({ until: 'mq12', first: { mq12: 'available' }, last: { mq12: 'ready' }, timeUp: true })).toEqual(['not done: mq12 (ready); its time was up']);
    expect(wrongs({ until: 'mq12', first: { mq12: 'available' }, last: { mq12: 'done' }, cut: true })).toHaveLength(1);
    expect(wrongs({ until: 'mq12', first: { mq12: 'available' }, last: null })).toHaveLength(1);
  });

  it('is wrong with twelve of thirteen, without the side quest, and for a quest there is not', () => {
    expect(wrongs({ first: all('locked'), last: { ...all('done'), mq13: 'active' } })).toHaveLength(1);
    expect(wrongs({ also: ['sq_old_thunder'], first: all('locked'), last: { ...all('done'), sq_old_thunder: 'available' } })).toHaveLength(1);
    expect(wrongs({ until: 'mq55', first: { mq55: null }, last: { mq55: null } })).toEqual(['not done: mq55 (no such quest)']);
  });

  it('is wrong when there was nothing left to play, or it never jumped', () => {
    expect(wrongs({ until: 'mq05', first: { mq05: 'done' }, last: { mq05: 'done' } })).toHaveLength(1);
    expect(wrongs({ jump: 'mq13.3', first: all('active'), last: all('done') })).toHaveLength(1);
    expect(wrongs({ jump: 'mq13.3', jumped: true, first: all('active'), last: all('done') })).toEqual([]);
  });

  it('is wrong as a soak when the bot stopped before the time', () => {
    expect(wrongs({ soak: true, timeUp: true, first: null, last: null })).toEqual([]);
    expect(wrongs({ soak: true, first: null, last: null, done: 'stopped at mq07.ready after 900 s of trying' })).toHaveLength(1);
  });

  it('is asked for all thirteen unless it is sent for one', () => {
    expect(asked()).toHaveLength(13);
    expect(asked({ until: 'mq05', also: ['x'] })).toEqual(['mq05']);
  });
});
