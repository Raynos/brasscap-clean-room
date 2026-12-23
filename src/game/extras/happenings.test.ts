import { afterEach, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { QuestLog } from '../quests/questlog';
import { newGame, PlayerState } from '../rules/player-state';
import { Happenings } from './happenings';
import { HAPPENINGS } from '../data/happenings';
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
    g: { state: { dead: true }, rpg: { region: 'sorrow' }, player: { pos: { x: 0, z: 0 } } },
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
