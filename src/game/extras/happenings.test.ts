import { Vector3 } from 'three';
import { afterEach, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { QuestLog } from '../quests/questlog';
import { newGame, PlayerState } from '../rules/player-state';
import { getHappening, HAPPENING_SITES, HAPPENINGS } from '../data/happenings';
import { raidEnd } from '../mobs/haven-logic';
import { Happenings } from './happenings';
import { QUESTS } from '../data/quests';
import { POIS } from '../../world/pois';
import { earlyMoney, PassedBy, whereabouts } from './logic';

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

// Chance does not walk in on the story (the Judge, quests 2 and 3).
it.each([
  ['a talk', 'mq02', 2, 'pruitt_homestead', 100],
  ['a match', 'mq02', 3, 'pruitt_homestead', 270],
  ['a siege', 'mq03', 2, 'lazy_k', 270],
  ['a chase', 'mq03', 3, 'lazy_k', Infinity],
  ['a walk home', 'mq02', 5, 'cliff_lift_top', Infinity],
  ['a duel', 'mq04', 2, 'saloon', 270],
  ['the last of the way', 'mq03', 1, 'lazy_k', 100],
] as const)('%s has the stage: nothing starts by chance', (_n, quest, objective, poi, free) => {
  const state = new PlayerState(newGame());
  state.save.level = 5;
  for (const id of ['mq01', 'mq02', 'mq03', 'mq04']) {
    if (id === quest) {
      state.save.quests[id] = { state: 'active', objective, count: 0 };
      break;
    }
    state.save.quests[id] = { state: 'done', objective: 0, count: 0 };
  }
  const p = POIS.find((q) => q.id === poi)!;
  const begun: string[] = [];
  const h = Object.assign(Object.create(Happenings.prototype), {
    g: { state, rpg: { quests: new QuestLog(state), region: 'telegraph_hill' }, player: { pos: { x: 0, y: 0, z: p.z } } },
    wanted: new Set(), forceAt: new Map(), readyAt: new Map(), manual: new Set(), run: null, time: 9999, nextAuto: 0,
    busy: () => false, talking: () => false, carried: () => false, begin: (d: { id: string }) => (begun.push(d.id), true),
  });
  const wait = (away: number) => {
    h.g.player.pos.x = p.x + away;
    begun.length = 0;
    for (let n = 0; n < 60; n++) (h.schedule(), (h.time += 3));
    return begun.length > 0;
  };
  expect(wait(60)).toBe(false);
  expect(wait(400)).toBe(free < 400);
  if (free > 400) return;
  expect(wait(free)).toBe(true);
  h.talking = () => true;
  expect(wait(free)).toBe(false);
  h.talking = () => false;
  h.carried = () => true;
  expect(wait(free)).toBe(false);
});

// The Judge: Wyrm Sign came up over quest 13, while the drifter was on the way to the Queen.
it('nothing calls the drifter away from the end of the story, and what was asked for comes after it', () => {
  const state = new PlayerState(newGame());
  state.save.level = 20;
  for (let i = 1; i <= 11; i++) state.save.quests[`mq${String(i).padStart(2, '0')}`] = { state: 'done', objective: 0, count: 0 };
  const begun: string[] = [];
  const h = Object.assign(Object.create(Happenings.prototype), {
    g: { state, rpg: { quests: new QuestLog(state), region: 'sorrow' }, player: { pos: { x: 0, y: 0, z: 0 } } },
    wanted: new Set(['hap_wyrm_sign']), forceAt: new Map(), readyAt: new Map(), manual: new Set(), run: null, time: 9999, nextAuto: 0,
    busy: () => false, talking: () => false, carried: () => false, begin: (d: { id: string }) => (begun.push(d.id), true),
  });
  const comes = () => {
    begun.length = 0;
    for (let n = 0; n < 40; n++) (h.schedule(), (h.time += 3));
    return begun[0];
  };
  const last = QUESTS.find((q) => q.id === 'mq12')!.objectives.length - 1;
  expect(last).toBe(10);
  state.save.quests.mq12 = { state: 'active', objective: last - 1, count: 0 };
  expect(comes()).toBe('hap_wyrm_sign');
  for (const [mq12, mq13] of [[['active', last]], [['ready', last + 1]], [['done', last + 1]], ...[0, 1, 2, 3, 4, 5].map((i) => [['done', last + 1], ['active', i]]), [['done', last + 1], ['ready', 6]]] as [string, number][][]) {
    state.save.quests.mq12 = { state: mq12![0], objective: mq12![1], count: 0 } as never;
    if (mq13) state.save.quests.mq13 = { state: mq13[0], objective: mq13[1], count: 0 } as never;
    expect(comes(), `${mq12} ${mq13}`).toBeUndefined();
  }
  state.save.quests.mq13 = { state: 'done', objective: 6, count: 0 };
  // (nor on the walk home through the town)
  (h.g as { story?: object }).story = { homeward: true };
  expect(comes()).toBeUndefined();
  (h.g as { story?: object }).story = { homeward: false };
  expect(comes()).toBe('hap_wyrm_sign');
});

it('a boss who is awake has the stage, one who sleeps or is dead has not', () => {
  const on = (m: object, queen: unknown = null) => Happenings.stage({ story: { director: { scene: null } }, queen: { mob: queen }, mobs: { list: [m] } } as never);
  expect(on({ def: { boss: true }, aggro: true, dead: false })).toBe(true);
  expect(on({ def: { boss: true }, aggro: false, dead: false })).toBe(false);
  expect(on({ def: { boss: true }, aggro: true, dead: true })).toBe(false);
  expect(on({ def: {}, aggro: true, dead: false })).toBe(false);
  expect(on({ def: {}, aggro: false, dead: false }, {})).toBe(true);
});

it('folds when it is walked away from, opens for whoever turns back, and is over for whoever does not', () => {
  const walk = (d: (t: number) => number, busy = false) => {
    const w = new PassedBy();
    const seen: string[] = [];
    for (let t = 0; t < 60; t += 0.1) {
      const s = w.step(d(t), busy, 0.1);
      if (s !== seen.at(-1)) seen.push(s);
      if (s === 'over') return [...seen, Math.round(t)];
    }
    return seen;
  };
  // straight to it from far off, and at it
  expect(walk((t) => 300 - 4 * t)).toEqual(['open']);
  expect(walk(() => 5, true)).toEqual(['open']);
  // never went near it
  expect(walk(() => 60)).toEqual(['open', 'fold', 'over', 23]);
  // off past 90 m
  expect(walk((t) => 80 + 5 * t)).toEqual(['open', 'fold', 'over', 11]);
  // turned back in time
  expect(walk((t) => (t < 18 ? 60 : Math.max(20, 60 - 4 * (t - 18)))).slice(0, 3)).toEqual(['open', 'fold', 'open']);
});

it('says where trouble is, in words', () => {
  // facing +z, +x is to the left
  expect(whereabouts(0, 28, 0)).toBe('28 m ahead');
  expect(whereabouts(0, -28, 0)).toBe('28 m behind you');
  expect(whereabouts(28, 0, 0)).toBe('28 m to your left');
  expect(whereabouts(-28, 0, 0)).toBe('28 m to your right');
});

it('puts what is happening on the map after the quests, and takes it off again', () => {
  const q = new QuestLog(new PlayerState(newGame()));
  const [n, rev] = [q.waypoints().length, q.revision];
  q.pointAt({ questId: '', label: 'Stranded Stage', x: 1, z: 2 });
  expect(q.revision).toBeGreaterThan(rev);
  expect(q.waypoints().at(-1)?.label).toBe('Stranded Stage');
  q.pointAt(null);
  expect(q.waypoints()).toHaveLength(n);
});

it('pays single dollars until the Lazy K is saved', () => {
  for (const h of HAPPENINGS) expect(earlyMoney(h.reward.money ?? 0)).toBeLessThan(10);
  for (const id of ['mq01', 'mq02', 'mq03']) expect(QUESTS.find((q) => q.id === id)!.rewards.money).toBeLessThan(10);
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
  // (Mags's own voice, by line: story/script.ts)
  const said: unknown[] = [];
  bus.on('script', ({ key, value }) => {
    if (key !== 'shout') return;
    calls.push(t);
    said.push(value);
  });
  type Man = { dead: boolean; left: number; hp: number; dist: number; aggro: boolean; alerted: boolean; home: { x: number; y: number; z: number }; wpos: Vector3 };
  const run = { def, wave: 0, phase: 0, pause: 0, n: 0, left: 180, need: 0, mobs: [] as Man[], site: { x: 0, y: 0, z: 0 } };
  const h = Object.assign(Object.create(Happenings.prototype), {
    g: { state: { dead: false }, rpg: { region: 'brasscap', town: { drifters: [] } }, player: { pos: { x: 228, y: 250, z: 82 } }, sound: { cue() {} }, mobs: { pointed: null } },
    beams: { set() {}, show() {} },
    end: (ok: boolean) => (won = ok),
    // (each falls five seconds after the one before)
    wave(r: typeof run) {
      r.phase = 0;
      came.push(t);
      def.waves![r.wave]!.foes.forEach((_, i) => r.mobs.push({ dead: false, left: 5 * (i + 1), hp: 9, dist: 8, aggro: true, alerted: false, home: { x: 0, y: 0, z: 0 }, wpos: new Vector3(228, 250, 80) }));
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
  expect(said).toEqual(['14.01', '14.02', '14.03']);
  came.forEach((at, i) => expect(at - calls[i]!, `wave ${i + 1}`).toBeGreaterThanOrEqual(3.8));
});
