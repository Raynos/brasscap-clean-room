// The rider's records: everything the save already knows about what has been
// done in the zone, shaped for the Records page (panels.ts draws it).
// buildRecords() is pure: a SaveData in, plain rows out (records.test.ts).
//
// Three small counters live here too, because nothing else kept them: kills,
// deaths and silver earned. trackRecords() listens on the bus and writes them
// to save flags under `rec:` (flags are saved as they are).

import { bus } from '../core/events';
import { ACTIVITIES } from '../game/data/activities';
import { COLLECT_SETS, COLLECTIBLES } from '../game/data/collectibles';
import { CONTAINERS, containerFlag } from '../game/data/containers';
import { ENEMIES } from '../game/data/enemies';
import { HAPPENINGS } from '../game/data/happenings';
import { QUESTS } from '../game/data/quests';
import type { SaveData } from '../game/defs';
import { DUELS } from '../game/duel-logic';
import { formatScore, medalFor, type Medal } from '../game/extras/logic';
import { POIS } from '../world/pois';

// ------------------------------------------------------------------ counters

export const REC_KILLS = 'rec:kills';
export const REC_DEATHS = 'rec:deaths';
export const REC_EARNED = 'rec:earned';
/** Kills of one rare, elite or boss. */
export const recKill = (defId: string) => `rec:k:${defId}`;

// Flag keys written by the extras layer (extras/collect.ts, extras/happenings.ts).
const setDoneFlag = (id: string) => `set_done:${id}`;
const happeningDoneFlag = (id: string) => `hap_done:${id}`;
const seenFlag = (region: string) => `seen:${region}`;

interface FlagStore {
  getFlag(key: string): number | string | undefined;
  setFlag(key: string, value: number | string): void;
}

/** Keep the three counters. Returns the unsubscribe (tests). */
export function trackRecords(state: FlagStore): () => void {
  const bump = (key: string, by = 1) => state.setFlag(key, (Number(state.getFlag(key)) || 0) + by);
  const offs = [
    bus.on('enemy:killed', (e) => {
      bump(REC_KILLS);
      if (e.rare || e.elite || e.boss) bump(recKill(e.defId));
    }),
    bus.on('player:died', () => bump(REC_DEATHS)),
    bus.on('money:changed', (m) => {
      if (m.delta > 0) bump(REC_EARNED, m.delta);
    }),
  ];
  return () => offs.forEach((off) => off());
}

// ------------------------------------------------------------------ view

export type RecordSection = 'pastimes' | 'finds' | 'bounties' | 'trophies' | 'places';

export interface RecTotal {
  label: string;
  value: string;
  /** "of 74", "main 5 · side 9". */
  note: string;
  /** Shown as silver dollars. */
  money?: boolean;
}

export interface RecPastime {
  id: string;
  name: string;
  desc: string;
  /** Formatted best, '' if never finished. */
  best: string;
  medal: Medal;
  /** What the next medal takes ("Gold at 520"), '' at gold. */
  next: string;
  duel: boolean;
}

export interface RecSet {
  id: string;
  name: string;
  /** One of them ("Brass Survey Cap"). */
  noun: string;
  kind: string;
  desc: string;
  found: number;
  total: number;
  done: boolean;
  /** What each find said, in the set's order; '' for one still out there. */
  finds: string[];
}

export type BountyState = 'unknown' | 'posted' | 'taken' | 'claimed';

export interface RecBounty {
  id: string;
  name: string;
  level: number;
  money: number;
  state: BountyState;
}

export interface RecTrophy {
  id: string;
  name: string;
  title: string;
  /** 0 = not yet brought down (the page shows it as unknown). */
  kills: number;
}

export interface RecTrophyGroup {
  id: 'boss' | 'elite' | 'rare';
  name: string;
  rows: RecTrophy[];
  got: number;
}

export interface RecRegion {
  id: string;
  /** Places found / in the region. */
  found: number;
  total: number;
  /** The rider has set foot in it. */
  seen: boolean;
}

export interface RecordsView {
  totals: RecTotal[];
  pastimes: RecPastime[];
  sets: RecSet[];
  bounties: RecBounty[];
  trophies: RecTrophyGroup[];
  regions: RecRegion[];
  happenings: { id: string; name: string; done: boolean }[];
  /** done / of, per section, for the ledger rows. */
  count: Record<RecordSection, [number, number]>;
}

export function playTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** "Silver at 360": the next medal up from `best` (undefined = none yet). */
function nextMedal(def: (typeof ACTIVITIES)[number], best: number | undefined): string {
  const have = best === undefined ? '' : medalFor(def, best);
  if (have === 'gold') return '';
  const [bronze, silver, gold] = def.medals;
  return have === 'silver' ? `Gold at ${formatScore(def, gold)}` : have === 'bronze' ? `Silver at ${formatScore(def, silver)}` : `Bronze at ${formatScore(def, bronze)}`;
}

const num = (v: number | string | undefined): number => Number(v) || 0;
const NAMED = new Set(ENEMIES.filter((e) => e.boss || e.elite).map((e) => e.id));

/**
 * How often each named enemy has been put down. The counter is new: a finished
 * quest that asked for the kill also counts, so an older save is not blank.
 */
export function namedKills(save: SaveData): (defId: string) => number {
  // only a kill that names one boss or elite: "coyotes, any kind" proves nothing about the rare one
  const owed = new Set<string>();
  for (const q of QUESTS) {
    if (save.quests[q.id]?.state !== 'done') continue;
    for (const o of q.objectives) if (o.type === 'kill' && typeof o.enemy === 'string' && NAMED.has(o.enemy)) owed.add(o.enemy);
  }
  return (id) => Math.max(num(save.flags[recKill(id)]), owed.has(id) ? 1 : 0);
}

export function buildRecords(save: SaveData): RecordsView {
  const flags = save.flags;
  const qs = save.quests;
  const done = (id: string) => qs[id]?.state === 'done';

  // ---- pastimes: activities and quick-draw duels, each with its best
  const pastimes: RecPastime[] = ACTIVITIES.map((a) => {
    const b = save.bests[a.id];
    return {
      id: a.id,
      name: a.name,
      desc: a.desc,
      best: b === undefined ? '' : formatScore(a, b),
      medal: b === undefined ? '' : medalFor(a, b),
      next: nextMedal(a, b),
      duel: false,
    };
  });
  for (const d of DUELS) {
    const b = save.bests[d.id];
    pastimes.push({ id: d.id, name: `Draw: ${d.name}`, desc: d.sub, best: b === undefined ? '' : `${b.toFixed(2)} s`, medal: '', next: '', duel: true });
  }

  // ---- collectible sets
  const got = new Set(save.collected);
  const sets: RecSet[] = COLLECT_SETS.map((s) => {
    const rows = COLLECTIBLES.filter((c) => c.set === s.id);
    const finds = rows.map((c) => (got.has(c.id) ? c.text : ''));
    return { id: s.id, name: s.name, noun: s.noun, kind: s.kind, desc: s.desc, found: finds.filter(Boolean).length, total: rows.length, done: !!flags[setDoneFlag(s.id)], finds };
  });

  // ---- bounties
  const bounties: RecBounty[] = QUESTS.filter((q) => q.kind === 'bounty').map((q) => {
    const st = qs[q.id]?.state;
    const state: BountyState = st === 'done' ? 'claimed' : st ? 'taken' : q.requires.every(done) ? 'posted' : 'unknown';
    return { id: q.id, name: q.name.replace(/^Wanted: /, ''), level: q.level, money: q.rewards.money, state };
  });

  // ---- rares, elites and bosses
  const kills = namedKills(save);
  const group = (id: RecTrophyGroup['id'], name: string, pick: (e: (typeof ENEMIES)[number]) => boolean): RecTrophyGroup => {
    const rows = ENEMIES.filter(pick).map((e) => ({ id: e.id, name: e.name, title: e.title ?? '', kills: kills(e.id) }));
    return { id, name, rows, got: rows.filter((r) => r.kills > 0).length };
  };
  const trophies = [
    group('boss', 'Bosses', (e) => !!e.boss),
    group('elite', 'Wanted and Elite', (e) => !!e.elite && !e.boss),
    group('rare', 'Rare Finds', (e) => !!e.rareOf),
  ];

  // ---- places, by region, in the order pois.ts lists them
  const seen = new Set(save.discovered);
  const regions: RecRegion[] = [];
  for (const p of POIS) {
    let r = regions.find((x) => x.id === p.region);
    if (!r) regions.push((r = { id: p.region, found: 0, total: 0, seen: !!flags[seenFlag(p.region)] }));
    r.total++;
    if (seen.has(p.id)) r.found++;
  }
  const placesFound = regions.reduce((n, r) => n + r.found, 0);
  const posts = POIS.filter((p) => p.travel);
  const postsFound = posts.filter((p) => seen.has(p.id)).length;

  const happenings = HAPPENINGS.map((h) => ({ id: h.id, name: h.name, done: !!flags[happeningDoneFlag(h.id)] }));

  // ---- totals
  const kind = (k: string) => QUESTS.filter((q) => q.kind === k);
  const nDone = (k: string) => kind(k).filter((q) => done(q.id)).length;
  const questsDone = nDone('main') + nDone('side') + nDone('activity');
  const boxes = CONTAINERS.filter((c) => flags[containerFlag(c.id)] !== undefined).length;
  const collected = sets.reduce((n, s) => n + s.found, 0);
  const collectable = sets.reduce((n, s) => n + s.total, 0);
  const trophiesGot = trophies.reduce((n, g) => n + g.got, 0);
  const trophiesAll = trophies.reduce((n, g) => n + g.rows.length, 0);
  const claimed = bounties.filter((b) => b.state === 'claimed').length;
  const ran = pastimes.filter((p) => p.best).length;
  const totals: RecTotal[] = [
    { label: 'Time in the saddle', value: playTime(save.playSeconds), note: `Level ${save.level}` },
    { label: 'Enemies put down', value: String(num(flags[REC_KILLS])), note: `${trophiesGot} of ${trophiesAll} rare, wanted or boss` },
    { label: 'Trips to Boot Hill', value: String(num(flags[REC_DEATHS])), note: 'times you died' },
    { label: 'Silver earned', value: String(num(flags[REC_EARNED])), note: `${save.money} in the purse`, money: true },
    { label: 'Quests finished', value: String(questsDone), note: `story ${nDone('main')} of ${kind('main').length} · side ${nDone('side')} of ${kind('side').length}` },
    { label: 'Places found', value: String(placesFound), note: `of ${POIS.length} · ${postsFound} of ${posts.length} hitching posts` },
    { label: 'Chests opened', value: String(boxes), note: `of ${CONTAINERS.length}` },
    { label: 'Happenings seen through', value: String(happenings.filter((h) => h.done).length), note: `of ${happenings.length}` },
  ];

  return {
    totals,
    pastimes,
    sets,
    bounties,
    trophies,
    regions,
    happenings,
    count: {
      pastimes: [ran, pastimes.length],
      finds: [collected, collectable],
      bounties: [claimed, bounties.length],
      trophies: [trophiesGot, trophiesAll],
      places: [placesFound, POIS.length],
    },
  };
}
