// How long the roads of the main quest go with nothing new on them. Every step
// is walked along the same way the map's marker shows, at an ordinary pace, and
// everything met is written down: foes, people, boxes, finds, views, places,
// what lies by the road, what is said. Each thing is new once; a camp is new
// again on a later quest (its men stand again). What comes by chance
// (happenings, riders, the train) is left out, so the true gaps are shorter.
//
//   npx tsx src/game/roads.node.ts          every gap over the limit
//   npx tsx src/game/roads.node.ts mq02.5   all that is met on that step
//   WAY=5 ...                               and where the drifter is every 5 s
// For tests and tools only.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SHAFTS } from '../world/mines';
import { loadHeightField } from '../world/heightfield.node.ts';
import { POIS } from '../world/pois';
import { destination, type Position } from '../ui/map/marker';
import { accessible } from '../ui/map/directions';
import { RouteMap, type Step } from '../ui/map/route';
import { HOME_BY_THE_RIM, SAID_AT, pointAt } from '../story/walk';
import { ACTIVITIES } from './data/activities';
import { COLLECTIBLES } from './data/collectibles';
import { CONTAINERS } from './data/containers';
import { DUNGEON_SPAWNS } from './data/dungeon-spawns';
import { getEnemy } from './data/enemies';
import { NPCS, getNpc } from './data/npcs';
import { QUESTS } from './data/quests';
import { begins, ROADSIDE, type RoadKind } from './data/roadside';
import { SPAWNS } from './data/spawns';
import { VISTAS } from './data/vistas';
import { QuestLog } from './quests/questlog';
import { LIFTS } from './ride-solids';
import { npcFlag, npcPlace, npcSpot, recordWorldScript } from './rpg/logic';
import { newGame, PlayerState } from './rules';

/** Metres a second made good on foot: a run is 5.4, less corners, steps and looking about (the bot's own: 4.4). */
export const ON_FOOT = 4;
/** At a canter, 8.6, less the same. From quest 4 on she is there to be ridden, on the mesas and the canyon floor. */
export const RIDING = 6.5;
/** Amos leads at a stroll while you hang back. */
export const WITH_AMOS = 1.9;
/** The longest anybody goes with nothing new, seconds. */
export const LONGEST = 45;

export interface Met {
  /** Seconds from the start of the step. */
  t: number;
  what: string;
  /** Of what lies by the road (data/roadside.ts). */
  kind?: RoadKind;
}
export interface Leg {
  key: string;
  text: string;
  metres: number;
  secs: number;
  met: Met[];
  /** Where the drifter is, and when. */
  way: { t: number; p: Position }[];
  /** The longest stretch with nothing new, and where it lies. */
  gap: { secs: number; from: number; at: Position; to: Position; after: string; before: string };
}

interface Thing {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Seen or heard from here, metres. */
  r: number;
  /** New again on another quest. */
  again?: boolean;
  /** Only while this holds of the save. */
  when?: (flags: Record<string, unknown>, step: string) => boolean;
  kind?: RoadKind;
  /** Its own reach up and down (m), if not a floor or two. */
  dy?: number;
}

const hf = loadHeightField();
const ground = (x: number, z: number) => hf?.heightAt(x, z) ?? 250;
const routes = () => new RouteMap(Uint8Array.from(gunzipSync(readFileSync(new URL('../../public/map/routes.bin', import.meta.url)))).buffer);

function things(): Thing[] {
  const out: Thing[] = [];
  const add = (id: string, at: { x: number; z: number; y?: number }, r: number, more: Partial<Thing> = {}) => out.push({ id, x: at.x, y: at.y ?? ground(at.x, at.z), z: at.z, r, ...more });
  const camps = new Map<string, (typeof SPAWNS)[number]>();
  for (const s of [...SPAWNS, ...DUNGEON_SPAWNS]) if (!camps.has(s.camp ?? s.id)) camps.set(s.camp ?? s.id, s);
  for (const [camp, s] of camps) {
    // (seen, or it has seen you: the nearer of its eyes and thirty metres)
    add(`foes ${camp}`, s, Math.min(30, getEnemy(s.def)!.sight + 6), {
      again: true,
      when: (f) => (!s.ifFlag || !!f[s.ifFlag]) && (!s.unlessFlag || !f[s.unlessFlag]),
    });
  }
  // (a view or a box that is somebody's part of the road is counted there, on its own step)
  const mine = new Set(ROADSIDE.flatMap((r) => (r.play.t === 'view' ? [r.play.vista] : r.play.t === 'loot' ? [r.play.box] : [])));
  for (const r of ROADSIDE) add(`road ${r.id}`, r, r.r, { kind: r.kind, dy: 4, when: (_, step) => begins(r, step) });
  for (const c of CONTAINERS) if (!mine.has(c.id)) add(`box ${c.id}`, c, 16);
  for (const c of COLLECTIBLES) add(`find ${c.id}`, c, 14);
  for (const v of VISTAS) if (!mine.has(v.id)) add(`view ${v.id}`, { x: v.stand[0], y: v.stand[1], z: v.stand[2] }, v.r);
  for (const a of ACTIVITIES) add(`pastime ${a.id}`, a.start, 18);
  for (const p of POIS) add(`place ${p.id}`, p, 20);
  return out;
}

const mains = QUESTS.filter((q) => q.kind === 'main');

function landing(id: string, stop: number): Position {
  const l = SHAFTS.find((s) => s.id === id) ?? LIFTS.find((s) => s.id === id)!;
  return { x: l.x, y: l.stops[stop]!, z: l.z + (l.sides[stop] ?? 1) * 2.65 };
}
/** Where a ride or a scene sets the drifter down (tools/bots/marker.ts). */
const ARRIVE: Record<string, Position> = {
  'mq01.1': { x: 266, y: 18, z: 190 },
  'mq01.3': landing('long_drop', 1),
  // (the last of the robbers falls at the west end of the graves: the bot, the evening of 23 December)
  'mq05.3': { x: 18, y: 249, z: 231 },
  'mq06.2': landing('long_drop', 0),
  'mq08.7': { x: 261, y: 21.75, z: 209 },
  'mq10.1': landing('consolidated_cage', 2),
  'mq10.2': landing('consolidated_cage', 1),
  // (from the lowest deck, where the last of the gang stood: the way there is step 1)
  'mq09.2': { x: 104, y: 139.6, z: 287 },
  'mq12.3': { x: 330, y: 20, z: 470 },
  'mq13.5': { x: 261, y: 21.75, z: 209 },
};
/** Steps that are not a road: on the train, in a chase, in a fight on a spot, or a scene goes the whole way (the waking, 12.10). */
const NO_ROAD = /^(mq01\.0|mq03\.3|mq08\.[1-6]|mq11\.0|mq12\.(2|10)|mq13\.[2-5])$/;

/** Every step of the main quest that is walked, in order, with all that is new on it. */
export function legs(only?: (key: string) => boolean): Leg[] {
  const graph = routes();
  const all = things();
  const save = newGame();
  save.quests = {};
  const apply = (ops?: readonly string[]) => {
    for (const op of ops ?? []) {
      if (op.startsWith('flag:')) save.flags[op.slice(5)] = 1;
      else recordWorldScript({ setFlag: (k, v) => void (save.flags[k] = v) }, op);
    }
  };
  const seen = new Set<string>();
  const out: Leg[] = [];
  let was: Position | undefined;
  for (const q of mains) {
    // the way to whoever gives it is a road as well: step -1
    for (let i = q.giver === 'auto' ? 0 : -1; i <= q.objectives.length; i++) {
      if (i === 0) apply(q.onAccept);
      if (i >= 0) {
        apply(q.onStep?.[i]);
        save.quests[q.id] = { state: i < q.objectives.length ? 'active' : 'ready', objective: i, count: 0 };
      }
      const key = `${q.id}.${i < 0 ? 'to' : i === q.objectives.length ? 'back' : i}`;
      const copy = structuredClone(save);
      const log = new QuestLog(new PlayerState(copy));
      const person = (id: string): Position | undefined => {
        const n = getNpc(id);
        const s = n && npcSpot(n, npcPlace(n, copy.flags[npcFlag(id)] as string | undefined, (k) => log.stateOf(k)), (k) => POIS.find((p) => p.id === k), []);
        return s ? { x: s.x, y: s.y ?? ground(s.x, s.z), z: s.z } : undefined;
      };
      log.npcAt = (id) => person(id) ?? undefined;
      const wp = i < 0 ? undefined : log.waypoints().find((w) => w.questId === q.id);
      const target = i < 0 ? person(q.giver) : wp && destination(wp, copy, ground);
      if (!target) continue;
      const start = ARRIVE[key] ?? was ?? target;
      was = target;
      if (NO_ROAD.test(key)) continue;
      const amos = key === 'mq02.5';
      const pts: Step[] = amos ? HOME_BY_THE_RIM.map((p) => ({ ...p, y: ground(p.x, p.z) })) : (graph.path(start, target, (l, up) => accessible(copy, l, up))?.pts ?? []);
      const way = [amos ? pts[0]! : start, ...pts, ...(amos ? [] : [target])];
      const met: Met[] = [];
      const at: { t: number; p: Position }[] = [];
      let t = 0;
      let metres = 0;
      const people = NPCS.map((n) => ({ id: n.id, at: person(n.id) })).filter((n) => n.at);
      const look = (p: Position): void => {
        at.push({ t, p });
        for (const th of all) {
          const id = th.again ? `${q.id} ${th.id}` : th.id;
          if (seen.has(id) || Math.abs(th.y - p.y) > (th.dy ?? 12) || Math.hypot(th.x - p.x, th.z - p.z) > th.r) continue;
          if (th.when && !th.when(copy.flags, key)) continue;
          seen.add(id);
          met.push({ t, what: th.id, kind: th.kind });
        }
        for (const n of people) {
          const id = `${q.id} person ${n.id}`;
          if (seen.has(id) || Math.abs(n.at!.y - p.y) > 6 || Math.hypot(n.at!.x - p.x, n.at!.z - p.z) > 12) continue;
          seen.add(id);
          met.push({ t, what: `person ${n.id}` });
        }
        if (amos) SAID_AT.forEach((m, k) => {
          const s = pointAt(HOME_BY_THE_RIM, m);
          if (!seen.has(`amos ${k}`) && Math.hypot(s.x - p.x, s.z - p.z) < 2) seen.add(`amos ${k}`), met.push({ t, what: `Amos talks (${k + 1})` });
        });
      };
      look(way[0]!);
      for (let k = 1; k < way.length; k++) {
        const [a, b] = [way[k - 1]!, way[k]! as Step];
        const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        // (a lift, a ladder or a wire is a thing in itself)
        if (b.by && b.by !== 'hop') {
          t += b.by === 'lift' ? 20 : b.by === 'wire' ? L / 7 : L / 2;
          met.push({ t, what: b.by });
          look(b);
          continue;
        }
        const out = a.y < 60 ? a.z > 100 && Math.abs(ground(a.x, a.z) - a.y) < 4 : Math.abs(ground(a.x, a.z) - a.y) < 3;
        const v = amos ? WITH_AMOS : save.flags.has_horse && out && a.y < 300 ? RIDING : ON_FOOT;
        const n = Math.max(1, Math.ceil(L / 2));
        for (let j = 1; j <= n; j++) {
          t += L / n / v;
          look({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n, z: a.z + ((b.z - a.z) * j) / n });
        }
        metres += L;
      }
      const marks = [{ t: 0, what: 'the step begins' }, ...met, { t, what: 'there' }].sort((a, b) => a.t - b.t);
      const where = (s: number) => at.reduce((x, y) => (Math.abs(y.t - s) < Math.abs(x.t - s) ? y : x)).p;
      let gap: Leg['gap'] = { secs: 0, from: 0, at: start, to: start, after: '', before: '' };
      for (let k = 1; k < marks.length; k++) {
        const secs = marks[k]!.t - marks[k - 1]!.t;
        if (secs > gap.secs) gap = { secs, from: marks[k - 1]!.t, at: where(marks[k - 1]!.t), to: where(marks[k]!.t), after: marks[k - 1]!.what, before: marks[k]!.what };
      }
      if (!only || only(key)) out.push({ key, text: i < 0 ? `to ${q.giver}` : (q.objectives[i]?.text ?? `back to ${q.turnIn}`), metres, secs: t, met, way: at, gap });
    }
    apply(q.onComplete);
    save.quests[q.id] = { state: 'done', objective: 0, count: 0 };
  }
  return out;
}

export const place = (p: Position): string => `${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)}`;

if (process.argv[1]?.endsWith('roads.node.ts')) {
  const ask = process.argv.slice(2);
  for (const l of legs((k) => !ask.length || ask.some((a) => k.startsWith(a)))) {
    console.log(`${l.key.padEnd(10)} ${l.metres.toFixed(0).padStart(4)} m ${l.secs.toFixed(0).padStart(4)} s  longest ${l.gap.secs.toFixed(0).padStart(3)} s  ${place(l.gap.at)} to ${place(l.gap.to)}  (${l.gap.after} ... ${l.gap.before})  ${l.text}`);
    if (!ask.length) continue;
    for (const m of l.met) console.log(`      ${m.t.toFixed(0).padStart(4)} s  ${m.what}`);
    if (process.env.WAY) for (let s = 0; s <= l.secs; s += Number(process.env.WAY)) console.log(`      ${s} s at ${place(l.way.reduce((a, b) => (Math.abs(b.t - s) < Math.abs(a.t - s) ? b : a)).p)}`);
  }
}
