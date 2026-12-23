import { afterEach, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { QuestLog } from '../quests/questlog';
import { newGame, PlayerState } from '../rules/player-state';
import { getHappening, HAPPENING_SITES } from '../data/happenings';
import { raidEnd } from '../mobs/haven-logic';
import { Happenings } from './happenings';

afterEach(() => bus.clear());

// Exercise the real scheduler against a quest log without constructing the scene.
it.each([
  ['sq_stampede', 'hap_stampede'],
  ['sq_raid', 'hap_raid'],
  ['sq_wyrm_weather', 'hap_dust_storm'],
] as const)('drops the retry for %s on abandonment, keeping unrelated asks', (qid, hid) => {
  const state = new PlayerState(newGame());
  state.save.quests[qid] = { state: 'active', objective: 0, count: 0 };
  const quests = new QuestLog(state);
  const h = Object.assign(Object.create(Happenings.prototype), {
    g: { state, rpg: { quests } }, wanted: new Set(), forceAt: new Map(), manual: new Set(),
  });
  h.ask('hap_wyrm_sign');
  h.refreshWanted();
  expect(h.wanted.has(hid)).toBe(true);
  h.forceAt.set(hid, 20);
  expect(quests.abandon(qid)).toBe(true);
  h.refreshWanted();
  expect(h.wanted.has(hid)).toBe(false);
  expect(h.forceAt.has(hid)).toBe(false);
  expect(h.wanted.has('hap_wyrm_sign')).toBe(true);
});


it('cannot win the dust storm by dying on the last tick', () => {
  const h = Object.assign(Object.create(Happenings.prototype), {
    g: { state: { dead: true, hp: 1, maxHp: 1 }, rpg: { region: 'sorrow' }, player: { pos: { x: 0, z: 0 } } },
    end: (success: boolean) => success,
  });
  const run = { def: { kind: 'storm' }, t: 60, left: .01, phase: 2 };
  expect(h.tick(run, .02)).toBe(false);
  h.g.state.dead = false;
  expect(h.tick(run, .02)).toBe(true);
});


it('only a visible mounted neighbour on this road can help, once per happening', () => {
  const state = new PlayerState(newGame());
  state.save.hp = 10;
  const friend = { def: { ride: true }, shown: false, dist: 9, pos: { y: 4 } };
  const lines: string[] = [];
  const town = { drifters: [friend], sayFor: (_d: unknown, line: string) => lines.push(line) };
  const g = { state, player: { pos: { y: 0 } }, rpg: { town }, extras: { talk: { say: (choices: string[]) => choices[0] } } };
  const h = Object.assign(Object.create(Happenings.prototype), { g });
  const run = { n: 0 };
  h.help(run);
  friend.shown = true;
  h.help(run);
  friend.pos.y = 0;
  friend.def.ride = false;
  h.help(run);
  expect(state.hp).toBe(10);
  friend.def.ride = true;
  h.help(run);
  h.help(run);
  expect(state.hp).toBe(10 + Math.round(state.maxHp * .2));
  expect(lines).toHaveLength(1);
  expect(run.n).toBe(0);
});

it('the raid comes in waves from both ends: shouted first, the next when one man is left, never more than five', () => {
  const def = getHappening('hap_raid')!;
  expect(def.waves!.reduce((n, w) => n + w.foes.length, 0)).toBe(def.count);
  for (const end of ['depot', 'top'] as const) expect(HAPPENING_SITES.raid!.filter((s) => raidEnd(s) === end).length, end).toBeGreaterThan(1);
  const calls: number[] = [];
  const came: number[] = [];
  let t = 0;
  let won = false;
  bus.on('toast', () => calls.push(t));
  type Man = { dead: boolean; left: number; hp: number; dist: number; aggro: boolean; alerted: boolean; home: { x: number; y: number; z: number } };
  const run = { def, wave: 0, phase: 0, pause: 0, n: 0, left: 180, need: 0, mobs: [] as Man[], site: { x: 0, y: 0, z: 0 } };
  const h = Object.assign(Object.create(Happenings.prototype), {
    g: { state: { dead: false }, rpg: { region: 'brasscap', town: { drifters: [] } }, player: { pos: { x: 228, y: 250, z: 82 } }, sound: { cue() {} }, mobs: { pointed: null } },
    beams: { set() {}, show() {} },
    end: (ok: boolean) => (won = ok),
    // (each falls five seconds after the one before)
    wave(r: typeof run) {
      r.phase = 0;
      came.push(t);
      def.waves![r.wave]!.foes.forEach((_, i) => r.mobs.push({ dead: false, left: 5 * (i + 1), hp: 9, dist: 8, aggro: true, alerted: false, home: { x: 0, y: 0, z: 0 } }));
    },
  });
  h.setup(run);
  let most = 0;
  for (; t < 170 && !won; t += 0.1) {
    for (const m of run.mobs) if (!m.dead && (m.left -= 0.1) <= 0) m.dead = true;
    h.tick(run, 0.1);
    most = Math.max(most, run.mobs.filter((m) => !m.dead).length);
  }
  expect(won).toBe(true);
  expect(run.mobs.length).toBe(12);
  expect(most).toBeLessThanOrEqual(5);
  expect(came.length).toBe(3);
  came.forEach((at, i) => expect(at - calls[i]!, `wave ${i + 1}`).toBeGreaterThanOrEqual(3.8));
});
