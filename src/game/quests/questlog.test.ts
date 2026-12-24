import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bus, type GameEvents, type V3 } from '../../core/events';
import type { QuestDef, SaveData } from '../defs';
import { getDef, getItem, getNpc } from '../data';
import { QUESTS } from '../data/quests';
import { collectiblesOf } from '../data/collectibles';
import { poi } from '../../world/pois';
import { newGame, PlayerState } from '../rules/player-state';
import { killXp, totalXpAt } from '../rules/leveling';
import { SPAWNS } from '../data/spawns';
import { DUELS } from '../duel-logic';
import { BOSS_GATES } from './boss-items';
import { QuestLog } from './questlog';
import { trackerHtml } from '../rpg/tracker';
import { getActivity } from '../data/activities';

// ------------------------------------------------------------------ helpers

const seen: { type: string; payload: unknown }[] = [];
const watched: (keyof GameEvents)[] = ['quest:accepted', 'quest:progress', 'quest:objective', 'quest:completed', 'bounty:claimed', 'script', 'toast', 'banner'];

beforeEach(() => {
  bus.clear();
  seen.length = 0;
  for (const t of watched) bus.on(t, (p) => seen.push({ type: t, payload: p }));
});
afterEach(() => bus.clear());

const emitted = (type: string) => seen.filter((s) => s.type === type).map((s) => s.payload as Record<string, unknown>);

function at(poiId: string): V3 {
  const p = poi(poiId);
  return { x: p.x, y: p.y ?? 250, z: p.z };
}

function kill(defId: string, pos: V3 = { x: 0, y: 0, z: 0 }) {
  bus.emit('enemy:killed', { uid: 1, defId, level: 1, pos, rare: false, elite: false, boss: false });
}

function stateAt(level: number, save: SaveData = newGame()): PlayerState {
  save.level = level;
  return new PlayerState(save);
}

const base = (o: Partial<QuestDef> & { id: string }): QuestDef => ({
  name: o.id,
  kind: 'side',
  level: 1,
  requires: [],
  giver: 'larkin',
  turnIn: 'larkin',
  summary: 'A test quest for the engine.',
  offer: [{ who: 'larkin', text: `offer ${o.id}` }],
  progress: [{ who: 'larkin', text: `progress ${o.id}` }],
  complete: [{ who: 'larkin', text: `complete ${o.id}` }],
  objectives: [{ type: 'talk', npc: 'fitch', text: 'Talk to Fitch' }],
  rewards: { xp: 10, money: 5 },
  ...o,
});

// ------------------------------------------------------------------ engine

describe('QuestLog states and markers', () => {
  it('derives locked / available / low and gates accept on level', () => {
    const defs = [base({ id: 'a' }), base({ id: 'b', requires: ['a'] }), base({ id: 'c', level: 5, kind: 'main' })];
    const log = new QuestLog(stateAt(1), defs);
    expect(log.view('a')!.state).toBe('available');
    expect(log.view('b')!.state).toBe('locked');
    expect(log.view('c')!.state).toBe('available');
    expect(log.accept('b')).toBe(false);
    expect(log.accept('c')).toBe(false); // too low
    expect(log.marker('larkin')).toBe('available');
    expect(log.accept('a')).toBe(true);
    expect(log.view('a')!.state).toBe('active');
    expect(log.marker('larkin')).toBe('active');
    expect(log.marker('fitch')).toBe('ready'); // talk target
    expect(log.marker('odalys')).toBe('none');
  });

  it("shows a grey '!' for a quest above the player's level, yellow once levelled", () => {
    const st = stateAt(1);
    const log = new QuestLog(st, [base({ id: 'c', level: 2 })]);
    expect(log.marker('larkin')).toBe('low');
    const r = log.revision;
    st.gainXp(1000);
    expect(log.revision).toBeGreaterThan(r);
    expect(log.marker('larkin')).toBe('available');
  });

  it('auto-accepts quests given by "auto" and refuses to abandon them', () => {
    const log = new QuestLog(stateAt(1), [base({ id: 'start', giver: 'auto' })]);
    expect(log.view('start')!.state).toBe('active');
    expect(emitted('quest:accepted')).toEqual([{ questId: 'start' }]);
    expect(log.abandon('start')).toBe(false);
  });
});

describe('objectives', () => {
  it('counts kills with lists, prefix wildcards and regions', () => {
    const st = stateAt(1);
    const def = base({
      id: 'k',
      objectives: [
        { type: 'kill', enemy: ['coyote', 'ghost_coyote'], count: 2, text: 'Coyotes' },
        { type: 'kill', enemy: 'tin_*', count: 2, text: 'Tin', region: 'lazy_k' },
      ],
    });
    const log = new QuestLog(st, [def]);
    log.accept('k');
    kill('rattler');
    expect(log.view('k')!.objectives[0]!.count).toBe(0);
    expect([log.counting('coyote'), log.counting('rattler')]).toEqual([true, false]);
    kill('coyote');
    kill('ghost_coyote');
    expect(log.view('k')!.current).toBe(1);
    expect(emitted('quest:progress')).toContainEqual({ questId: 'k', objective: 0, count: 2, need: 2 });
    // Region by the kill's nearest POI...
    kill('tin_gunhand', at('brasscap'));
    expect(log.view('k')!.objectives[1]!.count).toBe(0);
    kill('tin_gunhand', at('lazy_k'));
    expect(log.view('k')!.objectives[1]!.count).toBe(1);
    // ...or by the region the player last entered.
    bus.emit('region:entered', { regionId: 'lazy_k' });
    kill('tin_sergeant', at('brasscap'));
    expect(log.view('k')!.state).toBe('ready');
  });

  it('honours a regionAt resolver when given', () => {
    const log = new QuestLog(stateAt(1), [base({ id: 'k', objectives: [{ type: 'kill', enemy: 'coyote', count: 1, text: 'x', region: 'needles' }] })]);
    log.regionAt = (p) => (p.x === 0 ? 'stage_road' : 'needles');
    log.accept('k');
    bus.emit('region:entered', { regionId: 'needles' });
    kill('coyote', { x: 0, y: 0, z: 0 });
    expect(log.view('k')!.state).toBe('active');
    kill('coyote', at('brasscap'));
    expect(log.view('k')!.state).toBe('ready');
  });

  it('counts items already in the bags and items gained later', () => {
    const st = stateAt(1);
    st.giveItem('coyote_pelt', 2);
    const def = base({
      id: 'c',
      objectives: [
        { type: 'talk', npc: 'fitch', text: 'Talk' },
        { type: 'collect', item: 'coyote_pelt', count: 3, text: 'Pelts' },
      ],
    });
    const log = new QuestLog(st, [def]);
    log.accept('c');
    bus.emit('npc:talked', { npcId: 'fitch' });
    expect(log.view('c')!.objectives[1]).toMatchObject({ count: 2, need: 3, done: false });
    st.takeItem('coyote_pelt', 1);
    expect(log.view('c')!.objectives[1]!.count).toBe(1);
    st.giveItem('coyote_pelt', 2);
    expect(log.view('c')!.state).toBe('ready');
  });

  it('completes reach objectives by position (2D radius, vertical band) and by region / poi events', () => {
    const def = base({
      id: 'r',
      objectives: [
        { type: 'reach', poi: 'mission', text: 'Bell tower' },
        { type: 'reach', poi: 'perdition', text: 'Perdition' },
        { type: 'reach', poi: 'needles', text: 'Needles' },
      ],
    });
    const log = new QuestLog(stateAt(1), [def]);
    log.accept('r');
    const m = poi('mission');
    log.update(0.1, { x: m.x + 5, y: m.y! - 40, z: m.z }); // right place, wrong height
    expect(log.view('r')!.current).toBe(0);
    log.update(0.1, { x: m.x + 13, y: m.y!, z: m.z }); // just outside
    expect(log.view('r')!.current).toBe(0);
    log.update(0.1, { x: m.x + 8, y: m.y! + 10, z: m.z + 8 });
    expect(log.view('r')!.current).toBe(1);
    bus.emit('region:entered', { regionId: 'perdition' });
    expect(log.view('r')!.current).toBe(2);
    bus.emit('poi:discovered', { poiId: 'needles' });
    expect(log.view('r')!.state).toBe('ready');
  });

  it('matches event objectives by key across payload fields and ignores losses', () => {
    const def = base({
      id: 'e',
      objectives: [
        { type: 'event', event: 'duel:finished', key: 'act_duel_x', text: 'Duel' },
        { type: 'event', event: 'script', key: 'lariat:post', count: 2, text: 'Posts' },
        { type: 'event', event: 'train:captured', text: 'Train' },
      ],
    });
    const log = new QuestLog(stateAt(1), [def]);
    log.accept('e');
    bus.emit('duel:finished', { duelId: 'act_duel_x', won: false, reaction: 0.3 });
    bus.emit('duel:finished', { duelId: 'act_duel_y', won: true, reaction: 0.3 });
    expect(log.view('e')!.current).toBe(0);
    bus.emit('duel:finished', { duelId: 'act_duel_x', won: true, reaction: 0.2 });
    expect(log.view('e')!.current).toBe(1);
    bus.emit('script', { key: 'lariat:post' });
    bus.emit('script', { key: 'other' });
    expect(log.view('e')!.objectives[1]!.count).toBe(1);
    bus.emit('script', { key: 'lariat:post' });
    bus.emit('train:captured', {});
    expect(log.view('e')!.state).toBe('ready');
  });

  it('only advances the current objective, in order', () => {
    const def = base({
      id: 'o',
      objectives: [
        { type: 'interact', id: 'gate', text: 'Gate' },
        { type: 'talk', npc: 'fitch', text: 'Fitch' },
      ],
    });
    const log = new QuestLog(stateAt(1), [def]);
    log.accept('o');
    bus.emit('npc:talked', { npcId: 'fitch' });
    expect(log.view('o')!.current).toBe(0);
    bus.emit('interact', { id: 'gate', kind: 'door' });
    expect(emitted('quest:objective')).toEqual([{ questId: 'o', objective: 0 }]);
    bus.emit('npc:talked', { npcId: 'fitch' });
    expect(log.view('o')!.state).toBe('ready');
    expect(log.view('o')!.current).toBe(2);
    expect(log.view('o')!.objectives.every((x) => x.done)).toBe(true);
  });

  it('keeps a boss killed before its turn (it does not come back), and only a boss', () => {
    const def = base({
      id: 'o',
      objectives: [
        { type: 'kill', enemy: 'acolyte', count: 2, text: 'Acolytes' },
        { type: 'kill', enemy: 'acolyte', count: 1, text: 'One more' },
        { type: 'kill', enemy: 'boss_deacon', count: 1, text: 'The Deacon' },
        { type: 'talk', npc: 'fitch', text: 'Fitch' },
      ],
    });
    const st = stateAt(1);
    const log = new QuestLog(st, [def]);
    log.accept('o');
    kill('boss_deacon');
    expect(log.view('o')!.current).toBe(0);
    kill('acolyte');
    kill('acolyte');
    // the next acolyte is still to be killed; after it, the Deacon is already down
    expect(log.view('o')!.current).toBe(1);
    kill('acolyte');
    expect(log.view('o')!.current).toBe(3);
    // and it survives a reload
    const again = new QuestLog(new PlayerState(JSON.parse(JSON.stringify(st.save)) as SaveData), [def]);
    expect(again.view('o')!.current).toBe(3);
  });
});

describe('turn-in, rewards and scripts', () => {
  it('takes quest items, pays xp, money and the chosen item, then runs onComplete', () => {
    const st = stateAt(1);
    const def = base({
      id: 't',
      objectives: [{ type: 'collect', item: 'mission_key', count: 1, text: 'Key' }],
      rewards: { xp: 100, money: 20, items: [{ id: 'tonic', count: 2 }], choice: ['rev_navy', 'lever_brass'] },
      onAccept: ['give:mission_key', 'flag:opened=gate', 'world:thing'],
      onComplete: ['done:thing', 'take:tonic:1'],
    });
    const log = new QuestLog(st, [def]);
    const money = st.money;
    log.accept('t');
    expect(st.getFlag('opened')).toBe('gate');
    expect(log.view('t')!.state).toBe('ready'); // the key from onAccept counts at once
    expect(log.turnIn('t', 'lever_brass')).toBe(true);
    expect(st.hasItem('mission_key')).toBe(false);
    expect(st.inv.count('tonic')).toBe(1);
    expect(st.inv.count('lever_brass')).toBe(1);
    expect(st.inv.count('rev_navy')).toBe(0);
    expect(st.money).toBe(money + 20);
    expect(st.xp).toBe(100);
    expect(log.view('t')!.state).toBe('done');
    expect(emitted('quest:completed')).toEqual([{ questId: 't' }]);
    const keys = emitted('script').map((s) => s.key);
    expect(keys).toEqual(['give:mission_key', 'flag:opened=gate', 'world:thing', 'done:thing', 'take:tonic:1']);
    // quest:completed goes out before the onComplete scripts.
    const order = seen.map((s) => s.type);
    expect(order.lastIndexOf('quest:completed')).toBeLessThan(order.lastIndexOf('script'));
    expect(log.turnIn('t')).toBe(false);
  });

  it('defaults the choice to the first option', () => {
    const st = stateAt(1);
    const log = new QuestLog(st, [base({ id: 't', objectives: [{ type: 'interact', id: 'x', text: 'x' }], rewards: { xp: 1, money: 0, choice: ['rev_navy', 'lever_brass'] } })]);
    log.accept('t');
    bus.emit('interact', { id: 'x', kind: 'x' });
    expect(log.turnIn('t', 'not_offered')).toBe(true);
    expect(st.inv.count('rev_navy')).toBe(1);
  });

  it('full bags never block a hand-in: the reward is held and arrives when there is room', () => {
    const st = stateAt(1);
    st.inv.capacity = st.inv.used;
    const log = new QuestLog(st, [base({ id: 't', objectives: [{ type: 'interact', id: 'x', text: 'x' }], rewards: { xp: 1, money: 0, items: [{ id: 'lever_brass', count: 1 }, { id: 'dynamite_stick', count: 2 }] } })]);
    log.accept('t');
    bus.emit('interact', { id: 'x', kind: 'x' });
    expect(log.turnIn('t')).toBe(true);
    expect(log.view('t')!.state).toBe('done');
    expect(emitted('toast').some((t) => t.kind === 'warn')).toBe(true);
    expect(st.owed()).toEqual([{ id: 'lever_brass', count: 1 }, { id: 'dynamite_stick', count: 2 }]);
    // held in the save, so a reload keeps it
    expect(st.save.flags['owed:lever_brass']).toBe(1);
    st.inv.capacity += 1;
    st.update(1);
    expect(st.inv.count('lever_brass')).toBe(1);
    expect(st.owed()).toEqual([{ id: 'dynamite_stick', count: 2 }]);
    st.inv.capacity += 1;
    st.update(1);
    expect(st.inv.count('dynamite_stick')).toBe(2);
    expect(st.owed()).toEqual([]);
  });

  it('whatever any quest hands over or asks for gets to you with full bags, in every quest, job and bounty', () => {
    const lost: string[] = [];
    let seen = 0;
    /** Bags with no room at all; the hands empty, or with the starting gear in them. */
    const full = (level: number, bare: boolean): PlayerState => {
      const st = stateAt(level);
      if (bare) for (const k of Object.keys(st.save.equipped) as (keyof SaveData['equipped'])[]) if (k !== 'melee') st.save.equipped[k] = null;
      while (st.inv.free > 0) st.giveItem('rev_navy', 1);
      return st;
    };
    for (const q of QUESTS)
      for (const bare of [true, false]) {
        const st = full(q.level, bare);
        const log = new QuestLog(st, [{ ...q, requires: [], giver: 'ada' }]);
        expect(log.accept(q.id), q.id).toBe(true);
        for (const key of q.onAccept ?? []) {
          if (!key.startsWith('give:')) continue;
          seen++;
          const item = key.split(':')[1]!;
          const does = getDef(item)!;
          // in the bags or in hand; or, for a gun, the hand has one already
          const armed = 'slot' in does && does.slot === 'ranged' && !!st.save.equipped.ranged;
          if (!st.hasItem(item) && !armed) lost.push(`${q.id} hands over ${item}`);
        }
        for (const o of q.objectives) {
          if (o.type !== 'collect') continue;
          seen++;
          // (as it is picked up: what does not fit stays where it lies)
          if (st.giveItem(o.item, o.count) > 0) lost.push(`${q.id} asks for ${o.item}`);
        }
      }
    expect(seen).toBeGreaterThan(20);
    expect([...new Set(lost)]).toEqual([]);
  });

  it('full bags never keep a quest item out, and one takes no room from anything else', () => {
    // (reloaded with full bags, the spectacles and the switch key were never given back, whatever was sold after)
    for (const [def, id, i, item] of [['mq09', 'mq10', 6, 'engineers_spectacles'], ['mq12', 'mq13', 0, 'switch_key']] as const) {
      const save = newGame();
      save.quests[def] = { state: 'done', objective: 99, count: 0 };
      save.quests[id] = { state: 'active', objective: i, count: 0 };
      const st = stateAt(20, save);
      while (st.inv.free > 0) st.giveItem('tonic', 1);
      const log = new QuestLog(st);
      expect(st.inv.has(item), item).toBe(true);
      expect(log.objectiveIndex(id), id).not.toBe(i);
      expect(st.inv.used, 'slots').toBe(st.inv.capacity);
      log.dispose();
    }
    const st = stateAt(1);
    st.inv.capacity = st.inv.used;
    for (const q of QUESTS) for (const o of q.objectives) if (o.type === 'collect' && getItem(o.item)?.kind === 'quest') expect(st.giveItem(o.item, 1), o.item).toBe(0);
    expect(st.inv.free).toBe(0);
  });

  it('a quest gift of a gun goes into an empty hand, and waits only if the hand and the bags are full', () => {
    const st = stateAt(2);
    const log = new QuestLog(st, [base({ id: 'g', onAccept: ['give:rev_navy'] })]);
    log.accept('g');
    expect(st.save.equipped.ranged).toBe('rev_navy');
    expect(st.inv.count('rev_navy')).toBe(0);
    const full = stateAt(2);
    full.inv.capacity = full.inv.used;
    const log2 = new QuestLog(full, [base({ id: 'g', onAccept: ['give:rev_navy'] })]);
    log2.accept('g');
    expect(full.save.equipped.ranged).toBe('rev_navy');
    expect(full.inv.free).toBe(0);
    // something in that hand already, and no room: it waits
    const both = stateAt(9);
    both.wearIfFree('rev_peacemaker');
    both.save.equipped.ranged2 ??= 'rev_navy';
    both.inv.capacity = both.inv.used;
    new QuestLog(both, [base({ id: 'g', onAccept: ['give:rev_navy'] })]).accept('g');
    expect(both.owed()).toEqual([{ id: 'rev_navy', count: 1 }]);
  });

  it("Rosa's lariat is in hand when her lesson starts, however full the bags, and in a save where it was left waiting", () => {
    const st = stateAt(11);
    st.inv.capacity = st.inv.used;
    new QuestLog(st, [base({ id: 'r', onAccept: ['give:lariat_reata'] })]).accept('r');
    expect(st.save.equipped.tool).toBe('lariat_reata');
    const old = stateAt(11);
    old.inv.capacity = old.inv.used;
    old.owe('lariat_reata', 1);
    old.deliverOwed();
    expect(old.save.equipped.tool).toBe('lariat_reata');
    expect(old.owed()).toEqual([]);
  });

  it('completes auto turn-ins at once and claims bounties', () => {
    const st = stateAt(5);
    const def = base({ id: 'b', kind: 'bounty', giver: 'board', turnIn: 'auto', objectives: [{ type: 'kill', enemy: 'elite_dandy_jim', count: 1, text: 'Jim' }] });
    const log = new QuestLog(st, [def]);
    expect(log.board().map((q) => q.id)).toEqual(['b']);
    expect(log.marker('board')).toBe('available');
    log.accept('b');
    kill('elite_dandy_jim');
    expect(log.view('b')!.state).toBe('done');
    expect(emitted('bounty:claimed')).toEqual([{ bountyId: 'b' }]);
    expect(log.board()).toEqual([]);
  });

  it('accept: script keys take another quest along regardless of level', () => {
    const defs = [base({ id: 'main', kind: 'main', onAccept: ['accept:poster'] }), base({ id: 'poster', kind: 'bounty', giver: 'board', level: 9 })];
    const log = new QuestLog(stateAt(1), defs);
    log.accept('main');
    expect(log.view('poster')!.state).toBe('active');
  });

  it("settles a poster taken again after its one kill was spent, on taking it or on loading the save", () => {
    // lose the first draw, give the poster up, win the duel, take the poster again
    const save = newGame();
    for (const id of ['mq01', 'mq02', 'mq03']) save.quests[id] = { state: 'done', objective: 99, count: 0 };
    save.quests.mq04 = { state: 'active', objective: 1, count: 0 };
    const st = stateAt(10, save);
    const log = new QuestLog(st);
    bus.emit('script', { key: 'scene:dollar' });
    expect(log.stateOf('bounty_dandy_jim')).toBe('active');
    expect(log.abandon('bounty_dandy_jim')).toBe(true);
    kill('elite_dandy_jim', at('saloon'));
    st.setFlag('duel:done:act_duel_dandy_jim', 1);
    bus.emit('duel:finished', { won: true, duelId: 'act_duel_dandy_jim' } as never);
    expect(log.stateOf('mq04')).toBe('ready');
    const purse = st.money;
    expect(log.accept('bounty_dandy_jim')).toBe(true);
    expect(log.stateOf('bounty_dandy_jim')).toBe('done');
    // (his hat; the county's forty is paid once, across Ada's desk)
    expect(st.money).toBe(purse);
    expect(st.hasItem('hat_drummer_bowler')).toBe(true);
    log.turnIn('mq04', 'rev_peacemaker');
    expect(st.money).toBe(purse + log.def('mq04')!.rewards.money!);

    // a save already hung up on it
    const stuck = structuredClone(st.save);
    stuck.quests.bounty_dandy_jim = { state: 'active', objective: 0, count: 0 };
    log.dispose();
    expect(new QuestLog(new PlayerState(stuck)).stateOf('bounty_dandy_jim')).toBe('done');
  });

  it('every poster for somebody who dies only once can still be settled after they have', () => {
    for (const q of QUESTS.filter((x) => x.kind === 'bounty')) {
      const o = q.objectives[0]!;
      if (o.type !== 'kill') continue;
      const id = [o.enemy].flat()[0]!;
      const duel = DUELS.find((d) => d.enemy === id);
      const gate = BOSS_GATES.get(id);
      if (!duel && !gate) continue;
      const save = newGame();
      for (const d of QUESTS) if (d.kind === 'main') save.quests[d.id] = { state: 'done', objective: 99, count: 0 };
      const st = stateAt(20, save);
      st.setFlag(duel ? `duel:done:${duel.id}` : gate!, 1);
      const log = new QuestLog(st);
      expect(log.accept(q.id), q.id).toBe(true);
      expect(log.stateOf(q.id), q.id).toBe('done');
      log.dispose();
    }
  });

  it('does not offer a quest another takes along before that one is taken', () => {
    const defs = [base({ id: 'main', kind: 'main', onAccept: ['accept:poster'] }), base({ id: 'poster', kind: 'bounty', giver: 'board' })];
    const log = new QuestLog(stateAt(1), defs);
    expect(log.view('poster')!.state).toBe('locked');
    expect(log.board()).toEqual([]);
    expect(log.accept('poster')).toBe(false);
    log.accept('main');
    expect(log.view('poster')!.state).toBe('active');
    // given up with its main quest still in hand, it goes back on the board
    log.abandon('poster');
    expect(log.board().map((v) => v.id)).toEqual(['poster']);
  });

  it('abandon forgets progress and hands back quest items it gave out', () => {
    const st = stateAt(1);
    const log = new QuestLog(st, [base({ id: 'q', onAccept: ['give:lift_key'] })]);
    log.accept('q');
    expect(st.hasItem('lift_key')).toBe(true);
    expect(log.abandon('q')).toBe(true);
    expect(st.hasItem('lift_key')).toBe(false);
    expect(log.view('q')!.state).toBe('available');
    expect(log.abandon('q')).toBe(false);
  });
});

describe('conversations', () => {
  it('turn-ins first, then progress beats, then offers (main first), then idle', () => {
    const defs = [
      base({ id: 'side1', level: 1, kind: 'side' }),
      base({ id: 'main1', level: 1, kind: 'main', objectives: [{ type: 'interact', id: 'x', text: 'x' }] }),
    ];
    const log = new QuestLog(stateAt(1), defs);
    log.rng = () => 0;
    let c = log.talk('larkin');
    expect(c.lines.map((l) => l.text)).toEqual(['offer main1']);
    expect(c.offers.map((o) => o.id)).toEqual(['main1', 'side1']);
    log.accept('main1');
    c = log.talk('larkin');
    expect(c.lines.map((l) => l.text)).toEqual(['progress main1']);
    expect(c.offers).toEqual([]);
    bus.emit('interact', { id: 'x', kind: 'x' });
    c = log.talk('larkin');
    expect(c.lines.map((l) => l.text)).toEqual(['complete main1']);
    expect(c.turnIns.map((q) => q.id)).toEqual(['main1']);
    log.turnIn('main1');
    log.accept('side1');
    bus.emit('npc:talked', { npcId: 'fitch' });
    log.turnIn('side1');
    c = log.talk('larkin');
    expect(c.lines).toEqual([{ who: 'larkin', id: '71.01', text: getNpc('larkin')!.idle[0] }]);
    expect(log.talk('fitch').shop).toBe('shop_gunsmith');
  });

  it('gives each NPC their own beat of the progress lines, also right after npc:talked', () => {
    const def = base({
      id: 'beats',
      objectives: [
        { type: 'talk', npc: 'fitch', text: 'Fitch' },
        { type: 'interact', id: 'x', text: 'x' },
      ],
      progress: [
        { who: 'larkin', text: 'L1' },
        { who: 'player', text: 'P1' },
        { who: 'fitch', text: 'F1' },
        { who: 'player', text: 'P2' },
        { who: 'fitch', text: 'F2' },
      ],
    });
    const log = new QuestLog(stateAt(1), [def]);
    log.accept('beats');
    expect(log.talk('larkin').lines.map((l) => l.text)).toEqual(['L1', 'P1']);
    // Interaction system fires npc:talked before asking what to say.
    bus.emit('npc:talked', { npcId: 'fitch' });
    expect(log.talk('fitch').lines.map((l) => l.text)).toEqual(['F1', 'P2', 'F2']);
    expect(log.talk('fitch').lines.map((l) => l.text)).not.toContain('F1');
  });
});

describe('tracking and waypoints', () => {
  it('tracks up to three: main first, then most recent', () => {
    const defs = ['s1', 's2', 's3'].map((id) => base({ id })).concat(base({ id: 'm', kind: 'main' }));
    const log = new QuestLog(stateAt(1), defs);
    for (const id of ['s1', 's2', 'm', 's3']) log.accept(id);
    expect(log.tracked().map((q) => q.id)).toEqual(['m', 's3', 's2']);
    expect(log.list('active').map((q) => q.id)).toEqual(['m', 's1', 's2', 's3']);
  });

  it('points at the current objective, the turn-in NPC, or the next main quest giver', () => {
    const def = base({
      id: 'w',
      kind: 'main',
      objectives: [
        { type: 'kill', enemy: 'coyote', count: 1, text: 'Coyote', region: 'stage_road' },
        { type: 'interact', id: 'gate', text: 'Gate', where: 'mission_gate' },
        { type: 'talk', npc: 'jubal', text: 'Jubal' },
      ],
    });
    const next = base({ id: 'w2', kind: 'main', giver: 'wicks', requires: ['w'] });
    const log = new QuestLog(stateAt(1), [def, next]);
    expect(log.waypoints()[0]).toMatchObject({ questId: 'w', npc: 'larkin', poi: 'sheriff_office' });
    log.accept('w');
    // (on the nearest of them, not on the gate they are said to be near)
    const pack = log.waypoints()[0]!;
    expect(pack).toMatchObject({ questId: 'w', label: 'Coyote', poi: 'north_trailhead' });
    expect(Math.min(...SPAWNS.filter((x) => x.def === 'coyote').map((x) => Math.hypot(x.x - pack.x, x.z - pack.z)))).toBeLessThan(0.1);
    kill('coyote', at('north_trailhead'));
    expect(log.waypoints()[0]).toMatchObject({ poi: 'mission_gate', label: 'Gate' });
    bus.emit('interact', { id: 'gate', kind: 'door' });
    expect(log.waypoints()[0]).toMatchObject({ poi: 'perdition', npc: 'jubal', y: 123 });
    bus.emit('npc:talked', { npcId: 'jubal' });
    expect(log.waypoints()[0]).toMatchObject({ poi: 'sheriff_office', npc: 'larkin' });
    log.turnIn('w');
    expect(log.waypoints()[0]).toMatchObject({ questId: 'w2', npc: 'wicks' });
  });

  it('points a waypoint to a person at where the world says they stand, when it knows', () => {
    const def = base({ id: 'w', kind: 'main', objectives: [{ type: 'talk', npc: 'jubal', text: 'Jubal' }] });
    const next = base({ id: 'w2', kind: 'main', giver: 'wicks', requires: ['w'] });
    const log = new QuestLog(stateAt(1), [def, next]);
    const spots: Record<string, V3> = { larkin: { x: 219.4, y: 30.3, z: 57.2 }, jubal: { x: 1, y: 2, z: 3 } };
    log.npcAt = (id) => spots[id];
    // the giver of the next main quest, on her boardwalk
    expect(log.waypoints()[0]).toMatchObject({ questId: 'w', npc: 'larkin', poi: 'sheriff_office', x: 219.4, y: 30.3, z: 57.2 });
    log.accept('w');
    // a talk objective, on the person
    expect(log.waypoints()[0]).toMatchObject({ npc: 'jubal', poi: 'perdition', x: 1, y: 2, z: 3 });
    bus.emit('npc:talked', { npcId: 'jubal' });
    // the hand-in, on her again
    expect(log.waypoints()[0]).toMatchObject({ npc: 'larkin', x: 219.4, z: 57.2 });
    log.turnIn('w');
    // nobody known for wicks: his POI, as before
    const wicks = log.waypoints()[0]!;
    expect(wicks).toMatchObject({ questId: 'w2', npc: 'wicks' });
    expect(spots.wicks).toBeUndefined();
    expect(wicks.x).not.toBe(219.4);
  });

  it('mq01 to mq02 from a new game: the tracker names Fitch, the Navies are in hand, the bottles waypoint is on the post', () => {
    const st = new PlayerState(newGame());
    const log = new QuestLog(st, QUESTS);
    log.update(0, at('north_trailhead'));
    expect(log.tracked()[0]).toMatchObject({ id: 'mq01', state: 'active' });
    // play mq01 through
    bus.emit('script', { key: 'opening:hand' });
    bus.emit('npc:talked', { npcId: 'sato' });
    bus.emit('ride:ended', { kind: 'lift', id: 'long_drop' });
    bus.emit('npc:talked', { npcId: 'amos' });
    log.update(0, at('saloon'));
    bus.emit('npc:talked', { npcId: 'larkin' });
    expect(log.view('mq01')!.state).toBe('ready');
    expect(log.turnIn('mq01')).toBe(true);
    // just after the hand-in the tracker is not blank: it names who gives the next step
    const next = log.tracked()[0]!;
    expect(next).toMatchObject({ id: 'mq02', state: 'available', giver: 'fitch' });
    expect(trackerHtml(log.tracked(), st.level)).toContain('See Gideon Fitch, two doors down from the jail');
    expect(log.accept('mq02')).toBe(true);
    // the loaned Navies are in hand, so the fence will take them
    expect(st.weapon('ranged')?.id).toBe('rev_navy');
    // Amos is at the fence before you are
    expect(emitted('script').map((s) => s.key)).toContain('npc:amos:amos_fence');
    for (let i = 0; i < 3; i++) kill('coyote', at('north_trailhead'));
    log.update(0, at('pruitt_homestead'));
    bus.emit('npc:talked', { npcId: 'pruitt' });
    expect(log.view('mq02')!.current).toBe(3);
    // the waypoint stands on the fence's start post, not the middle of the homestead
    const wp = log.waypoints()[0]!;
    const post = getActivity('act_bottles')!.start;
    expect([wp.x, wp.z]).toEqual([post.x, post.z]);
    bus.emit('activity:finished', { activityId: 'act_bottles', score: 9, best: true });
    expect(log.view('mq02')!.current).toBe(4);
  });

  it('the tracker asks for a level when the next main quest wants one', () => {
    const html = trackerHtml([{ ...new QuestLog(stateAt(1), QUESTS).view('mq03')!, state: 'available' }], 3);
    expect(html).toContain('Reach level 4, then see Ada Larkin');
  });

  it('lists world pickups for collect objectives no loot table covers', () => {
    const def = base({
      id: 'p',
      objectives: [
        { type: 'collect', item: 'deacons_ledger', count: 1, text: 'Dropped by the Deacon', where: 'mission' },
        { type: 'collect', item: 'mission_key', count: 1, text: 'Key', where: 'boot_hill' },
      ],
    });
    const st = stateAt(1);
    const log = new QuestLog(st, [def]);
    log.accept('p');
    expect(log.pickups()).toEqual([]);
    st.giveItem('deacons_ledger');
    expect(log.pickups()).toEqual([{ questId: 'p', item: 'mission_key', count: 1, poi: 'boot_hill' }]);
  });
});

describe('save and reload', () => {
  it('a QuestLog rebuilt from the saved data shows exactly the same thing', () => {
    const st = new PlayerState(newGame());
    st.save.quests = { mq01: { state: 'done', objective: 6, count: 0 }, mq02: { state: 'active', objective: 0, count: 0 } };
    const log = new QuestLog(st);
    bus.emit('region:entered', { regionId: 'stage_road' });
    kill('coyote', at('north_trailhead'));
    kill('coyote', at('north_trailhead'));
    st.gainXp(totalXpAt(6));
    log.accept('sq_dead_air');

    const snapshot = (l: QuestLog) => ({
      views: QUESTS.map((q) => l.view(q.id)),
      tracked: l.tracked(),
      waypoints: l.waypoints(),
      board: l.board(),
      markers: ['larkin', 'fitch', 'pruitt', 'wicks', 'board'].map((n) => l.marker(n)),
    });
    const before = snapshot(log);
    const json = JSON.parse(JSON.stringify(st.save)) as SaveData;
    log.dispose();
    bus.clear();
    const reloaded = new QuestLog(new PlayerState(json));
    expect(snapshot(reloaded)).toEqual(before);
    expect(reloaded.view('mq02')!.objectives[0]).toMatchObject({ count: 2, need: 3 });
  });

  it('dispose stops listening', () => {
    const log = new QuestLog(stateAt(1), [base({ id: 'd', objectives: [{ type: 'interact', id: 'x', text: 'x' }] })]);
    log.accept('d');
    log.dispose();
    bus.emit('interact', { id: 'x', kind: 'x' });
    expect(log.view('d')!.state).toBe('active');
  });
});

// ------------------------------------------------------------------ content playthrough

describe('the whole catalogue plays through the engine', () => {
  /** Do whatever the current objective asks, the way the world would report it. */
  function satisfy(log: QuestLog, st: PlayerState, id: string): void {
    const def = QUESTS.find((q) => q.id === id)!;
    for (let guard = 0; guard < 50 && log.view(id)!.state === 'active'; guard++) {
      const o = def.objectives[log.view(id)!.current]!;
      switch (o.type) {
        case 'kill': {
          const enemy = (Array.isArray(o.enemy) ? o.enemy[0]! : o.enemy).replace('*', '');
          if (o.region) bus.emit('region:entered', { regionId: o.region });
          for (let i = 0; i < o.count; i++) kill(enemy, o.where ? at(o.where) : { x: 0, y: 0, z: 0 });
          break;
        }
        case 'collect':
          if (o.item === 'brass_cap') st.save.collected.push(...collectiblesOf(o.item).slice(0, o.count).map(c => c.id));
          st.giveItem(o.item, o.count - st.inv.count(o.item));
          break;
        case 'talk':
          bus.emit('npc:talked', { npcId: o.npc });
          break;
        case 'reach':
          log.update(0.1, at(o.poi));
          break;
        case 'interact':
          bus.emit('interact', { id: o.id, kind: 'quest' });
          break;
        case 'event':
          for (let i = 0; i < (o.count ?? 1); i++) {
            const k = o.key;
            (bus.emit as (t: string, p: unknown) => void)(o.event, { key: k, id: k, duelId: k, activityId: k, kind: k, won: true, success: true, car: 0, score: 1, best: true, reaction: 0.2 });
          }
          break;
      }
    }
  }

  it('every quest can be accepted, finished and handed in, and the story ends at the Queen', () => {
    const st = new PlayerState(newGame());
    st.inv.capacity = 200;
    const log = new QuestLog(st);
    expect(log.view('mq01')!.state).toBe('active');
    for (let round = 0; round < 200; round++) {
      const open = QUESTS.filter((q) => {
        const s = log.view(q.id)!.state;
        return s === 'available' || s === 'active' || s === 'ready';
      });
      if (!open.length) break;
      for (const q of open) {
        if (st.level < q.level) st.gainXp(totalXpAt(q.level) - totalXpAt(st.level) - st.xp);
        if (log.view(q.id)!.state === 'available') expect(log.accept(q.id), q.id).toBe(true);
        satisfy(log, st, q.id);
        if (log.view(q.id)!.state === 'ready') {
          expect(log.talk(q.turnIn).turnIns.map((t) => t.id), q.id).toContain(q.id);
          expect(log.turnIn(q.id), q.id).toBe(true);
        }
        expect(log.view(q.id)!.state, q.id).toBe('done');
      }
    }
    expect(QUESTS.filter((q) => log.view(q.id)!.state !== 'done').map((q) => q.id)).toEqual([]);
    expect(st.getFlag('queen_dead')).toBe(1);
    expect(emitted('script').map((s) => s.key)).toContain('scene:count');
    // Quest items handed out or collected along the way are gone again.
    const leftovers = st.save.bags.filter((b) => ['mission_key', 'lift_key', 'lift_token', 'hideout_map', 'lazy_k_deed', 'throttle_key', 'pump_valve', 'switch_key', 'engineers_spectacles'].includes(b.id));
    expect(leftovers).toEqual([]);
  });
});

it('keeps chance events off the Longrope on the way to Walt, without claiming the whole region', () => {
  const save = newGame();
  for (const id of ['mq01','mq02']) save.quests[id] = { state:'done', objective:9, count:0 };
  save.quests.mq03 = { state:'active', objective:1, count:0 };
  const log = new QuestLog(stateAt(5, save));
  for (const [x,z] of [[374,75],[381,92],[403,150],[436,225]] as const)
    expect(log.mainHolds({x,y:255,z})).toBe(true);
  expect(log.mainHolds({x:295,y:245,z:150})).toBe(false);
});

it('nobody says the same small talk twice running, and what they are about to say is known beforehand', () => {
  const log = new QuestLog(new PlayerState(newGame()));
  let was = '';
  for (let i = 0; i < 30; i++) {
    const next = log.maySay('doc');
    const said = log.talk('doc').lines[0]!.id!;
    expect(said).toBe(next);
    expect(said).not.toBe(was);
    was = said;
  }
  log.dispose();
});

it('nobody makes small talk between the shot that kills Amos and telling Ada, nor in a raid', () => {
  const save = newGame();
  save.level = 6;
  for (const id of ['mq01', 'mq02', 'mq03']) save.quests[id] = { state: 'done', objective: 9, count: 0 };
  save.quests.mq04 = { state: 'active', objective: 1, count: 0 };
  const log = new QuestLog(new PlayerState(save));
  const idles = (id: string) => log.talk(id).lines.filter((l) => getNpc(id)!.idle.includes(l.text ?? '')).length;
  expect(idles('odalys')).toBe(1);
  save.quests.mq04 = { state: 'active', objective: 2, count: 0 };
  expect(idles('odalys')).toBe(0);
  save.quests.mq04 = { state: 'ready', objective: 3, count: 0 };
  expect(idles('odalys')).toBe(0);
  save.quests.mq04 = { state: 'done', objective: 3, count: 0 };
  expect(idles('odalys')).toBe(1);
  log.hush = () => true;
  expect(idles('odalys')).toBe(0);
});

describe('the line and the arrow while the raid is on', () => {
  /** Level 9, the Long Drop done: the next main quest wants level 10, and Mags has work. */
  const evening = (level: number) => {
    const save = newGame();
    for (const id of ['mq01', 'mq02', 'mq03', 'mq04', 'mq05', 'mq06']) save.quests[id] = { state: 'done', objective: 9, count: 0 };
    const log = new QuestLog(stateAt(level, save));
    expect(log.talk('mags').offers.map((q) => q.id)).toContain('sq_raid');
    expect(log.accept('sq_raid')).toBe(true);
    return log;
  };
  const line = (log: QuestLog, level: number) => trackerHtml(log.tracked(), level, true);

  it.each([9, 10])('taken from Mags at level %i, they speak of the raid', (level) => {
    const log = evening(level);
    log.pointAt({ questId: '', label: 'Tin Hand Raid', x: 228, z: 42 }, 'hap_raid');
    expect(line(log, level)).toContain('Hold Main Street');
    const [first, ...rest] = log.waypoints();
    expect([first!.questId, first!.x, first!.z]).toEqual(['sq_raid', 228, 42]);
    // (and it is on the map once)
    expect(rest.some((w) => w.x === 228 && w.z === 42)).toBe(false);
    log.pointAt(null);
    // over, and not won: whoever can take the next of the story is shown to it, whoever cannot has work in hand
    expect(line(log, level)).toContain(level < 10 ? 'Hold Main Street' : 'Rosa Vega');
  });

  it('a main quest in hand gives way to it too, and has its place back after', () => {
    const log = evening(10);
    expect(log.accept('mq07')).toBe(true);
    expect(log.waypoints()[0]!.questId).toBe('mq07');
    log.pointAt({ questId: '', label: 'Tin Hand Raid', x: 228, z: 42 }, 'hap_raid');
    expect(log.waypoints()[0]!.questId).toBe('sq_raid');
    log.pointAt(null);
    expect(log.waypoints()[0]!.questId).toBe('mq07');
  });
});
