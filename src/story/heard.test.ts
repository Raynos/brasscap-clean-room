// Every numbered line is heard by somebody who only does what the story asks,
// or is on the short list of lines you can miss (MAY_MISS). The thirteen
// quests are played through the real quest log: each giver, each talk step and
// each hand-in spoken to once, and what is said in between by heard.ts, the
// scenes, the opening, the chase and the bosses.
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { getNpc, NPCS } from '../game/data';
import { pointsThrown } from '../game/boarding-logic';
import { idleOf, STALE_LINES } from '../game/data/npcs';
import { QUESTS } from '../game/data/quests';
import type { ObjectiveDef, QuestDef } from '../game/defs';
import { QuestLog } from '../game/quests/questlog';
import { newGame, PlayerState } from '../game/rules/player-state';
import { poi } from '../world/pois';
import { HEARD, MAY_MISS } from './heard';
import { CALLS } from './roll';
import { SAID_AT } from './walk';
import { getScene } from './scenes';
import { SCRIPT, scriptLine } from './script';

const src = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8');
const ids = (s: string): string[] => [...s.matchAll(/\b\d+\.\d\d\b/g)].map((m) => m[0]);
/** The barks a file makes, by number. */
const barks = (f: string): string[] => [...src(f).matchAll(/bark\('(\d+\.\d\d)'\)/g)].map((m) => m[1]!);

/** What each boss says, from the tables in their brains. */
const bossLines = (name: string): string[] => ids(new RegExp(`const ${name}_LINES = \\[(.*?)\\];`, 's').exec(src('../game/mobs/brains.ts'))![1]!);
const BOSSES: Record<string, string[]> = {
  boss_deacon: bossLines('DEACON'),
  boss_bess: bossLines('BESS'),
  boss_ma_hobb: bossLines('HOBB'),
  boss_crowe: bossLines('CROWE'),
  boss_silver_queen: [...src('../game/queen.ts').matchAll(/this\.say\([^\n]*/g)].flatMap((m) => ids(m[0])),
};

/** The moments the Queen's fight calls out for somebody to speak at. */
const QUEEN_KEYS = [...src('../game/queen.ts').matchAll(/emit\('script', \{ key: '(queen:\w+)' \}\)/g)].map((m) => m[1]!);
/** And Crowe's, from his room. (Until crowe-room.ts is on this branch, the key it was agreed to call out; once it is, what it really does.) */
const ROOM = '../game/crowe-room.ts';
const CROWE_KEYS = existsSync(new URL(ROOM, import.meta.url)) ? [...src(ROOM).matchAll(/emit\('script', \{ key: '(crowe:\w+)' \}\)/g)].map((m) => m[1]!) : ['crowe:posts'];

class Story13 {
  readonly said: { at: string; id: string }[] = [];
  readonly st = new PlayerState({ ...newGame(), level: 20 });
  readonly log = new QuestLog(this.st);
  private at = 'mq01';
  private uid = 1;

  constructor() {
    this.log.rng = () => 0;
    const hear = (on: string) => HEARD.filter((h) => h.on === on && !(h.unless && getScene(h.unless))).forEach((h) => this.hear(h.say));
    bus.on('quest:accepted', ({ questId }) => hear(`${questId}.0`));
    bus.on('quest:objective', ({ questId, objective }) => {
      if (pointsThrown(questId, objective)) this.scene('aboard');
      hear(`${questId}.${objective + 1}`);
    });
    bus.on('interact', ({ id }) => hear(`use:${id}`));
    bus.on('script', ({ key }) => hear(`script:${key}`));
  }

  hear(list: readonly string[]): void {
    for (const id of list) this.said.push({ at: this.at, id });
  }

  private talk(npc: string): void {
    bus.emit('npc:talked', { npcId: npc });
    this.hear(this.log.talk(npc).lines.flatMap((l) => (l.id ? [l.id] : [])));
  }

  private scene(id: string): void {
    const def = getScene(id);
    this.hear((def?.lines ?? []).map((l) => l.id));
  }

  private step(def: QuestDef, i: number, o: ObjectiveDef): void {
    this.at = `${def.id}.${i}`;
    if (o.type === 'talk') return this.talk(o.npc);
    if (o.type === 'reach') {
      const p = poi(o.poi)!;
      return this.log.update(0, { x: p.x, y: p.y ?? 0, z: p.z });
    }
    if (o.type === 'collect') return void this.st.giveItem(o.item, o.count);
    if (o.type === 'interact') return bus.emit('interact', { id: o.id, kind: 'quest' });
    if (o.type === 'kill') {
      const id = [o.enemy].flat()[0]!;
      if (id === 'boss_silver_queen') for (const key of QUEEN_KEYS) bus.emit('script', { key });
      if (id === 'boss_crowe') for (const key of CROWE_KEYS) bus.emit('script', { key });
      // The approach and the fight share some lines. Story suppresses the
      // boss's repeat once the entrance has been seen.
      const intro = ({ boss_deacon: 'deacon', boss_ma_hobb: 'hobb', boss_bess: 'bess', boss_crowe: 'crowe' } as Record<string, string>)[id];
      if (intro) this.scene(intro);
      const spoken = getScene(intro)?.lines ?? [];
      this.hear((BOSSES[id] ?? []).filter(line => !spoken.some(l => l.id === line)));
      const p = (o.where ? poi(o.where) : { x: 0, y: 0, z: 0 });
      if (o.region) bus.emit('region:entered', { regionId: o.region });
      for (let n = 0; n < o.count; n++) bus.emit('enemy:killed', { uid: this.uid++, defId: id, level: 1, pos: { x: p.x, y: p.y ?? 0, z: p.z }, rare: false, elite: false, boss: false });
      return;
    }
    const n = o.count ?? 1;
    if (o.event !== 'script') {
      for (let k = 0; k < n; k++) {
        if (o.event === 'ride:ended') bus.emit('ride:ended', { kind: 'lift', id: o.key! });
        else if (o.event === 'activity:finished') bus.emit('activity:finished', { activityId: o.key!, score: 9, best: false });
        else if (o.event === 'duel:finished') bus.emit('duel:finished', { duelId: o.key!, won: true, reaction: 0.3 });
        else bus.emit(o.event as never, {} as never);
      }
      return;
    }
    if (o.key === 'opening:hand') {
      this.hear(barks('./opening.ts'));
      this.scene('hand');
      this.scene('river');
    }
    if (o.key === 'foreman:caught') this.hear(barks('./chase.ts'));
    // (as the cage drops, and as you come up to the porch: story.ts)
    if (o.key === 'scene:knock') this.hear(['10.12']);
    if (o.key === 'scene:dollar') this.hear(['4.05']);
    if (o.key === 'scene:rim') SAID_AT.forEach((_, n) => bus.emit('script', { key: `home:${n + 1}` }));
    if (o.key!.startsWith('scene:')) this.scene(o.key!.slice(6));
    if (o.key === 'scene:count') this.hear(CALLS.flatMap((c) => (c.say ? [c.say] : [])));
    for (let k = 0; k < n; k++) bus.emit('script', { key: o.key!, value: k + 1 });
  }

  play(def: QuestDef): void {
    this.at = def.id;
    if (this.log.stateOf(def.id) === 'available') {
      if (def.giver !== 'auto') this.talk(def.giver);
      this.log.accept(def.id);
    }
    for (let k = 0; k < 40 && this.log.stateOf(def.id) === 'active'; k++) {
      const i = this.log.objectiveIndex(def.id);
      this.step(def, i, def.objectives[i]!);
      // Jim, from the porch, on the way up the street
      if (def.id === 'mq01' && i === 4) this.scene('hat');
      expect(this.log.objectiveIndex(def.id), `${def.id}.${i} moves on`).not.toBe(i);
    }
    this.at = `${def.id} hand-in`;
    // (Ada, in 1, pays in the same breath as she is told)
    const last = def.objectives.at(-1)!;
    if (!(last.type === 'talk' && last.npc === def.turnIn)) this.talk(def.turnIn);
    if (this.log.stateOf(def.id) === 'ready') this.log.turnIn(def.id, def.rewards.choice?.[0]);
    expect(this.log.stateOf(def.id), def.id).toBe('done');
  }
}

function playAll(): Story13 {
  bus.clear();
  const w = new Story13();
  for (const def of QUESTS.filter((q) => q.kind === 'main')) w.play(def);
  return w;
}

afterEach(() => bus.clear());

describe('every numbered line', () => {
  const w = playAll();
  const heard = new Set(w.said.map((s) => s.id));

  it('is played on the required path of the thirteen quests, or is one of the few you can miss', () => {
    // (21 and up are side quests and activities: story-data.test.ts)
    const lost = SCRIPT.filter((l) => Number(l.id) < 21 && !heard.has(l.id) && !(l.id in MAY_MISS)).map((l) => `${l.id} ${l.who}: ${l.text}`);
    expect(lost).toEqual([]);
  });

  it('is on the list of those you can miss only if you can', () => {
    const known = new Set(SCRIPT.map((l) => l.id));
    for (const id of Object.keys(MAY_MISS)) {
      expect(known.has(id), `${id} is in the script`).toBe(true);
      expect(heard.has(id), `${id} is always heard: take it off the list`).toBe(false);
    }
    expect(Object.keys(MAY_MISS).length).toBeLessThanOrEqual(22);
  });

  it('is said once, and by quest in order', () => {
    const twice = w.said.filter((s, i) => w.said.findIndex((x) => x.id === s.id) !== i).map((s) => `${s.id} at ${s.at}`);
    expect(twice).toEqual([]);
    for (const s of w.said) {
      // (12.52 runs straight on into 13)
      const quest = Number(s.at.slice(2, 4));
      const of = Number(s.id.split('.')[0]);
      if (of >= 21) continue; // (a boss's other shouts have numbers of their own)
      expect(of === quest || (of === 13 && s.at === 'mq12 hand-in'), `${s.id} at ${s.at}`).toBe(true);
    }
  });
});

describe('small talk', () => {
  it('stops being said when the story has overtaken it, and never runs dry', () => {
    const all = new Set(NPCS.flatMap((n) => n.idle));
    for (const t of STALE_LINES) expect(all.has(t), t).toBe(true);
    for (const n of NPCS) {
      expect(idleOf(n, () => false), n.id).toEqual(n.idle);
      expect(idleOf(n, () => true).length, n.id).toBeGreaterThanOrEqual(2);
    }
    const mags = getNpc('mags')!;
    const past = (q: string, step: number): boolean => q === 'mq04' && step <= 2;
    expect(idleOf(mags, past).join(' ')).not.toContain('Dandy Jim');
  });
});

it('says who was shot, and by whom: in the step and the journal, from the shot on', () => {
  const st = new PlayerState(newGame());
  for (const id of ['mq01', 'mq02', 'mq03']) st.save.quests[id] = { state: 'done', objective: 0, count: 0 };
  st.save.quests.mq04 = { state: 'active', objective: 1, count: 0 };
  const log = new QuestLog(st);
  expect(log.view('mq04')!.summary).not.toMatch(/dead|shot/);
  // (all a skipped scene leaves)
  bus.emit('script', { key: 'scene:dollar' });
  const q = log.view('mq04')!;
  for (const text of [q.objectives[2]!.text, q.summary]) expect(text).toMatch(/Amos.*Jim shot|Jim shot Amos/);
  expect(scriptLine('4.19')).toMatchObject({ who: 'larkin', text: 'Amos.' });
  expect(scriptLine('4.24')!.text).toMatch(/^Amos had four dollars/);
});
