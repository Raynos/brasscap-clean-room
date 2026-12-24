import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import type { QuestDef } from '../defs';
import { NPCS, getNpc } from '../data/npcs';
import { QUESTS } from '../data/quests';
import { QuestLog } from '../quests/questlog';
import { newGame, PlayerState } from '../rules/player-state';
import { POIS, poi } from '../../world/pois';
import {
  CLAIM,
  arriving,
  hidePlaces,
  regionWarning,
  discoveryLine,
  GONE,
  boardConversation,
  talkHolds,
  TALK,
  boardMarker,
  buildConversation,
  inDiscoverRange,
  isRecordedScript,
  markerLook,
  npcPlace,
  npcSpot,
  parseNpcScript,
  pickInteractable,
  REGION_NAMES,
  RegionMap,
  TOWN_SPOTS,
  type Interactable,
  wakeYaw,
} from './logic';
import { NPC_LOOKS } from './looks';

beforeEach(() => bus.clear());
afterEach(() => bus.clear());

const base = (o: Partial<QuestDef> & { id: string }): QuestDef => ({
  name: o.id,
  kind: 'side',
  level: 1,
  requires: [],
  giver: 'larkin',
  turnIn: 'larkin',
  summary: 'A test quest.',
  offer: [{ who: 'larkin', text: `offer ${o.id}` }],
  progress: [{ who: 'larkin', text: `progress ${o.id}` }],
  complete: [{ who: 'larkin', text: `complete ${o.id}` }],
  objectives: [{ type: 'talk', npc: 'fitch', text: 'Talk to Fitch' }],
  rewards: { xp: 10, money: 5 },
  ...o,
});

function stateAt(level: number): PlayerState {
  const s = newGame();
  s.level = level;
  return new PlayerState(s);
}

// ------------------------------------------------------------------ markers

describe('NPC markers', () => {
  it('maps quest markers to glyph and tone', () => {
    expect(markerLook('available')).toEqual({ glyph: '!', tone: 'gold' });
    expect(markerLook('low')).toEqual({ glyph: '!', tone: 'grey' });
    expect(markerLook('ready')).toEqual({ glyph: '?', tone: 'gold' });
    expect(markerLook('active')).toEqual({ glyph: '?', tone: 'grey' });
    expect(markerLook('none').glyph).toBe('');
  });

  it('follows the quest states over an NPC', () => {
    const st = stateAt(1);
    const log = new QuestLog(st, [
      base({ id: 'a' }),
      base({ id: 'hard', level: 3, giver: 'odalys', turnIn: 'odalys' }),
      base({ id: 'kill', giver: 'mags', turnIn: 'mags', objectives: [{ type: 'kill', enemy: 'coyote', count: 1, text: 'kill' }] }),
    ]);
    expect(markerLook(log.marker('larkin'))).toEqual({ glyph: '!', tone: 'gold' });
    expect(markerLook(log.marker('odalys'))).toEqual({ glyph: '!', tone: 'grey' });
    log.accept('a');
    expect(markerLook(log.marker('larkin'))).toEqual({ glyph: '?', tone: 'grey' });
    expect(markerLook(log.marker('fitch'))).toEqual({ glyph: '?', tone: 'gold' });
    log.accept('kill');
    expect(markerLook(log.marker('mags')).tone).toBe('grey');
    bus.emit('enemy:killed', { uid: 1, defId: 'coyote', level: 1, pos: { x: 0, y: 0, z: 0 }, rare: false, elite: false, boss: false });
    expect(markerLook(log.marker('mags'))).toEqual({ glyph: '?', tone: 'gold' });
    log.dispose();
  });

  it('the bounty board shows gold for a poster you can take, grey above your level', () => {
    const st = stateAt(5);
    const log = new QuestLog(st, [
      base({ id: 'b1', giver: 'board', turnIn: 'auto', kind: 'bounty', level: 5 }),
      base({ id: 'b2', giver: 'board', turnIn: 'auto', kind: 'bounty', level: 9 }),
    ]);
    expect(boardMarker(log.board(), 5)).toBe('available');
    log.accept('b1');
    expect(boardMarker(log.board(), 5)).toBe('active');
    expect(boardMarker(log.board().filter((q) => q.id === 'b2'), 5)).toBe('low');
    expect(boardMarker([], 5)).toBe('none');
    log.dispose();
  });
});

// ------------------------------------------------------------------ conversations

describe('conversations', () => {
  it('hands in first, and still offers what this NPC has on top', () => {
    const st = stateAt(1);
    const log = new QuestLog(st, [
      base({ id: 'done_soon', objectives: [{ type: 'reach', poi: 'brasscap', text: 'go' }] }),
      base({ id: 'other' }),
    ]);
    log.accept('done_soon');
    log.update(0, { x: poi('brasscap').x, y: 250, z: poi('brasscap').z });
    expect(log.view('done_soon')!.state).toBe('ready');
    const c = buildConversation(log, 'larkin', st.level);
    expect(c.turnIns.map((q) => q.id)).toEqual(['done_soon']);
    expect(c.offers.map((q) => q.id)).toEqual(['other']);
    expect(c.lines[0]!.text).toBe('complete done_soon');
    log.dispose();
  });

  it('a reminder does not hide fresh work', () => {
    const st = stateAt(1);
    const log = new QuestLog(st, [base({ id: 'a' }), base({ id: 'b' })]);
    log.accept('a');
    const c = buildConversation(log, 'larkin', st.level);
    expect(c.lines.map((l) => l.text)).toEqual(['progress a']);
    expect(c.offers.map((q) => q.id)).toEqual(['b']);
    log.dispose();
  });

  it('does not offer quests above the level; idles otherwise', () => {
    const st = stateAt(1);
    const log = new QuestLog(st, [base({ id: 'hard', level: 4 })]);
    log.rng = () => 0;
    const c = buildConversation(log, 'larkin', st.level);
    expect(c.offers).toEqual([]);
    expect(c.lines).toEqual([{ who: 'larkin', id: '71.01', text: getNpc('larkin')!.idle[0] }]);
    log.dispose();
  });

  it('talking to the talk target says the owed beat (npc:talked before talk)', () => {
    const st = stateAt(1);
    const log = new QuestLog(st, [
      base({
        id: 'a',
        progress: [{ who: 'larkin', text: 'go see Fitch' }, { who: 'fitch', text: 'Larkin sent you.' }],
        objectives: [{ type: 'talk', npc: 'fitch', text: 'Talk to Fitch' }, { type: 'kill', enemy: 'coyote', count: 1, text: 'kill' }],
      }),
    ]);
    log.accept('a');
    bus.emit('npc:talked', { npcId: 'fitch' });
    const c = buildConversation(log, 'fitch', st.level);
    expect(c.lines.map((l) => l.text)).toEqual(['Larkin sent you.']);
    expect(log.view('a')!.current).toBe(1);
    log.dispose();
  });

  it('the bounty board offers takeable posters and talks about the rest', () => {
    const st = stateAt(5);
    const log = new QuestLog(st, [
      base({ id: 'b1', name: 'Wanted: Jim', giver: 'board', turnIn: 'auto', kind: 'bounty', level: 5 }),
      base({ id: 'b2', giver: 'board', turnIn: 'auto', kind: 'bounty', level: 9 }),
    ]);
    let c = boardConversation(log, 5);
    expect(c.npc).toBe('board');
    expect(c.offers.map((q) => q.id)).toEqual(['b1']);
    expect(c.lines[0]!.who).toBe('board');
    log.accept('b1');
    c = boardConversation(log, 5);
    expect(c.offers).toEqual([]);
    expect(c.lines[0]!.text).toContain('Jim');
    log.dispose();
  });

  it('a new game starts the main quest by itself', () => {
    const log = new QuestLog(new PlayerState(newGame()), QUESTS);
    expect(log.view('mq01')!.state).toBe('active');
    log.dispose();
  });
});

// ------------------------------------------------------------------ regions

describe('regions', () => {
  const flat = () => 250;
  const map = RegionMap.fromPois(POIS, undefined, flat);

  it('every POI region has a display name', () => {
    for (const p of POIS) expect(REGION_NAMES[p.region], p.id).toBeTruthy();
  });

  it('a POI lies in its own region', () => {
    for (const p of POIS) {
      if (p.kind === 'shop') continue;
      expect(map.at({ x: p.x, y: p.y ?? 250, z: p.z }), p.id).toBe(p.region);
    }
  });

  it('the stage road reaches the coyote dens north of town', () => {
    expect(map.at({ x: 276, y: 250, z: 14 })).toBe('stage_road');
    expect(map.at({ x: 222, y: 250, z: 20 })).toBe('stage_road');
    expect(map.at({ x: 300, y: 250, z: 22 })).toBe('stage_road');
    expect(map.at({ x: 228, y: 250, z: 88 })).toBe('brasscap');
  });

  it('height separates a mine from the mesa above it', () => {
    const hollow = poi('hollow');
    expect(map.at({ x: hollow.x, y: hollow.y!, z: hollow.z })).toBe('hollow');
    expect(map.at({ x: hollow.x, y: 250, z: hollow.z })).not.toBe('hollow');
  });
});

// ------------------------------------------------------------------ interact

describe('interact picking', () => {
  const mk = (id: string, x: number, z: number, o: Partial<Interactable> = {}): Interactable => ({
    id,
    pos: { x, y: 0, z },
    radius: 3,
    label: id,
    use: () => {},
    ...o,
  });

  it('leaves the paid lift walk clear of a passing train without losing the lever', () => {
    const train = mk('train:1', .1, 0, {kind:'train'});
    const race = mk('race', .1, 0, {kind:'activity'});
    const travel = mk('travel', .1, 0, {kind:'travel'});
    const lever = mk('lift:long_drop:up', 1, 0, {kind:'lift'});
    expect(pickInteractable([train], 0, 0, 0, 1, 0, true)).toBeNull();
    expect(pickInteractable([train, race, travel, lever], 0, 0, 0, 1, 0, true)).toBe(lever);
    expect(pickInteractable([train], 0, 0, 0, 1, 0)).toBe(train);
  });

  it('picks the nearest in reach, nothing out of reach', () => {
    const list = [mk('a', 2, 0), mk('b', 1, 0), mk('far', 10, 0)];
    expect(pickInteractable(list, 0, 0, 0, 1, 0)?.id).toBe('b');
    expect(pickInteractable([mk('far', 10, 0)], 0, 0, 0, 1, 0)).toBeNull();
  });

  it('prefers what is in front over what is behind at a similar distance', () => {
    const list = [mk('behind', -1.4, 0), mk('front', 1.6, 0)];
    expect(pickInteractable(list, 0, 0, 0, 1, 0)?.id).toBe('front');
    expect(pickInteractable(list, 0, 0, 0, -1, 0)?.id).toBe('behind');
  });

  it('skips disabled ones and things on another floor; priority breaks ties', () => {
    const list = [mk('off', 0.5, 0, { enabled: () => false }), mk('up', 0.5, 0, { pos: { x: 0.5, y: 5, z: 0 } }), mk('on', 2, 0)];
    expect(pickInteractable(list, 0, 0, 0, 1, 0)?.id).toBe('on');
    const tie = [mk('npc', 1, 0), mk('cage', 1, 0.2, { priority: 0.5 })];
    expect(pickInteractable(tie, 0, 0, 0, 1, 0)?.id).toBe('cage');
  });

  // docs/V3-MASTER-PLAN.md section 4: with the mare standing anywhere about a
  // person the drifter faces, "Talk" mounted her 25 to 62 times in a hundred
  const mare = { radius: 2.8, priority: 0.25, kind: 'horse' };
  /** Of the places she can stand within `r` m of a person `d` m ahead of him, the share (0..1) where the button gets her. */
  const mounted = (d: number, r: number, claim: () => number): number => {
    let n = 0;
    let got = 0;
    for (let i = 0; i < 4000; i++) {
      const a = i * 2.399963;
      const q = r * Math.sqrt((i + 0.5) / 4000);
      const x = d + Math.cos(a) * q;
      const z = Math.sin(a) * q;
      if (Math.hypot(x - d, z) < 0.9) continue; // (not on top of them)
      n++;
      if (pickInteractable([mk('npc', d, 0, { kind: 'npc', claim }), mk('mare', x, z, mare)], 0, 0, 0, 1, 0)?.id === 'mare') got++;
    }
    return got / n;
  };

  it('never mounts the mare when he means to talk', () => {
    for (const d of [1, 1.4, 1.8, 2.4]) for (const r of [1.5, 2.8, 4]) expect(mounted(d, r, () => CLAIM.word), `${d} m off, her within ${r} m`).toBe(0);
  });

  it('faces a speaker to talk and turns back to use the ride, in either registration order', () => {
    const ride = mk('ride', -0.8, 0, { kind: 'ride', radius: 2.6, priority: 0.9 });
    for (const d of [1.2, 1.8, 2.4]) {
      const talk = mk('speaker', d, 0, { kind: 'npc', claim: () => CLAIM.word });
      for (const list of [[ride, talk], [talk, ride]]) {
        expect(pickInteractable(list, 0, 0, 0, 1, 0)).toBe(talk);
        expect(pickInteractable(list, 0, 0, 0, -1, 0)).toBe(ride);
      }
    }
  });

  it('can talk to Pim or turn west to use the ore-cart start post', () => {
    const pim = mk('pim', TOWN_SPOTS.pim.x, TOWN_SPOTS.pim.z, { kind: 'npc', claim: () => CLAIM.word });
    const post = mk('start', 150, 47.6, { kind: 'activity', radius: 2.4, priority: 0.2 });
    for (const d of [1.8, 2.4]) {
      const z = pim.pos.z + d;
      expect(pickInteractable([pim, post], 151, 0, z, 0, -1)).toBe(pim);
      expect(pickInteractable([pim, post], 151, 0, z, -1, 0)).toBe(post);
    }
  });

  it('leaves a ride usable beside a quiet or unavailable speaker', () => {
    const ride = mk('ride', 1, 0, { kind: 'ride', priority: 0.9 });
    const quiet = mk('quiet', 1.5, 0, { kind: 'npc', claim: () => 0 });
    const busy = mk('busy', 1, 0, { kind: 'npc', claim: () => CLAIM.word, enabled: () => false });
    expect(pickInteractable([busy, quiet, ride], 0, 0, 0, 1, 0)).toBe(ride);
  });

  it('a person with work beats every other prompt, behind him or not', () => {
    const work = mk('sato', -2.8, 0, { kind: 'npc', claim: () => CLAIM.work });
    const list = [mk('mare', 0.6, 0, mare), mk('lever', 0.5, 0, { priority: 1 }), work, mk('gossip', 1, 0, { kind: 'npc', claim: () => CLAIM.word })];
    expect(pickInteractable(list, 0, 0, 0, 1, 0)?.id).toBe('sato');
    expect(pickInteractable([...list].reverse(), 0, 0, 0, 1, 0)?.id).toBe('sato');
  });

  it('she can be mounted beside somebody who has said their piece, and gossip does not hide a lever', () => {
    expect(mounted(2.4, 2.8, () => 0)).toBeGreaterThan(0.2);
    const list = [mk('lever', 0.8, 0, { priority: 0.8 }), mk('gossip', 1, 0, { kind: 'npc', claim: () => CLAIM.word })];
    expect(pickInteractable(list, 0, 0, 0, 1, 0)?.id).toBe('lever');
  });
});

// ------------------------------------------------------------------ people

describe('NPC looks and places', () => {
  it('every NPC look key has a look, and no two people look alike', () => {
    const seen = new Map<string, string>();
    for (const n of NPCS) {
      const l = NPC_LOOKS[n.look];
      expect(l, n.look).toBeTruthy();
      const key = JSON.stringify(l);
      expect(seen.get(key), `${n.id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, n.id);
    }
  });

  it('every NPC has somewhere to stand', () => {
    const find = (id: string) => POIS.find((p) => p.id === id);
    for (const n of NPCS) {
      const place = npcPlace(n, undefined, () => 'locked');
      // (Sam is below, and nobody's to find, until the cavern)
      if (place === GONE) expect(n.id).toBe('sam');
      else expect(npcSpot(n, place, find, [n.id]), n.id).not.toBeNull();
    }
    for (const id of Object.keys(TOWN_SPOTS)) expect(getNpc(id), id).toBeTruthy();
  });

  it('people sharing a place stand apart', () => {
    const find = (id: string) => POIS.find((p) => p.id === id);
    const share = ['agnes', 'pim', 'wen'];
    const spots = share.map((id) => npcSpot(getNpc(id)!, 'candlewick', find, share)!);
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) expect(Math.hypot(spots[i]!.x - spots[j]!.x, spots[i]!.z - spots[j]!.z)).toBeGreaterThan(2);
  });

  it('Wen Li is caged until mq09 frees her, and follows the scripts', () => {
    const wen = getNpc('wen')!;
    expect(npcPlace(wen, undefined, () => 'locked')).toBe('wen_cage');
    expect(npcPlace(wen, undefined, (id) => (id === 'mq09' ? 'done' : 'locked'))).toBe('candlewick');
    expect(npcPlace(wen, 'captive', () => 'done')).toBe('wen_cage');
    expect(npcPlace(wen, 'captive', () => 'active')).toBe('wen_cage');
    expect(npcPlace(wen, 'captive', (id) => (id === 'mq09' ? 'ready' : 'done'))).toBe('candlewick');
    expect(npcPlace(wen, 'candlewick', () => 'active')).toBe('candlewick');
    expect(parseNpcScript('npc:wen:captive')).toEqual(['wen', 'captive']);
    expect(parseNpcScript('give:tonic')).toBeNull();
    const cage = npcSpot(wen, 'wen_cage', (id) => POIS.find((p) => p.id === id), ['wen'])!;
    const river = poi('houses_river');
    expect(Math.hypot(cage.x - river.x, cage.z - river.z)).toBeLessThan(8);
    expect(cage.y).toBe(river.y);
  });

  it('records the world script keys and leaves the engine ones alone', () => {
    for (const k of ['happening:hap_raid', 'duel:open:act_duel_dandy_jim', 'queen:wakes', 'train:player_owned', 'pumps:running', 'mission:bell_silenced', 'horse:granted', 'ending:roll']) {
      expect(isRecordedScript(k), k).toBe(true);
    }
    for (const k of ['give:tonic', 'flag:x', 'npc:wen:captive', 'lariat:post']) expect(isRecordedScript(k), k).toBe(false);
  });

  it('discovery needs to be near and on the same level', () => {
    expect(inDiscoverRange(0, 0, 0, 20, 0, 5)).toBe(true);
    expect(inDiscoverRange(0, 0, 0, 30, 0, 0)).toBe(false);
    expect(inDiscoverRange(0, 0, 0, 5, 40, 0)).toBe(false);
  });
});

describe('a talk holds', () => {
  const still = { moved: 0, apart: 1.6, hurt: false, fight: false, dead: false };
  it('stays on while the two stand where it began', () => {
    expect(talkHolds(still)).toBe(true);
    expect(talkHolds({ ...still, moved: TALK.slip - 0.1 })).toBe(true);
  });
  it('ends when the drifter is carried off, they come apart, a blow lands, a fight starts or he dies', () => {
    expect(talkHolds({ ...still, moved: TALK.slip + 0.1 })).toBe(false);
    expect(talkHolds({ ...still, apart: TALK.apart + 0.1 })).toBe(false);
    expect(talkHolds({ ...still, hurt: true })).toBe(false);
    expect(talkHolds({ ...still, fight: true })).toBe(false);
    expect(talkHolds({ ...still, dead: true })).toBe(false);
  });
});

describe('places found on a walk are said in one line', () => {
  it('names one, two or three, and counts the rest', () => {
    expect(discoveryLine([{ name: 'Telegraph Office', post: false }], true)).toBe('Discovered: Telegraph Office');
    expect(discoveryLine([{ name: 'A', post: false }, { name: 'B', post: false }], true)).toBe('Discovered: A and B');
    expect(discoveryLine([{ name: 'A', post: false }, { name: 'B', post: false }, { name: 'C', post: false }], true)).toBe('Discovered: A, B and C');
    expect(discoveryLine(['A', 'B', 'C', 'D', 'E'].map((name) => ({ name, post: false })), true)).toBe('Discovered: A, B and 3 more');
  });

  it('says what a hitching post is for, the first time only', () => {
    expect(discoveryLine([{ name: 'North Trailhead', post: true }], true)).toBe('Discovered: North Trailhead. A hitching post: ride here from the map');
    expect(discoveryLine([{ name: 'North Trailhead', post: true }], false)).toBe('Discovered: North Trailhead');
    expect(discoveryLine([{ name: 'A', post: false }, { name: 'B', post: true }], true)).toBe('Discovered: A and B. B has a hitching post: ride here from the map');
  });
});
it('only announces places reached on foot or horseback, with warnings three levels up', () => {
  expect(hidePlaces(true, false, false, false)).toBe(true);
  expect(hidePlaces(false, true, false, false)).toBe(true);
  expect(hidePlaces(false, false, true, false)).toBe(true);
  expect(hidePlaces(false, false, false, true)).toBe(true);
  expect(hidePlaces(false, false, false, false)).toBe(false);
  expect(arriving(true, false, true, false)).toBe(false);
  expect(arriving(true, false, false, true)).toBe(false);
  expect(arriving(false, false, false, false)).toBe(false);
  expect(arriving(true, false, false, false)).toBe(true);
  expect(arriving(false, true, false, false)).toBe(true);
  expect(regionWarning('sorrow', 7)).toBe('Lv 10–12');
  expect(regionWarning('sorrow', 8)).toBeUndefined();
  expect(regionWarning('brasscap', 1)).toBeUndefined();
});

it('wakes looking toward the next thing to do, with room for the lens behind', () => {
  const me = { x: 10, z: 10 };
  expect(wakeYaw(me, { x: 60, z: 10 }, () => true)).toBeCloseTo(Math.PI / 2);
  // a wall behind: a little to one side of it
  expect(wakeYaw(me, { x: 60, z: 10 }, (a) => a > Math.PI / 2 + 0.3)).toBeCloseTo(Math.PI / 2 + 0.35);
  // walled in all round: toward it all the same; and already there: as they are
  expect(wakeYaw(me, { x: 60, z: 10 }, () => false)).toBeCloseTo(Math.PI / 2);
  expect(wakeYaw(me, { x: 11, z: 10 }, () => true)).toBeNull();
});
