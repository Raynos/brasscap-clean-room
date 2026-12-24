// Nobody can be put where the story cannot be gone on with. In quest 1 a
// second press of Unstuck at the river bank woke you in town, the lift would
// not go down until quest 6, and Sato was at the bottom of it. So: for every
// step of all 13 quests, from every place a death, a second Unstuck, a reload
// or quitting halfway can set you down, there is a way on foot, by ladder, by
// lift (as it is locked at that step) and by wire to within reach of the
// step's mark, on the real ground. Falls and rides between hitching posts are
// left out: they only help. So are two ways nobody should have to find: down
// through the Hanging Houses before quest 9 sends them, and down the Hollis
// shaft (open, 400 m south of town, into the level 16 mines) before quest 12.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { hasBake, headlessWorld, type HeadlessWorld } from '../../world/headless.node';
import { LADDERS } from '../../world/houses';
import { LARIAT_ANCHORS } from '../../world/lariat';
import { LOOKOUTS, POIS } from '../../world/pois';
import { RIVER_Y, trackPath } from '../../world/layout';
import { walkMap, type WalkMap } from '../../world/walk.node';
import { ZIPS } from '../zipline';
import { ACTIVITIES } from '../data/activities';
import { COLLECTIBLES } from '../data/collectibles';
import { CONTAINERS } from '../data/containers';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { HAPPENING_SITES, STAMPEDE_ROUTES, TRACKSIDE } from '../data/happenings';
import { getEnemy } from '../data/index';
import { SPAWNS } from '../data/spawns';
import { DUELS } from '../duel-logic';
import { getQuest, QUESTS } from '../data/quests';
import type { SaveData } from '../defs';
import { LIFTS } from '../ride-solids';
import { getNpc } from '../data/npcs';
import { DISCOVER_RADIUS, findable, npcFlag, npcPlace, npcSpot, recordWorldScript } from '../rpg/logic';
import { quarry } from '../mobs/won-logic';
import { accessible } from '../../ui/map/directions';
import { destination } from '../../ui/map/marker';
import { RouteMap } from '../../ui/map/route';
import { boardsAt } from './marks';
import { homePost, travelSpotAt, wakePost } from '../rpg/posts';
import { newGame, PlayerState } from '../rules';
import { QuestLog, REACH_HEIGHT, REACH_RADIUS } from './questlog';

const MAINS = QUESTS.filter((q) => q.kind === 'main');
type At = [number, number, number];
const DEEP = new Set(['hollis_cage', 'winze_cage']);

/** The save of somebody at step `i` of a quest, with every main quest before it done. */
function saveAt(id: string, i: number): SaveData {
  const save = newGame();
  save.quests = {};
  const ops = (list: readonly string[] | undefined) => {
    for (const s of list ?? []) {
      if (s.startsWith('flag:')) save.flags[s.slice(5)] = 1;
      else recordWorldScript({ setFlag: (k, v) => (save.flags[k] = v) }, s);
    }
  };
  for (const q of MAINS) {
    ops(q.onAccept);
    if (q.id === id) {
      save.quests[id] = { state: i < q.objectives.length ? 'active' : 'ready', objective: i, count: 0 } as never;
      for (let k = 0; k <= i; k++) ops(q.onStep?.[k]);
      if (id >= 'mq07') save.flags.horse = 1;
      return save;
    }
    for (const list of Object.values(q.onStep ?? {})) ops(list);
    ops(q.onComplete);
    save.quests[q.id] = { state: 'done', objective: 0, count: 0 } as never;
  }
  return save;
}

describe('where you can wake', () => {
  const inTown = { x: 224, y: 250, z: 90 };
  const bank = { x: 266, y: 18, z: 190 };

  it('is the Halt until the lift has been ridden up, wherever you were', () => {
    for (let i = 0; i <= 2; i++) for (const from of [inTown, bank, null]) expect(wakePost(from, saveAt('mq01', i)).id, `step ${i}`).toBe('brasscap_halt');
  });

  it('is Brasscap after that, until another post is found', () => {
    for (let i = 3; i <= 6; i++) for (const from of [inTown, bank, null]) expect(wakePost(from, saveAt('mq01', i)).id, `step ${i}`).toBe('brasscap');
    const later = { ...saveAt('mq06', 2), discovered: ['brasscap_halt'] };
    expect(wakePost(bank, later).id).toBe('brasscap_halt');
    expect(wakePost(inTown, later).id).toBe('brasscap');
  });
});

describe.skipIf(!hasBake())('every step can be got to from wherever you are set down', () => {
  let map: WalkMap;
  let heightAt: (x: number, z: number) => number;
  let ph: HeadlessWorld['physics'];
  /** Who can step to each spot, and the joins that are not steps. */
  let from: number[][];
  const spots = new Map<string, number[]>();
  /** The spots within `r` of a place, on its level; the nearest one if there are none so close. */
  const at = ([x, y, z]: At, r = 2): number[] => {
    const k = `${x},${y},${z},${r}`;
    let list = spots.get(k);
    if (!list) {
      list = [];
      for (let i = 0; i < map.xs.length; i++) if (Math.hypot(map.xs[i]! - x, map.zs[i]! - z) <= r && Math.abs(map.ys[i]! - y) < 3) list.push(i);
      if (!list.length) {
        const q = map.near(x, y, z);
        if (q.d < 9) list.push(q.n);
      }
      spots.set(k, list);
    }
    return list;
  };

  beforeAll(async () => {
    const w = await headlessWorld();
    heightAt = w.heightAt;
    ph = w.physics;
    map = walkMap(w);
    from = map.xs.map(() => []);
    map.to.forEach((row, n) => row.forEach((m) => m >= 0 && from[m]!.push(n)));
  }, 600_000);

  /** Ladders, wires, the lariat, and the lifts as they are locked in this save. */
  const joins = (save: SaveData, lariat: boolean): Map<number, number[]> => {
    const back = new Map<number, number[]>();
    const join = (a: At, b: At) => {
      for (const n of at(b)) back.set(n, [...(back.get(n) ?? []), ...at(a)]);
    };
    const houses = !!save.quests.mq09;
    for (const l of houses ? LADDERS : []) {
      join([...l.top] as At, [...l.bottom] as At);
      join([...l.bottom] as At, [...l.top] as At);
    }
    for (const z of ZIPS) join([...z.top] as At, [...z.bottom] as At);
    if (lariat) for (const a of LARIAT_ANCHORS) join([...a.foot] as At, [...a.top] as At);
    for (const l of LIFTS) {
      if ((l.lock && !save.flags[l.lock]) || (l.id === 'houses_hoist' && !houses) || (DEEP.has(l.id) && !save.quests.mq12)) continue;
      const landing = (i: number): At => [l.x, l.stops[i]!, l.z + (l.sides[i] ?? 0) * 2.6];
      const top = l.stops.length - 1;
      const down = !l.lockDown || !!save.flags[l.lockDown] || (l.id === 'long_drop' && homePost(save) === 'brasscap_halt');
      for (let i = 0; i <= top; i++)
        for (let j = 0; j <= top; j++) {
          if (i === j || (j < i && i === top && !down)) continue;
          join(landing(i), landing(j));
        }
    }
    return back;
  };

  it('on foot, by ladder, lift and wire', () => {
    const cut: string[] = [];
    for (const q of MAINS) {
      let was: At | null = null;
      const n = q.objectives.length;
      for (let i = 0; i <= n; i++) {
        const save = saveAt(q.id, i);
        const st = new PlayerState(save);
        const log = new QuestLog(st);
        // (people where the story has put them, as npcs.ts does)
        log.npcAt = (id) => {
          const npc = getNpc(id)!;
          const s = npcSpot(npc, npcPlace(npc, st.getFlag(npcFlag(id)), (x) => log.stateOf(x)), (x) => POIS.find((p) => p.id === x), []);
          return s ? { x: s.x, y: s.y ?? heightAt(s.x, s.z), z: s.z } : undefined;
        };
        // (a step aboard has no mark: the train is boarded at the Halt again)
        const w = log.waypoints().find((x) => x.questId === q.id);
        const halt = POIS.find((p) => p.id === 'brasscap_halt')!;
        const goal: At = w ? [w.x, w.y ?? heightAt(w.x, w.z), w.z] : [halt.x, 21.75, halt.z];
        const words = `${q.id}.${i} "${q.objectives[i]?.text ?? 'hand it in'}"`;
        // (near enough to do it: a place named is reached from further off than a hand can stretch)
        const o = q.objectives[i];
        const end = at(goal, o?.type === 'reach' ? Math.min(12, o.radius ?? 12) : 4);
        if (!end.length) {
          cut.push(`${words}: no ground at the mark ${goal.map((v) => v.toFixed(0))}`);
          continue;
        }
        // everywhere the mark can be got to from
        const back = joins(save, q.id > 'mq07' || (q.id === 'mq07' && i >= 1));
        const ok = new Uint8Array(map.xs.length);
        for (const n of end) ok[n] = 1;
        const stack = [...end];
        while (stack.length) {
          const m = stack.pop()!;
          for (const k of [...from[m]!, ...(back.get(m) ?? [])]) if (!ok[k]) (ok[k] = 1), stack.push(k);
        }
        // a death or a second Unstuck: home, or any post that could have been found by now
        const state = (id: string) => log.stateOf(id);
        const home = homePost(save);
        for (const p of POIS) {
          if (!p.travel || (p.id !== home && (home !== 'brasscap' || !findable(p.id, state)))) continue;
          const s = travelSpotAt(p.id, heightAt)!;
          if (!at([s.x, s.y, s.z]).some((a) => ok[a])) cut.push(`${words}: not from the post at ${p.id}`);
        }
        // a reload, or quitting halfway: where the step before ended
        if (was && !at(was, 4).some((a) => ok[a])) cut.push(`${words}: not from where the step before ended (${was.map((v) => v.toFixed(0))})`);
        was = goal;
        log.dispose?.();
      }
    }
    expect(cut).toEqual([]);
  }, 600_000);

  // The arrow follows the shipped graph (public/map/routes.bin, tools/scenes/routes.ts). From wherever a step can find
  // you, on the train or thrown off it, there is a way to the mark, and the walk map of today joins every leg of it: the
  // graph is a file, and one made before a fence was set leads through the fence.
  it('and the arrow leads there, over ground one can walk, from wherever a step can find you', () => {
    const graph = new RouteMap(Uint8Array.from(gunzipSync(readFileSync(new URL('../../../public/map/routes.bin', import.meta.url)))).buffer);
    const none: string[] = [];
    const short = new Set<string>();
    const broken = new Set<string>();
    const under = new Set<string>();
    const legs = new Set<string>();
    /** The bed under a wader: the walk map goes along it. */
    const bed = (v: { x: number; y: number; z: number }): At => [v.x, v.y < RIVER_Y ? Math.min(v.y, Math.max(heightAt(v.x, v.z), v.y - 4)) : v.y, v.z];
    const show = (v: { x: number; y: number; z: number }) => [v.x, v.y, v.z].map((n) => n.toFixed(1)).join(',');
    /** Is b walked to from a without going far round? */
    const joined = (a: At, b: At): boolean => {
      const goal = new Set(at(b, 1.5));
      const seen = new Set(at(a, 1.5));
      const [mx, mz, r] = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.hypot(a[0] - b[0], a[2] - b[2]) / 2 + 4];
      const next = [...seen];
      while (next.length) {
        const n = next.pop()!;
        if (goal.has(n)) return true;
        for (const k of map.to[n]!) {
          if (k < 0 || seen.has(k) || Math.hypot(map.xs[k]! - mx, map.zs[k]! - mz) > r) continue;
          seen.add(k);
          next.push(k);
        }
      }
      return false;
    };
    // (thrown off the train: every 25 m of the line where one can stand beside it)
    const line: At[] = [];
    const rail = trackPath();
    const p: At = [0, 0, 0];
    for (let m = 0; m < rail.length; m += 25) {
      rail.at(m, p);
      const n = map.near(p[0], p[1], p[2]);
      if (n.d < 6) line.push([map.xs[n.n]!, map.ys[n.n]!, map.zs[n.n]!]);
    }
    for (const q of MAINS) {
      let was: At | null = null;
      for (let i = 0; i <= q.objectives.length; i++) {
        const save = saveAt(q.id, i);
        const st = new PlayerState(save);
        const log = new QuestLog(st);
        log.markWorld = { ashore: () => true };
        log.npcAt = (id) => {
          const npc = getNpc(id)!;
          const s = npcSpot(npc, npcPlace(npc, st.getFlag(npcFlag(id)), (x) => log.stateOf(x)), (x) => POIS.find((k) => k.id === x), []);
          return s ? { x: s.x, y: s.y ?? heightAt(s.x, s.z), z: s.z } : undefined;
        };
        const w = log.waypoints().find((x) => x.questId === q.id);
        log.dispose?.();
        const o = q.objectives[i];
        const words = `${q.id}.${i} "${o?.text ?? 'hand it in'}"`;
        // (the opening is on the train from end to end)
        if (!w && q.id === 'mq01' && i === 0) continue;
        if (!w) {
          none.push(`${words}: no mark at all`);
          continue;
        }
        const to = destination(w, save, heightAt);
        const home = homePost(save);
        const froms: [string, At][] = [];
        for (const k of POIS) {
          if (!k.travel || (k.id !== home && (home !== 'brasscap' || !findable(k.id, (id) => log.stateOf(id))))) continue;
          const s = travelSpotAt(k.id, heightAt)!;
          froms.push([`the post at ${k.id}`, [s.x, s.y, s.z]]);
        }
        if (was) froms.push(['the mark before', was]);
        if (q.id === 'mq07') froms.push(['the top of the bluff', [...LARIAT_ANCHORS[0]!.top] as At]);
        if (o && boardsAt(o)) froms.push(...line.map((l): [string, At] => [`beside the line at ${l.map((v) => v.toFixed(0))}`, l]));
        was = [to.x, to.y, to.z];
        for (const [name, f] of froms) {
          const way = graph.path({ x: f[0], y: f[1], z: f[2] }, to, (l, up) => accessible(save, l, up));
          if (!way) {
            if (Math.hypot(f[0] - to.x, f[2] - to.z) > 5) none.push(`${words}: from ${name}`);
            continue;
          }
          const end = way.pts[way.pts.length - 1]!;
          // (a lift's mark is the cage: its last few metres are the winding house's own floor)
          const near = o?.type === 'reach' ? Math.max(9, o.radius ?? 12) : o?.type === 'event' && o.event === 'ride:ended' ? 11 : 9;
          if (Math.hypot(end.x - to.x, end.z - to.z) > near || Math.abs(end.y - to.y) > 5) short.add(`${words}: ends at ${show(end)}, the mark is at ${show(to)}`);
          for (let k = 1; k < way.pts.length; k++) {
            const [a, b] = [way.pts[k - 1]!, way.pts[k]!];
            const key = `${show(a)} to ${show(b)}`;
            // (a point on the bed is never come to: the river bears one three metres over it)
            if (b.y < RIVER_Y - 1.2 && heightAt(b.x, b.z) < b.y + 1) under.add(`${words}: ${show(b)}`);
            if (b.by || legs.has(key)) continue;
            legs.add(key);
            if (!joined(bed(a), bed(b))) broken.add(`${words}, from ${name}: ${key}`);
          }
        }
      }
    }
    expect({ none, short: [...short], under: [...under], broken: [...broken] }).toEqual({ none: [], short: [], under: [], broken: [] });
    expect(line.length).toBeGreaterThan(20);
    expect(legs.size).toBeGreaterThan(300);
  }, 600_000);

  // Not only the thirteen: every place anything in the game sends you to, or
  // keeps a boss in, can be got to from town by the end of the story.
  // From where the drifter can walk to, a shot arrives at everybody a step counts, with a pistol and with a rifle, and
  // his at the drifter: nobody stands where he can only shoot, or only be waited for.
  it('and everybody a step counts can be shot from somewhere, and shoots back', () => {
    const save = saveAt('mq13', 0);
    const out = new Map<number, number[]>();
    for (const [n, list] of joins(save, true)) for (const m of list) out.set(m, [...(out.get(m) ?? []), n]);
    const ok = new Uint8Array(map.xs.length);
    const stack = at([224, 250.4, 90]);
    for (const n of stack) ok[n] = 1;
    while (stack.length) {
      const m = stack.pop()!;
      for (const k of [...map.to[m]!, ...(out.get(m) ?? [])]) if (k >= 0 && !ok[k]) (ok[k] = 1), stack.push(k);
    }
    const [eye, to, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const seen = new Set<string>();
    const bad: string[] = [];
    let few = '';
    for (const q of QUESTS)
      for (const o of q.objectives)
        for (const { id } of quarry(o)) {
          if (seen.has(id)) continue;
          seen.add(id);
          const s = [...DUNGEON_SPAWNS, ...SPAWNS].find((x) => x.id === id);
          if (!s) continue;
          const def = getEnemy(s.def)!;
          const y = s.y ?? heightAt(s.x, s.z);
          const tall = def.rig === 'flyer' ? 2.5 : def.rig === 'humanoid' ? 1.75 * def.scale : 0.9 * def.scale;
          ph.ensureTerrain({ x: s.x, y, z: s.z }, 45);
          // (on a slope one is set down over it, and drops)
          const floor = ph.groundY(s.x, y + 1.3, s.z, 6);
          if (def.rig !== 'flyer' && !(floor < y + 0.7 && floor > y - 3 && !ph.rock.inside(s.x, floor + 0.4, s.z))) bad.push(`${id} ${s.def} at ${s.x}, ${y.toFixed(1)}, ${s.z}: the ground is at ${floor.toFixed(1)}`);
          const n = { pistol: 0, rifle: 0, his: 0 };
          for (let i = 0; i < map.xs.length; i++) {
            const far = ok[i] ? Math.hypot(map.xs[i]! - s.x, map.zs[i]! - s.z) : 99;
            if (far > 35 || far < 2 || Math.abs(map.ys[i]! - y) > 15) continue;
            eye.set(map.xs[i]!, map.ys[i]! + 1.6, map.zs[i]!);
            to.set(s.x, y + tall * 0.55, s.z);
            d.subVectors(to, eye);
            const l = d.length();
            if (Math.asin(d.y / l) > 1 || ph.shot(eye, d.divideScalar(l), l - 0.35)) continue;
            n.rifle++;
            if (l < 18) n.pistol++;
            if (ph.clearShot(to.setY(y + tall * 0.85), eye.setY(eye.y - 0.4))) n.his++;
            if (n.pistol > 12 && n.his > 12) break;
          }
          if (Math.min(n.pistol, n.his) < 4) bad.push(`${id} ${s.def} at ${s.x}, ${y.toFixed(1)}, ${s.z}: ${n.pistol} places for a pistol, ${n.rifle} for a rifle, ${n.his} he can hit`);
          else if (n.pistol <= 12) few += `${id} ${n.pistol}; `;
        }
    console.log(`${seen.size} counted; with few places: ${few || 'none'}`);
    expect(seen.size).toBeGreaterThan(100);
    expect(bad).toEqual([]);
  }, 600_000);

  it('and so can every side quest, bounty, happening, match, duel and lair', () => {
    const save = saveAt('mq13', 0);
    const on = new Map<number, number[]>();
    for (const [to, list] of joins(save, true)) for (const f of list) on.set(f, [...(on.get(f) ?? []), to]);
    const town = travelSpotAt('brasscap', heightAt)!;
    const ok = new Uint8Array(map.xs.length);
    const stack = [...at([town.x, town.y, town.z])];
    for (const n of stack) ok[n] = 1;
    while (stack.length) {
      const n = stack.pop()!;
      for (const m of [...map.to[n]!, ...(on.get(n) ?? [])]) if (m >= 0 && !ok[m]) (ok[m] = 1), stack.push(m);
    }
    const cut: string[] = [];
    let asked = 0;
    const want = (what: string, p: { x: number; y?: number; z: number }, r = 4) => {
      asked++;
      const y = p.y ?? heightAt(p.x, p.z);
      if (!at([p.x, y, p.z], r).some((n) => ok[n])) cut.push(`${what} (${p.x.toFixed(0)}, ${y.toFixed(0)}, ${p.z.toFixed(0)})`);
    };
    // A place, not a thing: it is got to as the game counts it (questlog.ts near()), at the foot of it if it stands high.
    const foot = (what: string, p: { x: number; y?: number; z: number }, r: number) => {
      asked++;
      for (let n = 0; n < map.xs.length; n++)
        if (ok[n] && Math.hypot(map.xs[n]! - p.x, map.zs[n]! - p.z) <= r && (p.y === undefined || Math.abs(map.ys[n]! - p.y) <= REACH_HEIGHT)) return;
      cut.push(`${what} (${p.x.toFixed(0)}, ${p.z.toFixed(0)}), nobody within ${r} m`);
    };
    for (const q of QUESTS) {
      for (let i = 0; i <= q.objectives.length; i++) {
        const o = q.objectives[i];
        const st = new PlayerState({ ...saveAt('mq13', 0), quests: { ...save.quests, [q.id]: { state: o ? 'active' : 'ready', objective: i, count: 0 } as never } });
        const log = new QuestLog(st);
        log.npcAt = (id) => {
          const npc = getNpc(id)!;
          // (people as they stand at that step of their own quest, or by the end)
          const from = q.kind === 'main' ? new PlayerState(saveAt(q.id, i)) : st;
          const its = q.kind === 'main' ? new QuestLog(from) : log;
          const spot = npcSpot(npc, npcPlace(npc, from.getFlag(npcFlag(id)), (x) => its.stateOf(x)), (x) => POIS.find((p) => p.id === x), []);
          return spot ? { x: spot.x, y: spot.y ?? heightAt(spot.x, spot.z), z: spot.z } : undefined;
        };
        const w = log.waypoints().find((x) => x.questId === q.id);
        const words = `${q.id}.${i} "${o?.text ?? 'hand it in'}"`;
        if (w && o?.type === 'reach') foot(words, w, o.radius ?? REACH_RADIUS);
        else if (w) want(words, w);
        // the mark falls back to the place that is named, when what it stood on has gone
        const poi = o && 'where' in o ? POIS.find((p) => p.id === o.where) : undefined;
        if (poi) foot(`${words}, the place named: ${poi.id}`, poi, 15);
        log.dispose();
      }
    }
    for (const [key, list] of Object.entries(HAPPENING_SITES)) for (const p of list) want(`happening site, ${key}`, p);
    STAMPEDE_ROUTES.forEach((r, i) => r.forEach((p) => want(`stampede route ${i}`, p)));
    for (const [id, x, z, y] of TRACKSIDE) want(`mail sack, ${id}`, { x, y, z }, 6);
    for (const a of ACTIVITIES) want(`match ${a.id}`, a.start);
    for (const d of DUELS) want(`duel ${d.id}`, d.mark);
    for (const s of [...SPAWNS, ...DUNGEON_SPAWNS]) if (getEnemy(s.def)!.boss || getEnemy(s.def)!.elite) want(`lair of ${s.def}`, s);
    // Every foe that is not a boss, too, at its post (one of these in the rock is a hunt that cannot be ended), and
    // everything there is to open or to find.
    for (const s of [...SPAWNS, ...DUNGEON_SPAWNS]) if (!getEnemy(s.def)!.boss && !getEnemy(s.def)!.elite) want(`foe ${s.def} of ${s.camp}`, s);
    for (const c of CONTAINERS) want(`${c.kind} ${c.id}`, c, 2.5);
    for (const c of COLLECTIBLES) want(`find ${c.id}`, c, 3);
    // (and every place that has a name on the map is found by going there, or to the shelf under a summit)
    for (const p of POIS) foot(`place ${p.id}`, LOOKOUTS[p.id] ?? p, DISCOVER_RADIUS);
    expect(asked).toBeGreaterThan(700);
    expect(cut).toEqual([]);
  }, 600_000);

  it("the wait at the Widow's Needle is a run beside the line, where the train is slow", () => {
    // forty metres of ground a horse can gallop, near enough to the cars to jump, begun in the Halt's slow stretch
    const p = POIS.find((x) => x.id === 'widow')!;
    const path = trackPath();
    const q: At = [0, 0, 0];
    const nearest = (x: number, z: number): number => {
      let [best, bd] = [0, Infinity];
      for (let s = 0; s < path.length; s += 0.5) {
        path.at(s, q);
        const d = Math.hypot(q[0] - x, q[2] - z);
        if (d < bd) (bd = d), (best = s);
      }
      return best;
    };
    const s0 = nearest(p.x, p.z);
    const halt = nearest(264, 206);
    path.at(s0, q);
    expect(Math.hypot(q[0] - p.x, q[2] - p.z), 'from the rails').toBeLessThan(12);
    let was = new Set(at([p.x, p.y!, p.z]));
    expect(was.size).toBeGreaterThan(0);
    // (she is still under a canter when the engine comes by, and gathering way after)
    expect(s0 - halt, 'past the Halt').toBeLessThan(60);
    for (let s = s0; s <= s0 + 40; s += 4) {
      path.at(s, q);
      // on down the line, by steps, never further off than this
      const next = new Set<number>();
      const stack = [...was];
      const seen = new Set(stack);
      while (stack.length) {
        const n = stack.pop()!;
        const d = Math.hypot(map.xs[n]! - q[0], map.zs[n]! - q[2]);
        if (d < 12) next.add(n);
        for (const m of map.to[n]!) if (m >= 0 && !seen.has(m) && Math.hypot(map.xs[m]! - q[0], map.zs[m]! - q[2]) < 16) seen.add(m), stack.push(m);
      }
      expect(next.size, `beside the line ${(s - s0).toFixed(0)} m on`).toBeGreaterThan(0);
      was = next;
    }
  }, 120_000);

  it('knows a dead end when it sees one', () => {
    // the fault as it was: town, the lift locked, and Sato at the bottom of it
    const save = saveAt('mq01', 3);
    const back = joins(save, false);
    const sato = at([264, 21.75, 206]);
    const seen = new Set(sato);
    const stack = [...sato];
    while (stack.length) {
      const m = stack.pop()!;
      for (const k of [...from[m]!, ...(back.get(m) ?? [])]) if (!seen.has(k)) seen.add(k), stack.push(k);
    }
    const s = travelSpotAt('brasscap', heightAt)!;
    expect(at([s.x, s.y, s.z]).some((a) => seen.has(a))).toBe(false);
  }, 120_000);
});

it('every main quest is in the list', () => {
  expect(MAINS.map((q) => q.id)).toEqual(Array.from({ length: 13 }, (_, i) => `mq${String(i + 1).padStart(2, '0')}`));
  expect(getQuest('mq13')).toBeTruthy();
});
