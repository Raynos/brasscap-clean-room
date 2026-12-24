// The quest engine. Quest progress lives in SaveData.quests (through the
// PlayerState); everything else (locked / available, markers, waypoints) is
// derived from it, the catalogues and the bags, so a QuestLog rebuilt from
// the same save shows exactly the same thing.
//
// Objectives advance from bus events. Script keys in onAccept / onComplete
// go out as `script` events for the world; four prefixes are also acted on
// here so quest content can stay self-contained:
//
//   give:<item>[:n]       put items in the bags
//   take:<item>[:n]       take them out (if there)
//   flag:<key>[=<value>]  set a player flag (value 1 when omitted)
//   accept:<questId>      accept that quest too (ignores its level); until this
//                         quest is taken, that one is not offered on its own

import { bus, type GameEvents, type V3 } from '../../core/events';
import type { DialogLine, ObjectiveDef, QuestDef, SaveData } from '../defs';
import { getEnemy, getItem, getNpc, LOOT } from '../data';
import { numberOf } from '../../story/small-talk';
import { idleOf } from '../data/npcs';
import { QUESTS } from '../data/quests';
import { collectiblesOf } from '../data/collectibles';
import { POIS, poi, type Poi } from '../../world/pois';
import { questRewardXp } from '../rules/leveling';
import type { PlayerState } from '../rules/player-state';
import { DUELS } from '../duel-logic';
import { BOSS_GATES, BOSS_QUEST_ITEMS } from './boss-items';
import { markFor, type MarkWorld } from './marks';
import type {
  Conversation,
  IQuestLog,
  ObjectiveView,
  QuestMarker,
  QuestState,
  QuestView,
  Waypoint,
} from './types';

type Entry = SaveData['quests'][string];

/** Default radius of a 'reach' objective (2D metres) and its vertical tolerance. */
export const REACH_RADIUS = 12;
export const REACH_HEIGHT = 25;

/** NPC id of the bounty board; it stands at this POI. */
export const BOARD = 'board';
const BOARD_POI = 'bounty_board';

const KIND_ORDER: Record<QuestDef['kind'], number> = { main: 0, side: 1, bounty: 2, activity: 3 };

/** Payload fields an 'event' objective's `key` is compared against. */
const KEY_FIELDS = [
  'key',
  'id',
  'questId',
  'itemId',
  'npcId',
  'regionId',
  'poiId',
  'activityId',
  'enemyId',
  'defId',
  'duelId',
  'bountyId',
  'kind',
  'to',
] as const;

/** Items some loot table drops; a 'collect' of anything else is a world pickup. */
const DROPPED: ReadonlySet<string> = new Set(LOOT.flatMap((t) => [...t.rolls, ...(t.oneOf ?? [])].map((e) => e.id)));

const POI_BY_ID = new Map(POIS.map((p) => [p.id, p]));

/** Does an enemy id match a pattern ('tin_*' is a prefix wildcard)? */
export function enemyMatches(pattern: string | string[], id: string): boolean {
  const list = Array.isArray(pattern) ? pattern : [pattern];
  return list.some((p) => (p.endsWith('*') ? id.startsWith(p.slice(0, -1)) : p === id));
}

/** The POI that stands for a region on the map: same id if one exists, else its first POI. */
export function regionPoi(region: string): Poi | undefined {
  return POI_BY_ID.get(region) ?? POIS.find((p) => p.region === region);
}

function nearestPoi(pos: V3): Poi | undefined {
  let best: Poi | undefined;
  let bestD = Infinity;
  for (const p of POIS) {
    const dy = p.y === undefined ? 0 : (pos.y - p.y) * 2;
    const d = (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

const surveyCaps = collectiblesOf('brass_cap').map(c => c.id);

function objectiveNeed(o: ObjectiveDef): number {
  if (o.type === 'kill' || o.type === 'collect') return Math.max(1, o.count);
  if (o.type === 'event') return Math.max(1, o.count ?? 1);
  return 1;
}

function splitKey(key: string): [string, string] | null {
  const i = key.indexOf(':');
  return i < 0 ? null : [key.slice(0, i), key.slice(i + 1)];
}

/** Flag kept when a boss a later objective wants dies before its turn: that objective is done when it comes up. */
export const aheadFlag = (questId: string, objective: number) => `quest_ahead:${questId}:${objective}`;

/** `item[:n]` → [item, n]. */
function itemArg(arg: string): [string, number] {
  const m = /^(.*?):(\d+)$/.exec(arg);
  return m ? [m[1]!, Number(m[2])] : [arg, 1];
}

export interface QuestPickup {
  questId: string;
  item: string;
  count: number;
  poi: string;
}

export class QuestLog implements IQuestLog {
  private readonly defs: QuestDef[];
  private readonly byId: Map<string, QuestDef>;
  /**
   * Quests another quest takes on with it (`accept:` in its onAccept), by the
   * quest that takes them: the poster for a main quest's boss. They are not
   * offered on their own before that quest is taken, so the kill is never
   * spent early (a duel won for good, a boss that does not come back); nor
   * before the step that takes them, for one taken on part way (onStep).
   */
  private readonly takenBy = new Map<string, { quest: string; step: number }>();
  private readonly unsubs: (() => void)[] = [];
  private rev = 0;
  private lastPos: V3 | null = null;
  private region: string | null = null;
  /** Talk objectives just completed by npc:talked, still owed their dialogue beat. */
  private readonly owedBeats = new Map<string, Set<string>>();

  /** Optional, authoritative: the region id at a world position (else last region entered or nearest POI). */
  regionAt?: (pos: V3) => string | undefined;
  /**
   * Optional: where an NPC stands right now (the world's actor). Waypoints to
   * a person point at them, not at their POI: town folk stand on their own
   * boardwalk, Wen under the mast at Candlewick, and those can be 7-16 m off
   * the POI. Without it, the POI.
   */
  npcAt?: (npcId: string) => V3 | undefined;
  /** What the running game can tell a mark (marks.ts): who still stands, what lies on the ground. */
  markWorld: MarkWorld = {};
  /** Random source for idle lines (tests may pin it). */
  rng: () => number = Math.random;

  constructor(
    private readonly state: PlayerState,
    defs: QuestDef[] = QUESTS,
  ) {
    this.defs = defs;
    this.byId = new Map(defs.map((d) => [d.id, d]));
    for (const d of defs) for (const [step, keys] of [[0, d.onAccept ?? []] as const, ...Object.entries(d.onStep ?? {}).map(([i, ks]) => [Number(i), ks] as const)]) for (const k of keys) if (k.startsWith('accept:')) this.takenBy.set(k.slice('accept:'.length), { quest: d.id, step });

    const on = <K extends keyof GameEvents>(type: K, fn: (p: GameEvents[K]) => void) => this.unsubs.push(bus.on(type, fn));
    on('enemy:killed', (p) => this.onKill(p.defId, p.pos));
    on('item:gained', (p) => this.onItems(p.itemId));
    on('item:lost', (p) => this.onItems(p.itemId));
    on('collectible:found', ({ kind }) => {
      if (kind === 'cap') this.onItems('brass_cap');
    });
    on('npc:talked', (p) => this.onTalked(p.npcId));
    on('interact', (p) => this.onInteract(p.id));
    on('region:entered', (p) => {
      this.region = p.regionId;
      this.onPlace(p.regionId);
    });
    on('poi:discovered', (p) => this.onPlace(p.poiId));
    on('player:levelup', () => {
      this.bump();
      this.autoAccept();
    });

    const events = new Set<string>();
    for (const d of defs) for (const o of d.objectives) if (o.type === 'event') events.add(o.event);
    for (const ev of events) {
      this.unsubs.push(bus.on(ev as keyof GameEvents, (p: unknown) => this.onEvent(ev, p as Record<string, unknown>)));
    }

    for (const id of Object.keys(this.save)) this.checkDelivery(id);
    // Catch up anything the save already satisfies (items in the bags, new auto quests).
    for (const id of Object.keys(this.save)) if (this.save[id]!.state === 'active') this.settle(id);
    for (const d of defs) if (d.turnIn === 'auto' && this.save[d.id]?.state === 'ready') this.complete(d);
    this.restoreBossItems();
    this.autoAccept();
  }

  dispose(): void {
    for (const u of this.unsubs.splice(0)) u();
  }

  get revision(): number {
    return this.rev;
  }

  private get save(): SaveData['quests'] {
    return this.state.save.quests;
  }

  private bump(): void {
    this.rev++;
  }

  // ------------------------------------------------------------ state

  def(id: string): QuestDef | undefined {
    return this.byId.get(id);
  }

  stateOf(id: string): QuestState {
    const def = this.byId.get(id);
    if (!def) return 'locked';
    const e = this.save[id];
    if (e) return e.state;
    const taker = this.takenBy.get(id);
    if (taker) {
      const t = this.save[taker.quest];
      if (!t || (t.state === 'active' && t.objective < taker.step)) return 'locked';
    }
    return def.requires.every((r) => this.save[r]?.state === 'done') ? 'available' : 'locked';
  }

  private lowLevel(def: QuestDef): boolean {
    return this.state.level < def.level;
  }

  private canAccept(def: QuestDef): boolean {
    return this.stateOf(def.id) === 'available' && !this.lowLevel(def);
  }

  private order(a: QuestDef, b: QuestDef): number {
    return KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.level - b.level || this.defs.indexOf(a) - this.defs.indexOf(b);
  }

  // ------------------------------------------------------------ views

  view(id: string): QuestView | undefined {
    const def = this.byId.get(id);
    if (!def) return undefined;
    const st = this.stateOf(id);
    const e = this.save[id];
    const n = def.objectives.length;
    const current = st === 'done' || st === 'ready' ? n : st === 'active' ? Math.min(e!.objective, n) : 0;
    const objectives: ObjectiveView[] = def.objectives.map((o, i) => {
      const need = objectiveNeed(o);
      const done = i < current;
      const v: ObjectiveView = { text: o.text, done };
      if (need > 1) {
        v.need = need;
        v.count = done ? need : i === current && st === 'active' ? Math.min(need, e!.count) : 0;
      }
      return v;
    });
    return {
      id: def.id,
      name: def.name,
      kind: def.kind,
      level: def.level,
      state: st,
      giver: def.giver,
      giverAt: def.giverAt,
      turnIn: def.turnIn,
      summary: def.turned && this.past(def.id, def.turned.step) ? def.turned.summary : def.summary,
      objectives,
      current,
      rewards: {
        // what it pays you now: less once you have outgrown it
        xp: questRewardXp(def.rewards.xp, def.level, this.state.level),
        money: def.rewards.money,
        items: (def.rewards.items ?? []).map((x) => ({ ...x })),
        choice: [...(def.rewards.choice ?? [])],
      },
    };
  }

  list(state: QuestState): QuestView[] {
    return this.defs
      .filter((d) => this.stateOf(d.id) === state)
      .sort((a, b) => this.order(a, b))
      .map((d) => this.view(d.id)!);
  }

  /** Active and ready quests: main first, then most recently accepted. */
  private open(): QuestDef[] {
    const ids = Object.keys(this.save).filter((id) => this.byId.has(id) && this.save[id]!.state !== 'done');
    const recent = ids.reverse().map((id) => this.byId.get(id)!);
    return [...recent.filter((d) => d.kind === 'main'), ...recent.filter((d) => d.kind !== 'main')];
  }

  tracked(): QuestView[] {
    return this.inOrder().map((d) => this.view(d.id)!);
  }

  /**
   * The three the line and the arrow speak of, the first one first: a quest whose
   * business is going on this minute (a raid), the main quest, the others. With no main quest in
   * hand, who gives the next one stands in its place; but after the work already taken on while
   * the drifter is still too green for it.
   */
  private inOrder(): QuestDef[] {
    const open = this.open();
    const now = open.filter((d) => this.isOn(d));
    const out = [...now, ...open.filter((d) => !now.includes(d))];
    const next = open.some((d) => d.kind === 'main') ? undefined : this.nextMain();
    if (next) out.splice(next.level > this.state.level ? Math.min(out.length, 2) : now.length, 0, next);
    return out.slice(0, 3);
  }

  /** Is what this quest waits on happening now? */
  private isOn(d: QuestDef): boolean {
    const e = this.save[d.id];
    const o = e?.state === 'active' ? d.objectives[e.objective] : undefined;
    return !!this.on && o?.type === 'event' && o.event === 'happening:ended' && o.key === this.on;
  }

  /** The main quest to pick up next when none is in hand. */
  private nextMain(): QuestDef | undefined {
    return this.defs.filter((d) => d.kind === 'main' && this.stateOf(d.id) === 'available').sort((a, b) => this.order(a, b))[0];
  }

  board(): QuestView[] {
    return this.defs
      .filter((d) => d.giver === BOARD)
      .filter((d) => {
        const s = this.stateOf(d.id);
        return s !== 'locked' && s !== 'done';
      })
      .sort((a, b) => a.level - b.level)
      .map((d) => this.view(d.id)!);
  }

  marker(npcId: string): QuestMarker {
    let available = false;
    let active = false;
    let low = false;
    for (const d of this.defs) {
      const st = this.stateOf(d.id);
      if (st === 'ready' && d.turnIn === npcId) return 'ready';
      if (st === 'active' && this.talkTarget(d) === npcId) return 'ready';
      if (st === 'available' && d.giver === npcId) {
        if (this.lowLevel(d)) low = true;
        else available = true;
      }
      if (st === 'active' && (d.turnIn === npcId || d.giver === npcId)) active = true;
    }
    if (available) return 'available';
    if (active) return 'active';
    if (low) return 'low';
    return 'none';
  }

  private talkTarget(def: QuestDef): string | undefined {
    const e = this.save[def.id];
    const o = e && e.state === 'active' ? def.objectives[e.objective] : undefined;
    return o?.type === 'talk' ? o.npc : undefined;
  }

  // ------------------------------------------------------------ conversation

  /** The numbered lines a talk with this NPC may hold just now, for the voices to be fetched. Changes nothing. */
  mayTalk(npcId: string): string[] {
    const out: DialogLine[] = [];
    for (const d of this.defs) {
      const state = this.stateOf(d.id);
      if (state === 'ready' && d.turnIn === npcId) out.push(...d.complete);
      if (state !== 'active') continue;
      const wanted = this.talkTarget(d) === npcId;
      if (wanted || d.giver === npcId || d.turnIn === npcId) out.push(...beatOf(d.progress, npcId));
      // (the talk may be the last thing it wanted, and the hand-in follows at once)
      if (wanted && d.turnIn === npcId && this.save[d.id]!.objective >= d.objectives.length - 1) out.push(...d.complete);
    }
    const offers = this.defs.filter((d) => d.giver === npcId && this.canAccept(d)).sort((a, b) => this.order(a, b));
    if (offers.length) out.push(...offers[0]!.offer);
    return out.flatMap((l) => (l.id ? [l.id] : []));
  }

  /** What they will say if they have no work for the drifter: settled before it is asked, so that its voice can be fetched; and
   *  not what they said the last time. */
  private smallTalk(npcId: string): string | null {
    const npc = getNpc(npcId);
    const all = npc && !this.quiet ? idleOf(npc, this.past) : [];
    if (!all.length) return null;
    const was = this.next.get(npcId);
    if (was && all.includes(was)) return was;
    const idle = all.length > 1 ? all.filter((t) => t !== this.last.get(npcId)) : all;
    const text = idle[Math.floor(this.rng() * idle.length) % idle.length]!;
    this.next.set(npcId, text);
    return text;
  }
  private readonly next = new Map<string, string>();
  private readonly last = new Map<string, string>();

  /** The number of that, for whoever is right in front of them; null if it is only written. */
  maySay(npcId: string): string | null {
    const text = this.smallTalk(npcId);
    return text ? numberOf(npcId, text) : null;
  }

  talk(npcId: string): Conversation {
    const npc = getNpc(npcId);
    const conv: Conversation = { npc: npcId, lines: [], offers: [], turnIns: [] };
    if (npc?.shop) conv.shop = npc.shop;

    // 1. Hand-ins.
    const ready = this.defs.filter((d) => d.turnIn === npcId && this.stateOf(d.id) === 'ready').sort((a, b) => this.order(a, b));
    if (ready.length) {
      for (const d of ready) conv.lines.push(...d.complete);
      conv.turnIns = ready.map((d) => this.view(d.id)!);
      this.owedBeats.delete(npcId);
      return conv;
    }

    // 2. In progress: this NPC's beat of each quest they are part of (a talk target first).
    const owed = this.owedBeats.get(npcId);
    this.owedBeats.delete(npcId);
    const involved = this.open()
      // (the talk itself may have been the last thing it wanted: Agnes, with the spectacles in your bag already)
      .filter((d) => this.stateOf(d.id) === 'active' || (owed?.has(d.id) && this.stateOf(d.id) === 'ready'))
      .filter((d) => owed?.has(d.id) || this.talkTarget(d) === npcId || d.giver === npcId || d.turnIn === npcId)
      .sort((a, b) => {
        const ta = owed?.has(a.id) || this.talkTarget(a) === npcId ? 0 : 1;
        const tb = owed?.has(b.id) || this.talkTarget(b) === npcId ? 0 : 1;
        return ta - tb || this.order(a, b);
      });
    for (const d of involved) {
      const beat = beatOf(d.progress, npcId);
      if (beat.length) {
        conv.lines.push(...beat);
        // (told for the first time, it is no moment for his wares: ask him again)
        if (owed?.has(d.id) || this.talkTarget(d) === npcId) delete conv.shop;
        break;
      }
    }
    if (conv.lines.length) return conv;

    // 3. Offers: the best quest speaks; every acceptable one is offered.
    const offers = this.defs.filter((d) => d.giver === npcId && this.canAccept(d)).sort((a, b) => this.order(a, b));
    if (offers.length) {
      conv.lines.push(...offers[0]!.offer);
      conv.offers = offers.map((d) => this.view(d.id)!);
      return conv;
    }

    // 4. Small talk.
    const text = this.smallTalk(npcId);
    if (text) {
      const id = numberOf(npcId, text);
      conv.lines.push(id ? { who: npcId, id, text } : { who: npcId, text });
      this.next.delete(npcId);
      this.last.set(npcId, text);
    }
    return conv;
  }

  // ------------------------------------------------------------ accept / turn in / abandon

  accept(id: string): boolean {
    const def = this.byId.get(id);
    if (!def || !this.canAccept(def)) return false;
    this.start(def);
    return true;
  }

  private start(def: QuestDef): void {
    delete this.save[def.id];
    this.save[def.id] = { state: 'active', objective: 0, count: 0 };
    this.bump();
    bus.emit('quest:accepted', { questId: def.id });
    bus.emit('toast', { text: `New quest: ${def.name}`, kind: 'quest' });
    // (the first of all is there from the first picture, and its name comes up over the black at the end of the ride:
    // the card stood in front of the first of them as he struck)
    if (def.id !== 'mq01') bus.emit('banner', { title: def.name, sub: def.kind === 'main' ? 'Main quest accepted' : def.kind === 'bounty' ? 'Bounty taken' : 'Quest accepted' });
    this.scripts(def.onAccept);
    this.settle(def.id);
  }

  // Wyrm teeth can be sold. Unlike a survey find the last objective is
  // a delivery, so reopening it must not replay the storm or the kills.
  private checkDelivery(id: string): void {
    const entry = this.save[id];
    if (entry?.state !== 'ready') return;
    const def = this.byId.get(id);
    const last = def?.objectives.at(-1);
    if (!def || last?.type !== 'collect' || !def.onComplete?.includes(`take:${last.item}:${last.count}`)) return;
    const count = this.state.inv.count(last.item);
    if (count >= last.count) return;
    this.save[id] = { state: 'active', objective: def.objectives.length - 1, count };
    this.bump();
  }

  turnIn(id: string, choice?: string): boolean {
    this.checkDelivery(id);
    const def = this.byId.get(id);
    if (!def || this.stateOf(id) !== 'ready') return false;
    return this.complete(def, choice);
  }

  /** Pay out and close a ready quest. Never waits on bag space: what does not fit is held (PlayerState.owe). */
  private complete(def: QuestDef, choice?: string): boolean {
    // Room for the rewards, counting the slots the quest items free up.
    const handIns = def.objectives.filter((o): o is Extract<ObjectiveDef, { type: 'collect' }> => o.type === 'collect' && getItem(o.item)?.kind === 'quest');
    const choices = def.rewards.choice ?? [];
    const picked = choices.length ? (choice && choices.includes(choice) ? choice : choices[0]!) : undefined;
    const gifts = [...(def.rewards.items ?? []), ...(picked ? [{ id: picked, count: 1 }] : [])];

    for (const o of handIns) {
      const n = Math.min(o.count, this.state.inv.count(o.item));
      if (n > 0) this.state.takeItem(o.item, n);
    }
    this.save[def.id] = { state: 'done', objective: def.objectives.length, count: 0 };
    this.bump();
    const xp = questRewardXp(def.rewards.xp, def.level, this.state.level);
    if (xp > 0) this.state.gainXp(xp);
    if (def.rewards.money > 0) this.state.addMoney(def.rewards.money);
    // full bags never block a hand-in: what does not fit is held until there is room
    for (const g of gifts) this.state.grant(g.id, g.count);

    bus.emit('quest:completed', { questId: def.id });
    if (def.kind === 'bounty') bus.emit('bounty:claimed', { bountyId: def.id });
    bus.emit('toast', { text: `Quest complete: ${def.name}`, kind: 'quest' });
    bus.emit('banner', { title: def.name, sub: def.kind === 'bounty' ? 'Bounty claimed' : 'Quest complete' });
    this.scripts(def.onComplete);
    // (a boss just shut away for good may be the last thing a poster was waiting for)
    for (const id of this.activeIds()) this.settle(id);
    this.restoreBossItems();
    this.autoAccept();
    return true;
  }

  /**
   * A quest item only a boss carried, for a quest still to be done, whose
   * boss is gone for good (its gate flag is set, or the quest that sets it is
   * done) but which is not in the bags: its bag was left lying. Hand it back.
   */
  private restoreBossItems(): void {
    for (const b of BOSS_QUEST_ITEMS) {
      const key = b.gate.startsWith('script:') ? b.gate.slice('script:'.length) : b.gate;
      const gone = !!this.state.getFlag(b.gate) || this.defs.some((d) => this.save[d.id]?.state === 'done' && (d.onComplete ?? []).includes(key));
      if (!gone) continue;
      let need = 0;
      for (const d of this.defs) {
        if (this.stateOf(d.id) === 'done') continue;
        for (const o of d.objectives) if (o.type === 'collect' && o.item === b.item) need = Math.max(need, o.count);
      }
      const short = need - this.state.inv.count(b.item);
      if (short <= 0) continue;
      if (this.state.giveItem(b.item, short) < short) {
        const name = getItem(b.item)?.name ?? b.item;
        bus.emit('toast', { text: `${name}: picked up from where it fell`, kind: 'loot' });
      }
    }
  }

  abandon(id: string): boolean {
    const def = this.byId.get(id);
    const st = this.stateOf(id);
    if (!def || (st !== 'active' && st !== 'ready') || def.giver === 'auto') return false;
    delete this.save[id];
    if (def.kind === 'bounty') def.objectives.forEach((_, i) => {
      delete this.state.save.flags[aheadFlag(id, i)];
    });
    // Hand back the quest items it gave out.
    for (const key of def.onAccept ?? []) {
      const s = splitKey(key);
      if (s?.[0] !== 'give') continue;
      const [item, n] = itemArg(s[1]);
      if (getItem(item)?.kind === 'quest') this.state.takeItem(item, Math.min(n, this.state.inv.count(item)));
    }
    this.bump();
    bus.emit('toast', { text: `Abandoned: ${def.name}`, kind: 'quest' });
    return true;
  }

  /** Accept every unlocked quest whose giver is 'auto'. */
  private autoAccept(): void {
    for (const d of this.defs) if (d.giver === 'auto' && this.canAccept(d)) this.start(d);
  }

  private scripts(keys: string[] | undefined): void {
    for (const key of keys ?? []) {
      const s = splitKey(key);
      if (s) {
        const [op, arg] = s;
        if (op === 'give') {
          const [item, n] = itemArg(arg);
          // gear handed over for the job goes straight into an empty slot: a loaned gun is for shooting
          // (full bags do not come into it: the next step may need the thing in hand)
          if (n === 1 && this.state.wearIfFree(item)) {
            // in hand
          } else this.state.grant(item, n);
        } else if (op === 'take') {
          const [item, n] = itemArg(arg);
          const have = this.state.inv.count(item);
          if (have > 0) this.state.takeItem(item, Math.min(n, have));
        } else if (op === 'flag') {
          const eq = arg.indexOf('=');
          if (eq < 0) this.state.setFlag(arg, 1);
          else {
            const v = arg.slice(eq + 1);
            this.state.setFlag(arg.slice(0, eq), v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v);
          }
        } else if (op === 'accept') {
          const q = this.byId.get(arg);
          if (q && this.stateOf(arg) === 'available') this.start(q);
        }
      }
      bus.emit('script', { key });
    }
  }

  // ------------------------------------------------------------ progress

  private current(id: string): { def: QuestDef; e: Entry; o: ObjectiveDef } | null {
    const def = this.byId.get(id);
    const e = this.save[id];
    if (!def || !e || e.state !== 'active') return null;
    const o = def.objectives[e.objective];
    return o ? { def, e, o } : null;
  }

  private activeIds(): string[] {
    return Object.keys(this.save).filter((id) => this.save[id]!.state === 'active' && this.byId.has(id));
  }

  /** Add progress to the current objective; completes it when full. */
  private progress(id: string, add: number, absolute = false): void {
    const c = this.current(id);
    if (!c) return;
    const need = objectiveNeed(c.o);
    const next = Math.max(0, Math.min(need, absolute ? add : c.e.count + add));
    if (next === c.e.count && next < need) return;
    c.e.count = next;
    this.bump();
    if (need > 1) bus.emit('quest:progress', { questId: id, objective: c.e.objective, count: next, need });
    if (next >= need) this.advance(id);
  }

  private advance(id: string): void {
    const c = this.current(id);
    if (!c) return;
    const done = c.e.objective;
    c.e.objective++;
    c.e.count = 0;
    this.bump();
    bus.emit('quest:objective', { questId: id, objective: done });
    this.scripts(c.def.onStep?.[done + 1]);
    // (what to do next is the tracker's to say: it opens out and flashes when an objective moves,
    // and a line in the feed as well said it twice)
    this.settle(id);
  }

  /** Complete whatever the current objective already satisfies; mark ready at the end. */
  private settle(id: string): void {
    for (let guard = 0; guard < 64; guard++) {
      const def = this.byId.get(id);
      const e = this.save[id];
      if (!def || !e || e.state !== 'active') return;
      if (e.objective >= def.objectives.length) {
        e.objective = def.objectives.length;
        e.count = 0;
        e.state = 'ready';
        this.bump();
        if (def.turnIn === 'auto') {
          this.complete(def);
        } else {
          // (who to go back to is the tracker's line, which opens out and flashes for it: not the feed's too)
        }
        return;
      }
      const o = def.objectives[e.objective]!;
      if (o.type === 'collect') {
        const have = Math.min(o.count, this.collected(o.item));
        if (have !== e.count) {
          e.count = have;
          this.bump();
        }
        if (have < o.count) return;
      } else if (o.type === 'reach') {
        if (!this.lastPos || !this.near(o.poi, o.radius, this.lastPos)) return;
      } else if (o.type === 'kill') {
        if (!this.state.getFlag(aheadFlag(id, e.objective)) && !(o.count === 1 && this.spent(o.enemy))) return;
      } else if (o.type === 'event' && o.event === 'duel:finished' && o.key) {
        if (!this.state.getFlag(`duel:done:${o.key}`)) return;
      } else {
        return;
      }
      const before = e.objective;
      e.objective++;
      e.count = 0;
      this.bump();
      bus.emit('quest:objective', { questId: id, objective: before });
      this.scripts(def.onStep?.[before + 1]);
    }
  }

  /**
   * Dead for good: a duel won, or a boss the story has shut away. A poster for
   * one of these (given up, and taken again after the kill) is settled when it
   * is taken, or it would hang there for ever.
   */
  private spent(enemy: string | readonly string[]): boolean {
    return [enemy].flat().every((id) => {
      const duel = DUELS.find((d) => d.enemy === id);
      const gate = BOSS_GATES.get(id as string);
      return (!!duel && !!this.state.getFlag(`duel:done:${duel.id}`)) || (!!gate && !!this.state.getFlag(gate));
    });
  }

  private near(poiId: string, radius: number | undefined, pos: V3): boolean {
    const p = POI_BY_ID.get(poiId);
    if (!p) return false;
    const r = radius ?? REACH_RADIUS;
    if ((pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 > r * r) return false;
    return p.y === undefined || Math.abs(pos.y - p.y) <= REACH_HEIGHT;
  }

  /** Did a kill at `pos` happen in `region`? The world's resolver decides if set; else the region the player last entered or the kill's nearest POI may vouch for it. */
  private inRegion(pos: V3, region: string): boolean {
    if (this.regionAt) return this.regionAt(pos) === region;
    return this.region === region || nearestPoi(pos)?.region === region;
  }

  /** Is a job under way that counts these? (Then no poster counts them aloud beside it: "1/3" and "1/8" for one coyote.) */
  counting(defId: string): boolean {
    return this.activeIds().some((id) => {
      const o = this.current(id)?.o;
      return o?.type === 'kill' && enemyMatches(o.enemy, defId);
    });
  }

  private onKill(defId: string, pos: V3): void {
    for (const id of this.activeIds()) {
      const c = this.current(id);
      if (c?.o.type === 'kill' && enemyMatches(c.o.enemy, defId) && (!c.o.region || this.inRegion(pos, c.o.region))) this.progress(id, 1);
      else if (c) this.killAhead(id, c.e.objective, defId, pos);
    }
  }

  /**
   * A placed boss does not come back once killed, so one killed before its
   * turn (straight past the Deacon's acolytes, down to Ma Hobb before the
   * rim is cleared) is kept: its objective is done when it comes up.
   */
  private killAhead(id: string, at: number, defId: string, pos: V3): void {
    // Names on the same poster are a set, even if the log lists them
    // in order. Reuse the existing saved credit for a later target.
    const def = this.byId.get(id)!;
    if (def.kind !== 'bounty' && !getEnemy(defId)?.boss) return;
    def.objectives.forEach((o, i) => {
      if (i <= at || o.type !== 'kill' || o.count !== 1 || !enemyMatches(o.enemy, defId)) return;
      if (o.region && !this.inRegion(pos, o.region)) return;
      this.state.setFlag(aheadFlag(id, i), 1);
    });
  }

  private collected(itemId: string): number {
    if (itemId !== 'brass_cap') return this.state.inv.count(itemId);
    // Older saves can have finds without their bag items. Each real spot counts once.
    let found = 0;
    for (const id of surveyCaps) if (this.state.save.collected.includes(id)) found++;
    return found;
  }

  private onItems(itemId: string): void {
    for (const id of Object.keys(this.save)) this.checkDelivery(id);
    for (const id of this.activeIds()) {
      const c = this.current(id);
      if (c?.o.type !== 'collect' || c.o.item !== itemId) continue;
      this.progress(id, this.collected(itemId), true);
    }
  }

  private onTalked(npcId: string): void {
    for (const id of this.activeIds()) {
      const c = this.current(id);
      if (c?.o.type !== 'talk' || c.o.npc !== npcId) continue;
      let set = this.owedBeats.get(npcId);
      if (!set) this.owedBeats.set(npcId, (set = new Set()));
      set.add(id);
      this.advance(id);
    }
  }

  private onInteract(target: string): void {
    for (const id of this.activeIds()) {
      const c = this.current(id);
      if (c?.o.type === 'interact' && c.o.id === target) this.advance(id);
    }
  }

  private onPlace(placeId: string): void {
    for (const id of this.activeIds()) {
      const c = this.current(id);
      if (c?.o.type === 'reach' && c.o.poi === placeId) this.advance(id);
    }
  }

  private onEvent(event: string, payload: Record<string, unknown> | undefined): void {
    const p = payload ?? {};
    // A lost duel or a failed happening does not count.
    if (p.won === false || p.success === false) return;
    for (const id of this.activeIds()) {
      const c = this.current(id);
      if (c?.o.type !== 'event' || c.o.event !== event) continue;
      const key = c.o.key;
      if (key !== undefined && !KEY_FIELDS.some((f) => p[f] === key)) continue;
      this.progress(id, 1);
    }
  }

  update(_dt: number, playerPos: V3): void {
    this.lastPos = { x: playerPos.x, y: playerPos.y, z: playerPos.z };
    for (const id of this.activeIds()) {
      const c = this.current(id);
      if (c?.o.type === 'reach' && this.near(c.o.poi, c.o.radius, playerPos)) this.advance(id);
    }
  }

  // ------------------------------------------------------------ map

  waypoints(): Waypoint[] {
    const out: Waypoint[] = [];
    let told = false;
    for (const def of this.inOrder()) {
      if (this.isOn(def) && this.extra) {
        // where it is going on, and once is enough
        const o = def.objectives[this.save[def.id]!.objective]!;
        out.push({ ...this.extra, questId: def.id, label: o.text });
        told = true;
      } else if (this.save[def.id]) {
        const wp = this.waypointFor(def);
        if (wp) out.push(wp);
      } else {
        // no main quest in hand: whoever gives the next one
        const npc = getNpc(def.giver);
        const p = npc ? POI_BY_ID.get(npc.poi) : undefined;
        if (npc && p) out.push(this.atNpc(at(def.id, `${def.name}: see ${npc.name}`, p, { npc: npc.id })));
      }
    }
    if (this.extra && !told) out.push(this.extra);
    return out;
  }

  /** Something that is on just now (a happening, by its id): on the map after the quests, or first with the quest that waits on it. */
  pointAt(wp: Waypoint | null, id: string | null = null): void {
    this.extra = wp;
    this.on = wp && id;
    this.bump();
  }
  private extra: Waypoint | null = null;
  private on: string | null = null;

  /** From Sam's "Get everyone up to the platform" until the count is over: the last of the story, told in one piece. */
  finale(): boolean {
    if (this.stateOf('mq12') === 'done') return this.stateOf('mq13') !== 'done';
    return this.stateOf('mq12') === 'ready' || this.objectiveIndex('mq12') >= 10;
  }

  /**
   * Does the main story have the stage, so that nothing may start by chance? A
   * chase and a walk with somebody have it wherever they go; a fight, a match,
   * a duel, a scene or a ride has it all round its place; and whatever the step
   * is, so has the last of the way to it.
   */
  mainHolds(p: V3): boolean {
    const def = this.open().find((d) => d.kind === 'main');
    const e = def && this.save[def.id]!;
    const o = def && e!.state === 'active' ? def.objectives[e!.objective] : undefined;
    if (o?.type === 'event' && (o.key === 'foreman:caught' || o.key === 'scene:rim')) return true;
    // The Longrope itself is the approach to the siege. Its north end
    // is still well outside the normal quiet radius of the ranch.
    if (def?.id === 'mq03' && this.objectiveIndex(def.id) === 1) {
      const north = poi('longrope_north');
      const ranch = poi('lazy_k');
      const dx = ranch.x - north.x, dz = ranch.z - north.z;
      const t = Math.max(0, Math.min(1, ((p.x-north.x)*dx + (p.z-north.z)*dz)/(dx*dx + dz*dz)));
      if (Math.hypot(p.x-north.x-t*dx, p.z-north.z-t*dz) < 45) return true;
    }
    const at = def ? this.waypointFor(def) : this.waypoints().find((w) => this.def(w.questId)?.kind === 'main');
    const r = o?.type === 'event' || o?.type === 'kill' ? 250 : 80;
    return !!at && Math.hypot(at.x - p.x, at.z - p.z) < r;
  }

  /** A waypoint to a person, moved onto them when the world knows where they stand. */
  private atNpc(wp: Waypoint): Waypoint {
    const p = wp.npc ? this.npcAt?.(wp.npc) : undefined;
    if (p) {
      wp.x = p.x;
      wp.z = p.z;
      wp.y = p.y;
    }
    return wp;
  }

  private waypointFor(def: QuestDef): Waypoint | undefined {
    const e = this.save[def.id]!;
    if (e.state === 'ready') {
      if (def.turnIn === BOARD) {
        const p = POI_BY_ID.get(BOARD_POI);
        return p ? at(def.id, `${def.name}: claim at the bounty board`, p) : undefined;
      }
      const npc = getNpc(def.turnIn);
      const p = npc ? POI_BY_ID.get(npc.poi) : undefined;
      return npc && p ? this.atNpc(at(def.id, `${def.name}: return to ${npc.name}`, p, { npc: npc.id })) : undefined;
    }
    const o = def.objectives[e.objective];
    if (!o) return undefined;
    switch (o.type) {
      case 'reach': {
        const p = POI_BY_ID.get(o.poi);
        return p ? at(def.id, o.text, p) : undefined;
      }
      case 'talk': {
        const npc = getNpc(o.npc);
        const p = npc ? POI_BY_ID.get(npc.poi) : undefined;
        return npc && p ? this.atNpc(at(def.id, o.text, p, { npc: npc.id })) : undefined;
      }
      default: {
        // on the thing itself where there is one (marks.ts), else on the place
        const p = (o.where ? POI_BY_ID.get(o.where) : undefined) ?? (o.type === 'kill' && o.region ? regionPoi(o.region) : undefined);
        const m = markFor(o, this.markWorld, this.lastPos);
        if (m) return { questId: def.id, label: o.text, ...m, ...(p ? { poi: p.id } : {}) };
        return p ? at(def.id, o.text, p) : undefined;
      }
    }
  }

  /** Quest items the world should place right now: current 'collect' objectives of items no loot table drops. */
  pickups(): QuestPickup[] {
    const out: QuestPickup[] = [];
    for (const id of this.activeIds()) {
      const c = this.current(id);
      if (c?.o.type === 'collect' && c.o.where && !DROPPED.has(c.o.item)) {
        out.push({ questId: id, item: c.o.item, count: c.o.count - c.e.count, poi: c.o.where });
      }
    }
    return out;
  }

  /** Set by the world: something is going on that nobody chats through (a raid). */
  hush: () => boolean = () => false;
  /** No small talk: from the shot that kills Amos until Ada has been told, and in a raid. */
  get quiet(): boolean {
    return this.hush() || (this.past('mq04', 2) && this.stateOf('mq04') !== 'done');
  }

  /** Is that step of that quest behind the player? */
  readonly past = (id: string, step: number): boolean => {
    const e = this.save[id];
    return !!e && (e.state === 'done' || e.state === 'ready' || (e.state === 'active' && e.objective >= step));
  };

  /** Index of the current objective of an active quest (-1 otherwise); for world scripts. */
  objectiveIndex(id: string): number {
    const e = this.save[id];
    return e && e.state === 'active' ? e.objective : -1;
  }
}

function at(questId: string, label: string, p: Poi, o: { npc?: string } = {}): Waypoint {
  const wp: Waypoint = { questId, label, x: p.x, z: p.z, poi: p.id };
  if (p.y !== undefined) wp.y = p.y;
  if (o.npc) wp.npc = o.npc;
  return wp;
}

/**
 * The lines an NPC says from a quest's `progress` list: progress is split
 * into beats at each change of (non-player) speaker; an NPC says every beat
 * they speak in, with the player's replies inside it.
 */
export function beatOf(lines: DialogLine[], npcId: string): DialogLine[] {
  const out: DialogLine[] = [];
  let speaker: string | null = null;
  for (const l of lines) {
    if (l.who !== 'player') speaker = l.who;
    if (speaker === npcId) out.push(l);
  }
  return out;
}
