// The game played from a new save to the end, headlessly: the real quest
// catalogue driven through the real quest log, one bus event at a time, the
// way the world systems send them. quests-complete.test.ts asks "is there
// something out there for every objective"; this asks "can a player actually
// get from mq01 to the Silver Queen in order, and does every step open the
// next".
//
// The stand-ins are as thin as they can be and still honest:
//
// - Walking: the player's position goes to the quest log (update) and the
//   region it resolves to (the baked heightfield's RegionMap, as rpg.ts) is
//   entered; places in range are discovered.
// - Killing: only what is up right now. A placed spawn whose flags allow it
//   (ifFlag / unlessFlag, a boss that never comes back once killed this
//   session, the Mission's rooms behind the gate), the train crew while
//   trainfight's crewDone / bessShielded say so, a duellist whose duel is
//   open, the Silver Queen while queen.ts would have her up. Kill XP is
//   rules/leveling killXp at a level rolled by rules/enemy-level; the loot is
//   rolled by rules/loot-roll and lands as pickups.ts lands it (quest items
//   straight into the bags; the rest picked up only when a quest wants it).
// - Talking, hand-ins and offers: buildConversation / boardConversation
//   (rpg/logic.ts), npc:talked first, every hand-in the conversation holds
//   handed in. An NPC must be somewhere you can talk to them (npcPlace).
// - Scripts: the quest log's own ops, and the world's side of a `script`
//   event through recordWorldScript (rpg/logic.ts), the same helper rpg.ts uses.
// - World gates a system checks before it fires its event: the lift locks,
//   the horse, the lariat in hand, the Mission key, the duel's open flag, the
//   train being yours, the Queen's hunt.
//
// Happening rewards, activity prizes, chests and stray kills are left out
// (they are slack), so the levels here are a floor.
//
// Along the way: every objective is first shown events that are not its own
// (another enemy, the right one in the wrong region, a lost duel, a failed
// happening, a wrong key...) and must not move; every script key a quest
// fires is an engine op, an NPC move or a recorded script, and has its effect;
// quest items are in the bags when given and gone when taken; a boss's gate
// is shut behind the quest that kills it; a main quest's bounty is paid by
// the same kill.
//
// The players: the story with side work only where a level wall stops it;
// the same story reloaded from every save it wrote (after each objective and
// each hand-in); the completionist who takes everything as it comes open
// (also reloaded from every save); one who gives each main quest up after its
// first step and takes it again; one who goes straight for the boss; one who
// leaves all the side work for after the Queen.
//
// Not modelled (the static audit or a look in the browser covers them):
// whether a place can be walked to (lifts, ladders and the train are taken
// as given, except the gates above), whether a quest post or pickup is
// actually standing there, and anything about winning a fight.
//
// WALK=1 npx vitest run src/game/data/walkthrough.test.ts --reporter=verbose
// prints the run.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { bus, type V3 } from '../../core/events';
import { loadHeightField } from '../../world/heightfield.node';
import { POIS, poi } from '../../world/pois';
import { SHAFTS } from '../../world/mines';
import type { EnemyDef, ObjectiveDef, QuestDef, SaveData } from '../defs';
import { DUELS, type DuelDef } from '../duel-logic';
import type { SpawnDef } from '../mobs/mobs';
import { QUEEN } from '../queen-logic';
import { BOSS_QUEST_ITEMS } from '../quests/boss-items';
import { BOARD, QuestLog } from '../quests/questlog';
import {
  boardConversation,
  buildConversation,
  EXTRA_ANCHORS,
  findable,
  GONE,
  inDiscoverRange,
  isRecordedScript,
  npcFlag,
  npcPlace,
  parseNpcScript,
  recordWorldScript,
  RegionMap,
  SCRIPT_SPOTS,
} from '../rpg/logic';
import { rollEnemyLevel } from '../rules/enemy-level';
import { killXp, MAX_LEVEL, questXp } from '../rules/leveling';
import { rollEnemyLoot } from '../rules/loot-roll';
import { newGame, PlayerState } from '../rules/player-state';
import { MemoryStorage, readSave, SAVE_KEY, writeSave } from '../rules/save';
import type { RandomSource } from '../rules/combat';
import { BESS, BESS_DOWN, bessShielded, CAPTURED, CAR, CREW, crewDone, QUEST as TRAIN_QUEST, THROTTLE_KEY } from '../trainfight';
import { ACTIVITIES } from './activities';
import { COLLECT_SETS, COLLECTIBLES } from './collectibles';
import { DUNGEON_SPAWNS, MISSION_SPAWNS } from './dungeon-spawns';
import { BOSS_LEVELS, ENEMIES, getEnemy } from './enemies';
import { HAPPENINGS } from './happenings';
import { getItem } from './items';
import { LOOT } from './loot';
import { getNpc } from './npcs';
import { QUESTS, questScripts } from './quests';
import { SPAWNS } from './spawns';

// ------------------------------------------------------------------ the catalogue, read once

const BY_ID = new Map(QUESTS.map((q) => [q.id, q]));
const MAINS = QUESTS.filter((q) => q.kind === 'main');
/** Bounties a main quest takes on for you (`accept:` in its onAccept). */
const RIDERS = new Map(MAINS.map((m) => [m.id, questScripts(m).filter((k) => k.startsWith('accept:')).map((k) => k.slice('accept:'.length))]));
const RIDING = new Set([...RIDERS.values()].flat());

const list = (e: string | string[]) => (Array.isArray(e) ? e : [e]);
const ALL_SPAWNS: readonly SpawnDef[] = [...SPAWNS, ...DUNGEON_SPAWNS];
const MISSION_INSIDE = new Set(MISSION_SPAWNS.map((s) => s.id));
/** mission.ts: the gate's flag, set when the key turns. */
const MISSION_OPEN = 'mission:gate_open';
const DROPPED = new Set(LOOT.flatMap((t) => [...t.rolls, ...(t.oneOf ?? [])].map((e) => e.id)));
/** Enemies whose own loot table rolls this item. */
function dropsFrom(item: string): string[] {
  const tables = new Set(LOOT.filter((t) => [...t.rolls, ...(t.oneOf ?? [])].some((e) => e.id === item)).map((t) => t.id));
  return ENEMIES.filter((e) => tables.has(e.loot)).map((e) => e.id);
}
const CAP_SET = new Map(COLLECT_SETS.filter((s) => s.item).map((s) => [s.item!, s]));

const hf = loadHeightField();
const regions = hf ? RegionMap.fromPois(POIS, EXTRA_ANCHORS, (x, z) => hf.heightAt(x, z)) : null;
const groundY = (x: number, z: number) => (hf ? hf.heightAt(x, z) : 0);
const spawnPos = (s: SpawnDef): V3 => ({ x: s.x, y: s.y ?? groundY(s.x, s.z), z: s.z });
const SPAWN_REGION = new Map(ALL_SPAWNS.map((s) => [s.id, regions ? regions.at(spawnPos(s)) : null]));
function poiPos(id: string): V3 {
  const p = poi(id);
  return { x: p.x, y: p.y ?? groundY(p.x, p.z), z: p.z };
}

/** Engine op, NPC move or recorded script: the only kinds of script key anything acts on. */
function scriptKind(key: string): 'give' | 'take' | 'flag' | 'accept' | 'npc' | 'recorded' | null {
  const op = key.slice(0, key.indexOf(':'));
  if (op === 'give' || op === 'take' || op === 'flag' || op === 'accept') return op;
  if (parseNpcScript(key)) return 'npc';
  if (isRecordedScript(key)) return 'recorded';
  return null;
}
const itemArg = (arg: string): [string, number] => {
  const m = /^(.*?):(\d+)$/.exec(arg);
  return m ? [m[1]!, Number(m[2])] : [arg, 1];
};

/** mulberry32: the same seed walks the same walk. */
function seeded(seed: number): RandomSource {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** Thrown when the walk cannot go on: the message is the finding. */
class Stuck extends Error {}
function stuck(msg: string): never {
  throw new Stuck(msg);
}

// ------------------------------------------------------------------ the player

type Source =
  | { kind: 'spawn'; s: SpawnDef }
  | { kind: 'crew'; def: string }
  | { kind: 'duel'; duel: DuelDef }
  | { kind: 'queen' };

interface Wall {
  main: string;
  wants: number;
  had: number;
  sides: string[];
}

interface WalkOptions {
  seed?: number;
  /** Before each main quest, do every piece of side work open (the completionist). */
  allSides?: boolean;
  /** Called after every hand-in with the save as written to storage. */
  onHandIn?: (questId: string, text: string) => void;
  /** Called after every objective done, the same way (the autosave on quest:objective). */
  onStep?: (where: string, text: string) => void;
  /** Called on the doorstep of each main quest, just before it is taken. */
  beforeMain?: (main: QuestDef) => void;
  /** Goes for the boss as soon as it can be reached, whatever the quest asks first. */
  impatient?: boolean;
  /** Gives up each main quest after its first objective, and takes it again. */
  fickle?: boolean;
}

/** The save as Autosave would write it (rules/save.ts). */
function written(save: SaveData): string {
  const store = new MemoryStorage();
  writeSave(store, save, 'test-world');
  return store.getItem(SAVE_KEY)!;
}

class Walk {
  readonly st: PlayerState;
  readonly log: QuestLog;
  readonly rng: RandomSource;
  readonly walls: Wall[] = [];
  readonly order: string[] = [];
  kills = 0;
  decoys = 0;
  private region = '';
  private uid = 1;
  /** Placed spawns that never come back once killed (this session). */
  private readonly gone = new Set<string>();
  private readonly gaveUp = new Set<string>();
  private readonly discovered: Set<string>;

  constructor(
    save: SaveData,
    private readonly opts: WalkOptions = {},
  ) {
    bus.clear();
    this.rng = seeded(opts.seed ?? 7);
    this.st = new PlayerState(save);
    // rpg.ts: world scripts land as flags first, so nothing the quest log does at start is missed
    bus.on('script', ({ key }) => recordWorldScript(this.st, key));
    this.log = new QuestLog(this.st);
    this.log.rng = () => 0;
    if (regions) this.log.regionAt = (p) => regions.at(p);
    this.discovered = new Set(save.discovered);
  }

  dispose(): void {
    this.log.dispose();
    bus.clear();
  }

  // ---------------------------------------------------------------- moving about

  goTo(pos: V3): void {
    if (regions) {
      const id = regions.at(pos);
      if (id !== this.region) {
        this.region = id;
        bus.emit('region:entered', { regionId: id });
      }
    }
    this.log.update(0, pos);
    for (const p of POIS) {
      if (this.discovered.has(p.id)) continue;
      if (!findable(p.id, (q) => this.log.stateOf(q))) continue;
      if (!inDiscoverRange(pos.x, pos.y, pos.z, p.x, p.y ?? groundY(p.x, p.z), p.z)) continue;
      this.discovered.add(p.id);
      if (!this.st.save.discovered.includes(p.id)) this.st.save.discovered.push(p.id);
      bus.emit('poi:discovered', { poiId: p.id });
    }
  }

  /** Without a baked heightfield the log goes by the region last entered: say we are there. */
  private enterRegion(region: string | undefined): void {
    if (!regions && region) {
      this.region = region;
      bus.emit('region:entered', { regionId: region });
    }
  }

  /** Where an NPC stands now, or null where they cannot be talked to (Wen in her cage). */
  npcAt(id: string): V3 | null {
    const def = getNpc(id);
    if (!def) stuck(`no NPC ${id}`);
    const place = npcPlace(def, this.st.getFlag(npcFlag(id)), (q) => this.log.stateOf(q));
    if (place === 'wen_cage' || place === GONE) return null;
    const spot = SCRIPT_SPOTS[place];
    return poiPos(spot ? spot.poi : place);
  }

  // ---------------------------------------------------------------- talking

  /** Walk up and talk: npc:talked, the conversation, and every hand-in it holds. */
  talk(npcId: string): ReturnType<typeof buildConversation> {
    const at = this.npcAt(npcId);
    if (!at) stuck(`${npcId} cannot be talked to where they are (${String(this.st.getFlag(npcFlag(npcId)))})`);
    this.goTo(at);
    bus.emit('npc:talked', { npcId });
    let conv = buildConversation(this.log, npcId, this.st.level);
    if (conv.turnIns.length) {
      for (const t of conv.turnIns) this.handIn(BY_ID.get(t.id)!);
      // rpg.ts: a hand-in may have unlocked their next job, offered straight away (no second npc:talked)
      conv = buildConversation(this.log, npcId, this.st.level);
    }
    return conv;
  }

  // ---------------------------------------------------------------- taking and handing in

  accept(def: QuestDef): void {
    const st = this.log.stateOf(def.id);
    if (st === 'locked') stuck(`${def.id} is locked: needs ${def.requires.filter((r) => this.log.stateOf(r) !== 'done').join(', ')}`);
    if (st !== 'available') return;
    if (this.st.level < def.level) stuck(`${def.id} wants level ${def.level}, the player is ${this.st.level}`);
    if (def.giver === 'auto') stuck(`${def.id} is auto, available at level ${this.st.level} but was not accepted`);
    if (def.giver === BOARD) {
      this.goTo(poiPos('bounty_board'));
      const conv = boardConversation(this.log, this.st.level);
      if (!conv.offers.some((q) => q.id === def.id)) stuck(`${def.id} is not posted on the board`);
    } else {
      const conv = this.talk(def.giver);
      if (this.log.stateOf(def.id) !== 'available') return; // a hand-in in that talk accepted it for us
      if (!conv.offers.some((q) => q.id === def.id)) stuck(`${def.giver} does not offer ${def.id}`);
    }
    expect(this.log.accept(def.id), `accept ${def.id}`).toBe(true);
    this.afterAccept(def);
  }

  private afterAccept(def: QuestDef): void {
    for (const key of def.onAccept ?? []) this.checkScript(def, 'onAccept', key);
  }

  private checkScript(def: QuestDef, when: string, key: string): void {
    const kind = scriptKind(key);
    const where = `${def.id} ${when} ${key}`;
    expect(kind, `${where}: neither an engine op, an NPC move nor a recorded script`).not.toBeNull();
    const arg = key.slice(key.indexOf(':') + 1);
    switch (kind) {
      case 'give': {
        const [item, n] = itemArg(arg);
        expect(this.st.inv.count(item) + (this.st.inv.isEquipped(item) ? 1 : 0), `${where}: in the bags`).toBeGreaterThanOrEqual(n);
        break;
      }
      case 'flag': {
        const k = arg.split('=')[0]!;
        expect(this.st.getFlag(k), `${where}: flag set`).toBeDefined();
        break;
      }
      case 'accept':
        expect(['active', 'ready', 'done'], `${where}: taken on`).toContain(this.log.stateOf(arg));
        break;
      case 'npc': {
        const [id, place] = parseNpcScript(key)!;
        expect(this.st.getFlag(npcFlag(id)), where).toBe(place);
        break;
      }
      case 'recorded':
        expect(this.st.getFlag(`script:${key}`), `${where}: recorded`).toBe(1);
        break;
      default:
        break;
    }
  }

  /** Room for the rewards: sell what no quest wants (a stand-in for the shop counter). */
  private makeRoom(): void {
    for (const s of [...this.st.save.bags]) {
      if (this.st.inv.free >= 4) return;
      if (getItem(s.id)?.kind === 'quest' || this.wanted(s.id)) continue;
      this.st.takeItem(s.id, s.count);
    }
  }

  private handIn(def: QuestDef): void {
    this.makeRoom();
    const takes = new Map<string, number>();
    const note = (item: string, n: number) => takes.set(item, (takes.get(item) ?? 0) + n);
    for (const k of def.onComplete ?? []) if (k.startsWith('take:')) note(...itemArg(k.slice(5)));
    for (const o of def.objectives) if (o.type === 'collect' && getItem(o.item)?.kind === 'quest') note(o.item, o.count);
    const before = new Map([...takes.keys()].map((i) => [i, this.st.inv.count(i)]));
    expect(this.log.turnIn(def.id, def.rewards.choice?.[0]), `hand in ${def.id}`).toBe(true);
    for (const [item, n] of takes) {
      expect(this.st.inv.count(item), `${def.id} takes ${n} ${item} at the hand-in`).toBeLessThanOrEqual(Math.max(0, before.get(item)! - n));
    }
    this.afterDone(def);
  }

  private afterDone(def: QuestDef): void {
    expect(this.log.stateOf(def.id), def.id).toBe('done');
    this.order.push(def.id);
    for (const key of def.onComplete ?? []) if (!key.startsWith('take:')) this.checkScript(def, 'onComplete', key);
    // a boss this quest kills is gone for good behind it
    const killed = new Set(def.objectives.flatMap((o) => (o.type === 'kill' ? list(o.enemy) : [])));
    for (const s of ALL_SPAWNS) {
      if (!killed.has(s.def) || !getEnemy(s.def)?.boss || !s.unlessFlag) continue;
      expect(this.st.getFlag(s.unlessFlag), `${def.id} done: ${s.def}'s gate ${s.unlessFlag}`).toBeTruthy();
    }
    for (const b of BOSS_QUEST_ITEMS) {
      if (!killed.has(b.boss)) continue;
      expect(this.st.getFlag(b.gate), `${def.id} done: ${b.boss}'s gate ${b.gate}`).toBeTruthy();
    }
    // the bounty a main quest takes on is paid by the same kills
    for (const r of RIDERS.get(def.id) ?? []) expect(this.log.stateOf(r), `${def.id} done: its bounty ${r}`).toBe('done');
    this.opts.onHandIn?.(def.id, written(this.st.save));
  }

  // ---------------------------------------------------------------- one quest

  /** Take it (if not yet), do every objective in order, hand it in. */
  play(def: QuestDef): void {
    this.accept(def);
    for (let guard = 0; this.log.stateOf(def.id) === 'active'; guard++) {
      if (guard > 64) stuck(`${def.id}: does not move on`);
      if (this.opts.impatient) this.rushBoss(def);
      if (this.log.stateOf(def.id) !== 'active') break;
      const e = this.st.save.quests[def.id]!;
      const o = def.objectives[e.objective]!;
      this.decoy(def, o);
      const at = e.objective;
      this.satisfy(def, o);
      const now = this.st.save.quests[def.id];
      if (now?.state === 'active' && now.objective === at) stuck(`${def.id} objective ${at} (${o.type}: ${o.text}) did not complete on its own event`);
      this.opts.onStep?.(`${def.id} #${at}`, written(this.st.save));
      if (this.opts.fickle && at === 0 && def.kind === 'main' && def.giver !== 'auto' && this.log.stateOf(def.id) === 'active' && !this.gaveUp.has(def.id)) {
        this.gaveUp.add(def.id);
        expect(this.log.abandon(def.id), `abandon ${def.id}`).toBe(true);
        expect(this.log.stateOf(def.id), `${def.id} given up`).toBe('available');
        this.accept(def);
        expect(this.st.save.quests[def.id]?.objective, `${def.id} taken again from the start`).toBe(0);
      }
    }
    if (this.log.stateOf(def.id) === 'ready') {
      if (def.turnIn === 'auto') stuck(`${def.id} is ready but turns in by itself`);
      this.talk(def.turnIn);
    }
    if (this.log.stateOf(def.id) !== 'done') stuck(`${def.id} was not handed in to ${def.turnIn} (${this.log.stateOf(def.id)})`);
    if (def.turnIn === 'auto' && this.order.at(-1) !== def.id) this.afterDone(def);
  }

  /** A placed boss a later objective wants, killed now if it can be got at (skipping what the quest asks first). */
  private rushBoss(def: QuestDef): void {
    const at = this.st.save.quests[def.id]!.objective;
    def.objectives.forEach((o, i) => {
      if (i <= at || o.type !== 'kill') return;
      for (const s of ALL_SPAWNS) {
        if (!list(o.enemy).includes(s.def) || !getEnemy(s.def)?.boss || !this.up(s)) continue;
        if (o.region && regions && SPAWN_REGION.get(s.id) !== o.region) continue;
        this.kill({ kind: 'spawn', s });
      }
    });
  }

  /** Events that are not this objective's own: nothing may move. */
  private decoy(def: QuestDef, o: ObjectiveDef): void {
    const e = this.st.save.quests[def.id]!;
    const was = { objective: e.objective, count: e.count };
    this.decoys++;
    bus.emit('enemy:killed', { uid: 0, defId: 'decoy_nobody', level: 1, pos: { x: 0, y: 0, z: 0 }, rare: false, elite: false, boss: false });
    bus.emit('npc:talked', { npcId: 'decoy_nobody' });
    bus.emit('interact', { id: 'decoy_post', kind: 'quest' });
    bus.emit('poi:discovered', { poiId: 'decoy_poi' });
    bus.emit('item:gained', { itemId: 'decoy_item', count: 1 });
    bus.emit('activity:finished', { activityId: 'decoy', score: 0, best: false });
    bus.emit('ride:ended', { kind: 'decoy', id: 'decoy' });
    bus.emit('script', { key: 'decoy:key' });
    if (o.type === 'event' && o.key) {
      // its own event, lost or failed
      if (o.event === 'duel:finished') bus.emit('duel:finished', { duelId: o.key, won: false, reaction: 1 });
      if (o.event === 'happening:ended') bus.emit('happening:ended', { id: o.key, success: false });
    }
    if (o.type === 'kill' && o.region && regions) {
      // the right enemy in the wrong place (unless another quest would take the kill)
      const id = list(o.enemy)[0]!;
      const other = this.log
        .list('active')
        .some((v) => v.id !== def.id && (() => {
          const x = BY_ID.get(v.id)!.objectives[v.current];
          return x?.type === 'kill' && list(x.enemy).includes(id);
        })());
      const away = POIS.find((p) => p.region && p.region !== o.region);
      if (!other && away) bus.emit('enemy:killed', { uid: 0, defId: id, level: 1, pos: poiPos(away.id), rare: false, elite: false, boss: false });
    }
    const now = this.st.save.quests[def.id]!;
    expect({ objective: now.objective, count: now.count }, `${def.id}: "${o.text}" moved on someone else's event`).toEqual(was);
  }

  private satisfy(def: QuestDef, o: ObjectiveDef): void {
    switch (o.type) {
      case 'reach':
        return this.goTo(poiPos(o.poi));
      case 'talk':
        this.talk(o.npc);
        return;
      case 'kill':
        return this.killFor(def, o);
      case 'collect':
        return this.collectFor(def, o);
      case 'interact':
        return this.interactFor(o);
      case 'event':
        return this.eventFor(def, o);
    }
  }

  private stillOn(def: QuestDef, index: number): boolean {
    const e = this.st.save.quests[def.id];
    return e?.state === 'active' && e.objective === index;
  }

  // ---------------------------------------------------------------- killing

  private killFor(def: QuestDef, o: Extract<ObjectiveDef, { type: 'kill' }>): void {
    const index = this.st.save.quests[def.id]!.objective;
    const ids = list(o.enemy);
    for (let n = 0; this.stillOn(def, index); n++) {
      if (n > o.count * 4 + 8) stuck(`${def.id}: "${o.text}" never fills`);
      const src = this.source(ids, o.region, n);
      if (!src) stuck(`${def.id}: "${o.text}": no ${ids.join('/')} up${o.region ? ` in ${o.region}` : ''} (flags: ${this.flagsFor(ids)})`);
      const count = this.st.save.quests[def.id]!.count;
      this.enterRegion(o.region);
      this.kill(src);
      if (this.stillOn(def, index) && this.st.save.quests[def.id]!.count === count) {
        stuck(`${def.id}: "${o.text}": killing ${this.srcName(src)} did not count`);
      }
    }
  }

  private flagsFor(ids: string[]): string {
    const gates = ALL_SPAWNS.filter((s) => ids.includes(s.def)).map((s) => `${s.id}${s.ifFlag ? ` if ${s.ifFlag}=${String(this.st.getFlag(s.ifFlag))}` : ''}${s.unlessFlag ? ` unless ${s.unlessFlag}=${String(this.st.getFlag(s.unlessFlag))}` : ''}${this.gone.has(s.id) ? ' (killed this session)' : ''}`);
    return gates.slice(0, 4).join('; ') || 'no placed spawn';
  }

  private srcName(s: Source): string {
    return s.kind === 'spawn' ? `${s.s.def} at ${s.s.id}` : s.kind === 'crew' ? `${s.def} on the train` : s.kind === 'duel' ? s.duel.enemy : QUEEN;
  }

  private up(s: SpawnDef): boolean {
    if (s.ifFlag && !this.st.getFlag(s.ifFlag)) return false;
    if (s.unlessFlag && this.st.getFlag(s.unlessFlag)) return false;
    if (this.gone.has(s.id)) return false;
    // the Mission's rooms are behind a door only its key opens
    if (MISSION_INSIDE.has(s.id) && !this.st.getFlag(MISSION_OPEN)) return false;
    return true;
  }

  private crewQuest() {
    const st = this.st;
    const def = BY_ID.get(TRAIN_QUEST)!;
    return {
      owned: !!st.getFlag('train_owned') || !!st.getFlag('script:train:player_owned') || !!st.getFlag(`script:${BESS_DOWN}`),
      state: this.log.stateOf(TRAIN_QUEST),
      objective: this.log.objectiveIndex(TRAIN_QUEST),
      bessAt: def.objectives.findIndex((o) => o.type === 'kill' && list(o.enemy).includes(BESS)),
    };
  }

  private duelOpen(d: DuelDef): boolean {
    const s = this.st;
    return (!!s.getFlag(`script:duel:open:${d.id}`) || !!s.getFlag(`duel:open:${d.id}`)) && !s.getFlag(`duel:done:${d.id}`);
  }

  /** queen.ts stage(): 1 while she is to be driven off, 2 while she is to be finished. */
  private queenStage(): number {
    if (!this.st.getFlag('script:queen:hunt')) return 0;
    const i = this.log.objectiveIndex('mq13');
    const o = i >= 0 ? BY_ID.get('mq13')!.objectives[i] : undefined;
    if (o?.type === 'event' && o.key === 'queen:driven_off') return 1;
    if (o?.type === 'kill') return 2;
    return 0;
  }

  /** Something of these kinds that is in the world right now (and in `region`, when it counts there). */
  private source(ids: string[], region: string | undefined, n: number): Source | null {
    const duel = DUELS.find((d) => ids.includes(d.enemy));
    if (duel && this.duelOpen(duel)) return { kind: 'duel', duel };
    if (ids.includes(QUEEN) && this.queenStage() === 2) return { kind: 'queen' };
    const crew = CREW.filter((c) => ids.includes(c.def));
    if (crew.length) {
      const q = this.crewQuest();
      const live = crew.filter((c) => !crewDone(q) && (c.def !== BESS || !bessShielded(q)));
      if (live.length) return { kind: 'crew', def: live[n % live.length]!.def };
    }
    const spawns = ALL_SPAWNS.filter((s) => ids.includes(s.def) && this.up(s) && (!region || !regions || SPAWN_REGION.get(s.id) === region));
    if (spawns.length) return { kind: 'spawn', s: spawns[n % spawns.length]! };
    return null;
  }

  private kill(src: Source): void {
    switch (src.kind) {
      case 'duel':
        return this.duel(src.duel);
      case 'queen':
        this.goTo(poiPos('brasscap_halt'));
        return this.die(getEnemy(QUEEN)!, BOSS_LEVELS[QUEEN]!, poiPos('brasscap_halt'));
      case 'crew': {
        const d = getEnemy(src.def)!;
        const pos = poiPos('widow');
        this.goTo(pos);
        this.die(d, rollEnemyLevel(d, this.rng), pos);
        // trainfight.ts: Bess down
        if (src.def === BESS) bus.emit('script', { key: BESS_DOWN });
        return;
      }
      case 'spawn': {
        const d = getEnemy(src.s.def)!;
        const pos = spawnPos(src.s);
        this.goTo(pos);
        this.die(d, rollEnemyLevel(d, this.rng), pos);
        const respawn = src.s.respawn ?? (d.boss ? 0 : 1);
        if (respawn === 0) this.gone.add(src.s.id);
        return;
      }
    }
  }

  /** mobs.ts killed(): XP, the loot, then the event. */
  private die(d: EnemyDef, level: number, pos: V3): void {
    this.kills++;
    const xp = killXp(level, this.st.level, d.xpMult);
    if (xp > 0) this.st.gainXp(xp);
    for (const drop of rollEnemyLoot(d, level, this.rng)) {
      if (drop.id === '$') this.st.addMoney(drop.count);
      // pickups.ts: a quest item goes straight into the bags; the rest lies in a bag you pick up if you want it
      else if (getItem(drop.id)?.kind === 'quest' || this.wanted(drop.id)) this.st.giveItem(drop.id, drop.count);
    }
    bus.emit('enemy:killed', { uid: this.uid++, defId: d.id, level, pos, rare: !!d.rareOf, elite: !!d.elite, boss: !!d.boss });
  }

  /** duels.ts: a won draw kills an outlaw outright (then the flag and the event); a boss starts the fight bleeding. */
  private duel(d: DuelDef): void {
    if (!this.duelOpen(d)) stuck(`duel ${d.id} is not open (open: ${String(this.st.getFlag(`script:duel:open:${d.id}`))}, done: ${String(this.st.getFlag(`duel:done:${d.id}`))})`);
    const pos = { x: d.foe.x, y: groundY(d.foe.x, d.foe.z), z: d.foe.z };
    this.goTo(pos);
    const e = getEnemy(d.enemy)!;
    const level = rollEnemyLevel(e, this.rng);
    if (!d.boss) {
      this.die(e, level, pos);
      this.st.setFlag(`duel:done:${d.id}`, 1);
      bus.emit('duel:finished', { duelId: d.id, won: true, reaction: 0.3 });
    } else {
      bus.emit('duel:finished', { duelId: d.id, won: true, reaction: 0.3 });
      this.die(e, level, pos);
    }
  }

  /** Does an active quest want this item (so the player stoops for it)? */
  private wanted(item: string): boolean {
    return this.log.list('active').some((v) => BY_ID.get(v.id)!.objectives.some((o) => o.type === 'collect' && o.item === item));
  }

  // ---------------------------------------------------------------- collecting

  private collectFor(def: QuestDef, o: Extract<ObjectiveDef, { type: 'collect' }>): void {
    const index = this.st.save.quests[def.id]!.objective;
    for (let n = 0; this.stillOn(def, index); n++) {
      if (n > 400) stuck(`${def.id}: "${o.text}": ${this.st.inv.count(o.item)} of ${o.count} after 400 tries`);
      const pk = this.log.pickups().find((p) => p.questId === def.id && p.item === o.item);
      if (pk) {
        // props.ts take(): the satchel at the place
        this.goTo(poiPos(pk.poi));
        const rest = this.st.giveItem(o.item, pk.count);
        if (rest >= pk.count) stuck(`${def.id}: no room for ${o.item}`);
        bus.emit('interact', { id: `pickup:${def.id}:${o.item}`, kind: 'pickup' });
        continue;
      }
      const set = CAP_SET.get(o.item);
      if (set) {
        const spot = COLLECTIBLES.find((c) => c.set === set.id && !this.st.save.collected.includes(c.id));
        if (!spot) stuck(`${def.id}: no ${set.id} left to find`);
        // extras/collect.ts take()
        this.goTo({ x: spot.x, y: spot.y ?? groundY(spot.x, spot.z), z: spot.z });
        this.st.save.collected.push(spot.id);
        this.st.giveItem(o.item, 1);
        const xp = questXp(this.st.level, set.xpEach);
        if (xp > 0) this.st.gainXp(xp);
        bus.emit('collectible:found', { id: spot.id, kind: set.kind });
        continue;
      }
      if (!DROPPED.has(o.item)) stuck(`${def.id}: "${o.text}": ${o.item} is not dropped, placed or found anywhere`);
      // farm it: first from what the quest has you kill, else from anything that drops it
      const fromQuest = def.objectives.flatMap((x) => (x.type === 'kill' ? list(x.enemy) : [])).filter((id) => dropsFrom(o.item).includes(id));
      const src = this.source(fromQuest, undefined, n) ?? this.source(dropsFrom(o.item), undefined, n);
      if (!src) stuck(`${def.id}: "${o.text}": nothing up drops ${o.item} (from ${dropsFrom(o.item).join(', ')}; ${this.flagsFor(dropsFrom(o.item))})`);
      this.kill(src);
    }
  }

  // ---------------------------------------------------------------- pressing things

  private interactFor(o: Extract<ObjectiveDef, { type: 'interact' }>): void {
    if (o.where) this.goTo(poiPos(o.where));
    if (o.id === 'mission_gate') {
      // mission.ts tryOpen()
      if (!this.st.hasItem('mission_key')) stuck('the Mission gate wants the mission key, and it is not in the bags');
      this.st.setFlag(MISSION_OPEN, 1);
    }
    // rpg/props.ts: the post is up while the objective is current
    bus.emit('interact', { id: o.id, kind: 'quest' });
  }

  // ---------------------------------------------------------------- the world's own events

  private eventFor(def: QuestDef, o: Extract<ObjectiveDef, { type: 'event' }>): void {
    const index = this.st.save.quests[def.id]!.objective;
    if (o.where) this.goTo(poiPos(o.where));
    for (let n = 0; this.stillOn(def, index); n++) {
      if (n > (o.count ?? 1) + 4) stuck(`${def.id}: "${o.text}" never fills`);
      this.fire(def, o, n);
    }
  }

  private fire(def: QuestDef, o: Extract<ObjectiveDef, { type: 'event' }>, n: number): void {
    const key = o.key ?? '';
    switch (o.event) {
      case 'activity:finished': {
        const a = ACTIVITIES.find((x) => x.id === key);
        if (!a) stuck(`${def.id}: no activity ${key}`);
        if (a.needs === 'horse' && !this.st.getFlag('has_horse') && !this.st.getFlag('script:horse:granted')) stuck(`${def.id}: ${key} needs a horse, and none is granted yet`);
        bus.emit('activity:finished', { activityId: key, score: 1, best: true });
        return;
      }
      case 'duel:finished': {
        const d = DUELS.find((x) => x.id === key);
        if (!d) stuck(`${def.id}: no duel ${key}`);
        return this.duel(d);
      }
      case 'ride:ended':
        return this.ride(def, key);
      case 'train:boarded':
        bus.emit('train:boarded', { car: CAR.caboose });
        return;
      case 'train:captured': {
        const q = this.crewQuest();
        if (!q.owned) stuck(`${def.id}: the throttle, but Bess is not down`);
        if (!this.st.inv.has(THROTTLE_KEY)) stuck(`${def.id}: the throttle without the throttle key`);
        bus.emit('train:captured', {});
        bus.emit('script', { key: CAPTURED });
        return;
      }
      case 'happening:ended':
        if (!HAPPENINGS.some((h) => h.id === key)) stuck(`${def.id}: no happening ${key}`);
        bus.emit('happening:ended', { id: key, success: true });
        return;
      case 'script':
        if (key.startsWith('lariat:')) {
          // lariat.ts: a rope in the tool slot
          if (!this.st.weapon('tool')) {
            const rope = this.st.save.bags.find((s) => s.id.startsWith('lariat_'));
            if (!rope) stuck(`${def.id}: ${key} wants a lariat, none in the bags`);
            const r = this.st.equip(rope.id);
            if (!r.ok) stuck(`${def.id}: cannot put ${rope.id} in hand (${r.reason}) at level ${this.st.level}`);
          }
          bus.emit('script', { key });
          return;
        }
        if (key === 'foreman:caught') {
          // story/chase.ts: he is ridden down, so there is a horse
          if (!this.st.getFlag('has_horse')) stuck(`${def.id}: the chase wants a horse, and none is granted yet`);
          bus.emit('script', { key });
          return;
        }
        if (key === 'train:engine' || key === 'opening:hand' || key.startsWith('scene:')) {
          // story/director.ts, story/opening.ts: played, watched or skipped, the outcome is this one event
          bus.emit('script', { key });
          return;
        }
        if (key === 'queen:driven_off') {
          if (this.queenStage() !== 1) stuck(`${def.id}: the Queen is not up to be driven off`);
          // brains.ts through mobs.script()
          bus.emit('script', { key, value: n });
          return;
        }
        stuck(`${def.id}: nothing modelled fires script ${key}`);
      default:
        stuck(`${def.id}: nothing modelled fires ${o.event}`);
    }
  }

  private ride(def: QuestDef, key: string): void {
    if (key === 'long_drop') {
      // rides.ts: the cage goes down from the rim only with the winding house unlocked
      if (def.id !== 'mq01' && !this.st.getFlag('lift_long_drop')) stuck(`${def.id}: the Long Drop is locked (lift_long_drop)`);
      bus.emit('ride:ended', { kind: 'lift', id: key });
      return;
    }
    if (SHAFTS.some((s) => s.id === key)) {
      if (key === 'consolidated_cage' && !this.st.getFlag('lift_consolidated')) stuck(`${def.id}: the Consolidated cage is locked (lift_consolidated)`);
      bus.emit('ride:ended', { kind: 'lift', id: key });
      return;
    }
    if (key === 'ore_cart') {
      bus.emit('ride:ended', { kind: 'cart', id: 'ore_cart' });
      return;
    }
    if (key === 'zipline') {
      bus.emit('ride:ended', { kind: 'zipline', id: 'longrope' });
      return;
    }
    stuck(`${def.id}: no ride ${key}`);
  }

  // ---------------------------------------------------------------- the story

  /** Side work open right now, in catalogue order. */
  sideWork(): QuestDef[] {
    return QUESTS.filter((q) => q.kind !== 'main' && q.giver !== 'auto' && this.log.stateOf(q.id) === 'available' && q.level <= this.st.level);
  }

  /** Do side work until the player is level enough for `main`; a wall that cannot be climbed fails. */
  private climb(main: QuestDef): void {
    if (this.st.level >= main.level) return;
    const wall: Wall = { main: main.id, wants: main.level, had: this.st.level, sides: [] };
    this.walls.push(wall);
    while (this.st.level < main.level) {
      const next = this.sideWork()[0];
      if (!next) stuck(`${main.id} wants level ${main.level}; the player is ${this.st.level} with no side work left open`);
      this.play(next);
      wall.sides.push(next.id);
    }
  }

  /** Every piece of side work in hand (a reloaded save may hold some) and every piece that comes open, until none does. */
  private allSides(): void {
    for (const q of QUESTS) {
      const s = this.log.stateOf(q.id);
      if (q.kind !== 'main' && !RIDING.has(q.id) && (s === 'active' || s === 'ready')) this.play(q);
    }
    for (let next = this.sideWork()[0]; next; next = this.sideWork()[0]) this.play(next);
  }

  /** From wherever the save stands, to the end of the main quest. */
  story(): void {
    for (const m of MAINS) {
      if (this.log.stateOf(m.id) === 'done') continue;
      if (this.opts.allSides) this.allSides();
      if (this.log.stateOf(m.id) === 'locked') stuck(`${m.id} is locked after its predecessor: needs ${m.requires.filter((r) => this.log.stateOf(r) !== 'done').join(', ')}`);
      if (this.log.stateOf(m.id) === 'available') this.climb(m);
      if (this.log.stateOf(m.id) === 'available') this.opts.beforeMain?.(m);
      this.play(m);
    }
    if (this.opts.allSides) this.allSides();
  }
}

function load(text: string): SaveData {
  const store = new MemoryStorage();
  store.setItem(SAVE_KEY, text);
  const r = readSave(store);
  if (!r.data) throw new Error(`save did not load: ${r.error}`);
  return r.data;
}

function endState(w: Walk): void {
  expect(w.log.stateOf('mq13'), 'mq13').toBe('done');
  expect(w.st.getFlag('queen_dead'), 'queen_dead').toBeTruthy();
  expect(w.st.getFlag('script:scene:count'), 'script:scene:count').toBe(1);
  expect(MAINS.filter((m) => w.log.stateOf(m.id) !== 'done').map((m) => `${m.id} ${w.log.stateOf(m.id)}`), 'main quests not done').toEqual([]);
}

const report = (lines: string[]) => {
  if (process.env.WALK) console.log(lines.join('\n'));
};

// ------------------------------------------------------------------ the walks

afterEach(() => bus.clear());

/** Reload each save into a fresh state and quest log and play on to the end; what fails. */
function finishFrom(saves: { after: string; text: string }[], seed: number, allSides = false): string[] {
  const bad: string[] = [];
  for (const [i, s] of saves.entries()) {
    const w = new Walk(load(s.text), { seed: seed + i, allSides });
    try {
      w.story();
      endState(w);
      const left = allSides ? QUESTS.filter((q) => w.log.stateOf(q.id) !== 'done').map((q) => q.id) : [];
      if (left.length) bad.push(`after ${s.after}: never finished ${left.join(', ')}`);
    } catch (e) {
      bad.push(`after ${s.after}: ${(e as Error).message.split('\n')[0]}`);
    } finally {
      w.dispose();
    }
  }
  return bad;
}

describe('walkthrough: a new save to the end of the main quest', () => {
  const handIns: { after: string; text: string }[] = [];
  const steps: { after: string; text: string }[] = [];

  it('plays mq01 → mq13 in order, with side work only where a level wall stops the story', () => {
    const w = new Walk(newGame(), { onHandIn: (after, text) => handIns.push({ after, text }), onStep: (after, text) => steps.push({ after, text }) });
    expect(w.log.stateOf('mq01'), 'mq01 is taken on at the start').toBe('active');
    try {
      w.story();
    } finally {
      report([
        `order: ${w.order.join(' ')}`,
        `walls: ${w.walls.map((x) => `${x.main} wants ${x.wants} at ${x.had}: ${x.sides.length} side (${x.sides.join(', ')})`).join('; ') || 'none'}`,
        `level ${w.st.level} (${w.st.xp} xp), ${w.kills} kills, ${w.decoys} objectives checked against decoys`,
      ]);
    }
    endState(w);
    // the story ends near its own level: the last climb belongs to the hunts
    expect(w.st.level, 'level at the end').toBeGreaterThanOrEqual(18);
    w.dispose();
  });

  it('finishes from a save written after every hand-in, reloaded into a fresh quest log', () => {
    expect(handIns.length).toBeGreaterThan(MAINS.length - 1);
    expect(finishFrom(handIns, 100)).toEqual([]);
  });

  it('finishes from a save written after every objective, reloaded into a fresh quest log', () => {
    expect(steps.length).toBeGreaterThan(handIns.length);
    expect(finishFrom(steps, 1000)).toEqual([]);
  });
});

describe('walkthrough: every side quest, activity and bounty', () => {
  const steps: { after: string; text: string }[] = [];

  it('the completionist takes every piece of side work as it comes open, and finishes all of it and the story', () => {
    const w = new Walk(newGame(), { allSides: true, seed: 11, onStep: (after, text) => steps.push({ after, text }) });
    try {
      w.story();
    } finally {
      report([`completionist: ${w.order.length} quests, level ${w.st.level}, ${w.kills} kills`, `order: ${w.order.join(' ')}`]);
    }
    endState(w);
    const left = QUESTS.filter((q) => w.log.stateOf(q.id) !== 'done').map((q) => `${q.id} ${w.log.stateOf(q.id)}`);
    expect(left, 'never finished').toEqual([]);
    w.dispose();
  });

  it('the completionist finishes everything from a save written after any objective', () => {
    expect(steps.length).toBeGreaterThan(QUESTS.length);
    expect(finishFrom(steps, 5000, true)).toEqual([]);
  });

  it("does not post a main quest's bounty before the main quest takes it on (its kill would be spent early)", () => {
    const early: string[] = [];
    let w: Walk | null = null;
    expect(RIDERS.size, 'main quests that bring a bounty').toBeGreaterThan(0);
    w = new Walk(newGame(), {
      seed: 3,
      beforeMain: (m) => {
        for (const r of RIDERS.get(m.id) ?? []) if (w!.log.stateOf(r) !== 'locked' || w!.log.board().some((v) => v.id === r)) early.push(`${r} is ${w!.log.stateOf(r)} before ${m.id}`);
      },
    });
    w.story();
    expect(early).toEqual([]);
    w.dispose();
  });

  it('a player who gives up each main quest after its first step and takes it again still finishes the story', () => {
    const w = new Walk(newGame(), { fickle: true, seed: 31 });
    w.story();
    endState(w);
    w.dispose();
  });

  it('a player who goes straight for the boss, before what the quest asks first, still finishes everything', () => {
    const w = new Walk(newGame(), { allSides: true, impatient: true, seed: 29 });
    w.story();
    endState(w);
    expect(QUESTS.filter((q) => w.log.stateOf(q.id) !== 'done').map((q) => q.id), 'never finished').toEqual([]);
    w.dispose();
  });

  it('a player who leaves the side work until after the story can still do all of it', () => {
    const w = new Walk(newGame(), { seed: 23 });
    w.story();
    // everything still open, in catalogue order, as it comes open
    for (let next = w.sideWork()[0], guard = 0; next; next = w.sideWork()[0], guard++) {
      if (guard > QUESTS.length) throw new Error('side work never runs out');
      w.play(next);
    }
    const left = QUESTS.filter((q) => w.log.stateOf(q.id) !== 'done').map((q) => `${q.id} ${w.log.stateOf(q.id)} (wants ${q.level}, is ${w.st.level})`);
    expect(left, 'never finished').toEqual([]);
    w.dispose();
  });
});

// Every save the V2 build wrote (v2-saves.test.ts has what is in them): loaded
// by this one and played on to the end, with nothing handed in twice.
describe('walkthrough: from a save of the V2 game', () => {
  const old: { run: string; after: string; text: string }[] = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v2-saves.json.gz', import.meta.url))).toString());

  it('every one of them still finishes the story, and no quest already handed in is handed in again', () => {
    expect(old.length).toBeGreaterThan(10);
    const bad: string[] = [];
    for (const [i, s] of old.entries()) {
      const save = load(s.text);
      const paid = new Set(Object.entries(save.quests).filter(([, e]) => e.state === 'done').map(([id]) => id));
      const w = new Walk(save, { seed: 9000 + i, allSides: s.run !== 'story' });
      try {
        w.story();
        endState(w);
        const twice = w.order.filter((id, n) => paid.has(id) || w.order.indexOf(id) !== n);
        if (twice.length) bad.push(`${s.run} ${s.after}: paid twice ${twice.join(', ')}`);
        const left = s.run === 'story' ? [] : QUESTS.filter((q) => w.log.stateOf(q.id) !== 'done').map((q) => q.id);
        if (left.length) bad.push(`${s.run} ${s.after}: never finished ${left.join(', ')}`);
      } catch (e) {
        bad.push(`${s.run} ${s.after}: ${(e as Error).message.split('\n')[0]}`);
      } finally {
        w.dispose();
      }
    }
    expect(bad).toEqual([]);
  }, 900_000);
});
