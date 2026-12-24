// The town as built at each of its stages (game/data/town-stages.ts), walked: whatever a quest, a
// shop, somebody's round, a fast travel, a scene or a happening needs of Main Street can be stood at and
// walked to from the middle of the street, at every stage it can be asked for in. Needs the bake.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { STAGES, STANDS, during, stageOf, type Stage } from '../../game/data/town-stages';
import { HAPPENING_SITES } from '../../game/data/happenings';
import { NPCS } from '../../game/data/npcs';
import { PARTS, standAt, wayLength } from '../../game/data/street-people';
import { QUESTS, QUESTS_BY_ID } from '../../game/data/quests';
import { SHOPS } from '../../game/data/shops';
import { VISTAS } from '../../game/data/vistas';
import { SCRIPT_SPOTS, TOWN_SPOTS } from '../../game/rpg/logic';
import { DOORS, doorOpens, roundFor } from '../../game/rpg/townlife-logic';
import { QUERY_WORLD_ONLY, RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';
import { POIS, poi } from '../pois';

type Need = { what: string; x: number; z: number; from: Stage; to: Stage; near: number };
const BOX = { x0: 180, x1: 270, z0: 20, z1: 165 };
const inTown = (p: { x: number; z: number; y?: number }) => p.x > BOX.x0 && p.x < BOX.x1 && p.z > BOX.z0 && p.z < BOX.z1 && (p.y === undefined || p.y > 240);

/** The stages a quest can be open in: from what must be done before it, up to what it brings itself. */
function open(id: string): [Stage, Stage] {
  const done: Record<string, { state: string }> = {};
  const walk = (q: string): void => {
    for (const r of QUESTS_BY_ID.get(q)?.requires ?? []) if (!done[r]) {
      done[r] = { state: 'done' };
      walk(r);
    }
  };
  walk(id);
  const from = stageOf(done);
  if (QUESTS_BY_ID.get(id)!.kind !== 'main') return [from, 4];
  // (a main quest is over before any after it is done)
  return [from, from];
}

function needs(): Need[] {
  const out: Need[] = [];
  const add = (what: string, p: { x: number; z: number; y?: number } | undefined, from: Stage = 1, to: Stage = 4, near = 0.8): void => {
    if (p && inTown(p)) out.push({ what, x: p.x, z: p.z, from, to, near });
  };
  const person = (id: string) => TOWN_SPOTS[id] ?? POIS.find((p) => p.id === NPCS.find((n) => n.id === id)?.poi);
  for (const q of QUESTS) {
    const [a, b] = open(q.id);
    for (const id of [q.giver, q.turnIn]) add(`${q.id}: ${id}`, id === 'board' ? { x: 222.4, z: 64.2 } : person(id), a, b);
    q.objectives.forEach((o, i) => {
      const at = o.type === 'talk' ? person(o.npc) : 'where' in o && o.where ? poi(o.where) : o.type === 'reach' ? poi(o.poi) : undefined;
      // (a place on the map is its middle, which for a house is indoors: its front will do)
      add(`${q.id} step ${i + 1}`, at, a, b, o.type === 'talk' ? 0.8 : o.type === 'reach' ? (o.radius ?? 12) : 9);
    });
    for (const script of [...(q.onAccept ?? []), ...(q.onComplete ?? []), ...Object.values(q.onStep ?? {}).flat()]) {
      const s = SCRIPT_SPOTS[script.split(':')[2] ?? ''];
      if (s) add(`${q.id}: ${script}`, { x: poi(s.poi).x + s.dx, z: poi(s.poi).z + s.dz, y: s.y }, a, b, 2);
    }
  }
  for (const s of SHOPS) for (const n of NPCS) if (n.shop === s.id) add(`shop ${s.id}`, person(n.id));
  for (const n of NPCS) {
    const home = TOWN_SPOTS[n.id];
    if (home && inTown(home)) for (const s of roundFor(n.id, home)) add(`${n.id} ${s.label}`, s, 1, 4, 1.2);
  }
  for (const p of POIS) if (p.y === undefined) add(`map: ${p.id}`, p, 1, 4, 9);
  for (const v of VISTAS) add(`vista ${v.id}`, { x: v.stand[0], z: v.stand[2], y: v.stand[1] }, 1, 4, v.r);
  for (const [i, s] of (HAPPENING_SITES.raid ?? []).entries()) add(`raid ${i}`, s);
  // the scenes that stand somebody in the street (story/sets, story/scenes.ts)
  for (const [what, x, z] of [['the lift scene', 222.5, 115.5], ['the bell', 223.6, 98], ['Ada at the bell', 218.55, 62.1], ['the hat', 231, 80], ['the duel, one end', 228, 59], ['the duel, the other', 228, 72], ['travel post', 221.7, 81.6]] as const) add(what, { x, z }, 1, 4, 1.2);
  // the rider who comes in while the town is first seen (story/sets/street.ts), and the dog's round (game/townDog.ts)
  for (const [x, z] of [[229.6, 76], [228.4, 97], [231.4, 109], [233.4, 113.6]] as const) add('the rider in', { x, z }, 1, 1);
  for (const [x, z] of [[230.05, 57.4], [223.55, 59.1], [220.95, 82.25], [228.1, 82.45], [235.15, 81.85]] as const) add('the dog', { x, z });
  return out;
}

describe.skipIf(!hasBake())('Main Street at each stage', () => {
  let w: HeadlessWorld;
  /** Where a body can get to from the middle of the street, on a half-metre grid, by stage (0: with nothing there that comes and goes). */
  const reach = new Map<Stage | 0, Set<string>>();
  const STEP = 0.5;
  const key = (i: number, j: number) => `${i},${j}`;
  beforeAll(async () => {
    w = await headlessWorld();
    w.physics.streamTerrain(new THREE.Vector3(228, w.heightAt(228, 90), 90), true, 110);
    const body = new RAPIER.Cylinder(0.55, 0.3);
    for (const stage of [0, 1, 2, 3, 4] as const) {
      if (stage) w.stage(stage);
      const free = (i: number, j: number): boolean => {
        const [x, z] = [BOX.x0 + i * STEP, BOX.z0 + j * STEP];
        if (!inTown({ x, z })) return false;
        // (over a boardwalk and its treads: what is up to the knee is stepped on)
        const at = { x, y: w.heightAt(x, z) + 0.62 + 0.55, z };
        return !w.physics.world.intersectionWithShape(at, { x: 0, y: 0, z: 0, w: 1 }, body, undefined, QUERY_WORLD_ONLY);
      };
      const seen = new Set<string>();
      const from: [number, number] = [(228 - BOX.x0) / STEP, (108 - BOX.z0) / STEP];
      const queue = [from];
      seen.add(key(...from));
      for (let n = 0; n < queue.length; n++) {
        const [i, j] = queue[n]!;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const k = key(i + a, j + b);
          if (seen.has(k) || !free(i + a, j + b)) continue;
          seen.add(k);
          queue.push([i + a, j + b]);
        }
      }
      reach.set(stage, seen);
    }
  }, 900_000);

  it('everything in the table is built, and nothing that is not in it', () => {
    expect([...w.staged].sort()).toEqual(Object.keys(STANDS).sort());
  });

  it('whatever is needed of the street can be walked to when it is needed', () => {
    const all = needs();
    expect(all.length).toBeGreaterThan(80);
    const met = (n: Need, stage: Stage | 0): boolean => {
      const seen = reach.get(stage)!;
      const r = Math.ceil(n.near / STEP);
      const [ci, cj] = [Math.round((n.x - BOX.x0) / STEP), Math.round((n.z - BOX.z0) / STEP)];
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) * STEP <= n.near + 0.01 && seen.has(key(ci + a, cj + b))) return true;
      return false;
    };
    // (one stop of Tobias's round was always in the doctor's back wall: the game leaves such a one out)
    expect([...new Set(all.filter((n) => !met(n, 0)).map((n) => n.what))]).toEqual(['tobias checking the tack']);
    const lost = all.filter((n) => met(n, 0)).flatMap((n) => STAGES.filter(({ stage }) => stage >= n.from && stage <= n.to && !met(n, stage)).map(({ stage }) => `${n.what} (${n.x}, ${n.z}) at stage ${stage}`));
    expect([...new Set(lost)]).toEqual([]);
  });

  it('nobody has business in a house that is shut', () => {
    const shut = { 'hotel-shut': [217.4, 78, 11, 11], 'bank-shut': [238.6, 61.8, 9, -10], 'assay-shut': [238.6, 109.6, 8, -8], 'depot-shut': [238.6, 121.6, 12, -10] } as const;
    const wrong: string[] = [];
    for (const [k, [x, z, wide, back]] of Object.entries(shut)) for (const n of needs()) {
      if (n.near > 2 || !STAGES.some(({ stage }) => stage >= n.from && stage <= n.to && during(STANDS[k as keyof typeof shut], stage))) continue;
      const deep = back > 0 ? x - n.x : n.x - x;
      if (Math.abs(n.z - z) < wide / 2 && deep > 0 && deep < Math.abs(back)) wrong.push(`${n.what} in ${k}`);
    }
    expect(wrong).toEqual([]);
  });

  it('everybody with a place in the street stands clear of whatever is there, all along their way', () => {
    const body = new RAPIER.Capsule(0.45, 0.2);
    const wrong = new Set<string>();
    for (const stage of [1, 2, 3, 4] as const) {
      w.stage(stage);
      w.physics.step();
      for (const p of PARTS) {
        if (stage < p.from || stage > p.to) continue;
        const secs = p.way ? (2 * wayLength(p)) / (p.pace ?? 1.3) + 6 : p.dance ? 16 : 0;
        for (let t = 0; t <= secs; t += 0.4) {
          const s = standAt(p, t);
          const land = w.heightAt(s.x, s.z);
          const y = p.up ? land + p.up : w.physics.groundY(s.x, land + 2.6, s.z, 6);
          const at = p.id + ' at ' + s.x.toFixed(1) + ', ' + s.z.toFixed(1);
          if (!p.up && (y < land - 0.1 || y > land + 0.6)) wrong.add(at + ' stands ' + (y - land).toFixed(1) + ' m up');
          else if (w.physics.world.intersectionWithShape({ x: s.x, y: y + 1.05, z: s.z }, { x: 0, y: 0, z: 0, w: 1 }, body, undefined, QUERY_WORLD_ONLY)) wrong.add(at + ' is in something');
        }
      }
    }
    expect([...wrong]).toEqual([]);
  });

  it('a door that opens can be stepped out of', () => {
    const lost = STAGES.flatMap(({ stage }) => DOORS.filter((d) => doorOpens(d, stage)).filter((d) => {
      const [i, j] = [Math.round((d.x - BOX.x0) / STEP), Math.round((d.z - BOX.z0) / STEP)];
      return ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => reach.get(stage)!.has(key(i + a!, j + b!)));
    }).map((d) => `${d.x}, ${d.z} at ${stage}`));
    expect(lost).toEqual([]);
  });
});
