// The town as built at each of its stages (game/data/town-stages.ts), walked: whatever a quest, a
// shop, somebody's round, a fast travel, a scene or a happening needs of Main Street can be stood at and
// walked to from the middle of the street, at every stage it can be asked for in. Needs the bake.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { STAGES, STANDS, during, stageOf, type Stage } from '../../game/data/town-stages';
import { HAPPENING_SITES } from '../../game/data/happenings';
import { NPCS } from '../../game/data/npcs';
import { HALT_FRAME, PARTS, PLACE_Y, standAt, wayLength } from '../../game/data/town-people';
import { QUESTS, QUESTS_BY_ID } from '../../game/data/quests';
import { SHOPS } from '../../game/data/shops';
import { VISTAS } from '../../game/data/vistas';
import { SPOTS } from '../../game/data/want-spots';
import { SCRIPT_SPOTS, TOWN_SPOTS } from '../../game/rpg/logic';
import { DOORS, doorOpens, roundFor } from '../../game/rpg/townlife-logic';
import { QUERY_WORLD_ONLY, RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';
import { PLATFORM } from '../place-data';
import { LAMPS } from './brasscap';
import { POIS, poi } from '../pois';
import { nearestTrackS, trackFrame } from '../rail';

type Need = { what: string; x: number; z: number; from: Stage; to: Stage; near: number };
type Box = { x0: number; x1: number; z0: number; z1: number; from: readonly [number, number] };
const BOX: Box = { x0: 180, x1: 270, z0: 20, z1: 165, from: [228, 108] };
/** The Boot Hill yard, from the arch in the pass to the foot of the mission's stair. */
const HILL: Box = { x0: 112, x1: 176, z0: 186, z1: 262, from: [146, 232] };
const within = (box: Box) => (p: { x: number; z: number; y?: number }) => p.x > box.x0 && p.x < box.x1 && p.z > box.z0 && p.z < box.z1 && (p.y === undefined || p.y > 240);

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

function needs(box = BOX): Need[] {
  const inTown = within(box);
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
  for (const [x, z] of [[229.6, 76], [231.9, 88], [230.4, 97], [231.4, 109], [233.4, 113.6]] as const) add('the rider in', { x, z }, 1, 1);
  for (const [x, z] of [[230.05, 57.4], [223.55, 59.1], [220.95, 82.25], [228.1, 82.45], [225.2, 89.2], [229.2, 91.9], [235.15, 81.85]] as const) add('the dog', { x, z });
  // what the player's money puts up (game/extras/wants.ts): bought from close by, and the pump worked from beside it
  for (const id of ['trough', 'count', 'clock', 'fireworks'] as const) add(`bought: ${id}`, SPOTS[id], 1, 4, 1.7);
  // the stones the ossuary's lockets and the altar's key are taken up at (game/rpg/posts.ts), and the travel post
  for (const [what, x, z] of [['the ossuary', 143, 228], ['the key', 142.3, 230.4], ['the hill\u2019s post', 146, 232], ['under the arch', 125, 200]] as const) add(what, { x, z }, 1, 4, 1);
  return out;
}

const STEP = 0.5;
const key = (i: number, j: number) => `${i},${j}`;
const TURNS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Everywhere that can be got to from one cell of a grid. */
function flood(from: readonly [number, number], free: (i: number, j: number) => boolean): Set<string> {
  const seen = new Set([key(...from)]);
  const queue = [from];
  for (let n = 0; n < queue.length; n++)
    for (const [a, b] of TURNS) {
      const [i, j] = [queue[n]![0] + a, queue[n]![1] + b];
      if (seen.has(key(i, j)) || !free(i, j)) continue;
      seen.add(key(i, j));
      queue.push([i, j]);
    }
  return seen;
}
const near = (seen: Set<string>, i: number, j: number, metres: number): boolean => {
  const r = Math.ceil(metres / STEP);
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) * STEP <= metres + 0.01 && seen.has(key(Math.round(i) + a, Math.round(j) + b))) return true;
  return false;
};

describe.skipIf(!hasBake())('the town at each stage', () => {
  let w: HeadlessWorld;
  /** Where a body can get to from the middle of the street, of the yard on the hill, and from Sato on the platform and the ground behind it, by stage (0: with nothing there that comes and goes). */
  const reach = { street: new Map<Stage | 0, Set<string>>(), hill: new Map<Stage | 0, Set<string>>(), deck: new Map<Stage | 0, Set<string>>(), yard: new Map<Stage | 0, Set<string>>() };
  const f = trackFrame(nearestTrackS(264, 206));
  /** A grid cell in the Halt's own frame. */
  const halt = (i: number, j: number): { x: number; z: number } => {
    const [x, z, c, s] = [i * STEP, j * STEP, Math.cos(f.yaw), Math.sin(f.yaw)];
    return { x: f.x + x * c + z * s, z: f.z - x * s + z * c };
  };
  beforeAll(async () => {
    w = await headlessWorld();
    for (const [x, z, r] of [[228, 90, 110], [146, 226, 70], [258, 206, 40]] as const) w.physics.streamTerrain(new THREE.Vector3(x, w.heightAt(x, z), z), true, r);
    // (the two strongholds: rim, alcove and wharf, gate and top; added to the rest, which streaming there would drop)
    for (const [x, y, z] of [[102, 260, 275], [96, 211, 279], [87, 18, 335], [128, 265, 238], [80, 336, 226]] as const) w.physics.ensureTerrain({ x, y, z }, 25);
    const body = new RAPIER.Cylinder(0.55, 0.3);
    // (past the notice board to the back stair is a lane as wide as a body)
    const slim = new RAPIER.Cylinder(0.55, 0.24);
    const empty = (x: number, y: number, z: number, as = body): boolean => !w.physics.world.intersectionWithShape({ x, y: y + 0.62 + 0.55, z }, { x: 0, y: 0, z: 0, w: 1 }, as, undefined, QUERY_WORLD_ONLY);
    for (const stage of [0, 1, 2, 3, 4] as const) {
      if (stage) w.stage(stage);
      // (all that can be bought is up from the first stage on: worse than it can ever be)
      if (stage === 1) for (const p of Object.values(SPOTS)) for (const [lx, ly, lz, hx, hy, hz] of p.solids) {
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw);
        w.physics.addBox(new THREE.Vector3(lx, ly, lz).applyQuaternion(q).add(new THREE.Vector3(p.x, w.heightAt(p.x, p.z), p.z)), new THREE.Vector3(hx, hy, hz), q);
      }
      w.physics.step();
      for (const [name, box] of [['street', BOX], ['hill', HILL]] as const) {
        // (over a boardwalk and its treads: what is up to the knee is stepped on)
        reach[name].set(stage, flood([(box.from[0] - box.x0) / STEP, (box.from[1] - box.z0) / STEP], (i, j) => {
          const [x, z] = [box.x0 + i * STEP, box.z0 + j * STEP];
          return within(box)({ x, z }) && empty(x, w.heightAt(x, z), z);
        }));
      }
      const deck = f.y + PLATFORM.floor;
      reach.deck.set(stage, flood([-9, 7], (i, j) => {
        const { x, z } = halt(i, j);
        return Math.abs(i * STEP + 9) < 9 && Math.abs(j * STEP) < 17 && Math.abs(w.physics.groundY(x, deck + 0.6, z, 2) - deck) < 0.15 && empty(x, deck, z, slim);
      }));
      reach.yard.set(stage, flood([-38, -8], (i, j) => {
        const { x, z } = halt(i, j);
        const y = w.heightAt(x, z);
        return i * STEP > -26 && i * STEP < -13 && Math.abs(j * STEP - 6) < 20 && y < f.y && empty(x, y, z);
      }));
    }
  }, 900_000);

  it('everything in the table is built, and nothing that is not in it', () => {
    expect([...w.staged].sort()).toEqual(Object.keys(STANDS).sort());
  });

  it.each([['street', BOX, 80, ['tobias checking the tack']], ['hill', HILL, 8, []]] as const)('whatever is needed of the %s can be walked to when it is needed', (name, box, least, never) => {
    const all = needs(box);
    expect(all.length).toBeGreaterThan(least);
    const met = (n: Need, stage: Stage | 0): boolean => near(reach[name].get(stage)!, (n.x - box.x0) / STEP, (n.z - box.z0) / STEP, n.near);
    // (one stop of Tobias's round was always in the doctor's back wall: the game leaves such a one out)
    expect([...new Set(all.filter((n) => !met(n, 0)).map((n) => n.what))]).toEqual(never);
    const lost = all.filter((n) => met(n, 0)).flatMap((n) => STAGES.filter(({ stage }) => stage >= n.from && stage <= n.to && !met(n, stage)).map(({ stage }) => `${n.what} (${n.x}, ${n.z}) at stage ${stage}`));
    expect([...new Set(lost)]).toEqual([]);
  });

  it('nothing stands in the way at the Halt: of who is met there, of the last scene, of either stair or of the lift', () => {
    expect([HALT_FRAME.x - f.x, HALT_FRAME.z - f.z, HALT_FRAME.yaw - f.yaw].every((v) => Math.abs(v) < 1e-3)).toBe(true);
    const spot = (x: number, z: number): [number, number] => {
      const [dx, dz, c, s] = [x - f.x, z - f.z, Math.cos(f.yaw), Math.sin(f.yaw)];
      return [dx * c - dz * s, dx * s + dz * c];
    };
    const { sam_halt: sam, larkin_halt: ada } = SCRIPT_SPOTS as Record<string, { dx: number; dz: number }>;
    const on: [string, number, number][] = [
      ['Sato', ...spot(TOWN_SPOTS.sato?.x ?? 260.9, TOWN_SPOTS.sato?.z ?? 208.2)], ['Sam', ...spot(264 + sam!.dx, 206 + sam!.dz)], ['Ada', ...spot(264 + ada!.dx, 206 + ada!.dz)],
      ['the travel post', ...spot(261, 209)], ['the handcar', -4.4, -7], ['a ride', -4.4, 5], ['the other ride', -4.4, -1],
      // (story/sets/count.ts)
      ['Ada in the last scene', -4.3, 1.4], ['Sam in it', -3.1, -3.6], ['the drifter in it', -2.5, 2.7], ...([[-6.1, 0.2], [-5.6, -1.0], [-6.4, 2.5], [-5.4, 3.4], [-5.9, -2.2]] as const).map(([x, z], i): [string, number, number] => [`one of the nine ${i}`, x, z]),
      ['the hands', -5.4, -2.35], ['the way they come', -10.5, 7.8], ['the back stair', -15, -6], ['the south stair', -14.4, 10],
    ];
    const lost: string[] = [];
    for (const stage of [0, 1, 2, 3, 4] as const) {
      for (const [what, x, z] of on) if (!near(reach.deck.get(stage)!, x / STEP, z / STEP, 0.8)) lost.push(`${what} at ${stage}`);
      for (const [what, x, z] of [['the lift', -19.5, -9], ['the foot of the south stair', -17, 21]] as const) if (!near(reach.yard.get(stage)!, x / STEP, z / STEP, 1.5)) lost.push(`${what} at ${stage}`);
    }
    expect(lost).toEqual([]);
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

  it('everybody with a place in town stands clear of whatever is there, all along their way', () => {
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
          const ground = w.heightAt(s.x, s.z);
          // (the platform's boards are the floor there, for whoever is not down behind it; at the Mission, its gate's terrace)
          const over = p.place === 'halt' ? w.physics.groundY(s.x, PLACE_Y.halt + 1.5, s.z, 2) : -Infinity;
          const land = p.y ?? (p.place === 'mission' ? w.heightAt(126.6, 238) : over > -Infinity ? over : ground);
          const y = p.up ? land + p.up : w.physics.groundY(s.x, land + (p.y ? 1 : 2.6), s.z, 6);
          const at = p.id + ' at ' + s.x.toFixed(1) + ', ' + s.z.toFixed(1);
          if (!p.up && (y < land - 0.1 || y > land + 0.6)) wrong.add(at + ' stands ' + (y - land).toFixed(1) + ' m up');
          else if (w.physics.world.intersectionWithShape({ x: s.x, y: y + 1.05, z: s.z }, { x: 0, y: 0, z: 0, w: 1 }, body, undefined, QUERY_WORLD_ONLY)) wrong.add(at + ' is in something');
        }
      }
    }
    expect([...wrong]).toEqual([]);
  });

  it('what the player pays for stands clear of the street lamps', () => {
    const near = Object.entries(SPOTS).flatMap(([id, p]) => LAMPS.filter(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.6).map(([x, z]) => `${id} by the lamp at ${x}, ${z}`));
    expect(near).toEqual([]);
  });

  it('a fire burns while its place has it, and is out with its pot and its logs', () => {
    const { fires, stagedFires } = w;
    expect(stagedFires.map((f) => f.when.place).sort()).toEqual(['halt', 'houses', 'houses']);
    const always = fires.filter((f) => !stagedFires.some((s) => s.at === f)).length;
    for (const { stage } of [...STAGES, STAGES[0]!]) {
      w.stage(stage);
      const due = stagedFires.filter((s) => during(s.when, stage));
      expect(fires.filter((f) => stagedFires.some((s) => s.at === f)).length, `stage ${stage}`).toBe(due.length);
      for (const s of due) expect(fires, `stage ${stage}`).toContain(s.at);
      expect(fires).toHaveLength(always + due.length);
    }
  });

  it('a door that opens can be stepped out of', () => {
    const lost = STAGES.flatMap(({ stage }) => DOORS.filter((d) => doorOpens(d, stage)).filter((d) => {
      const [i, j] = [Math.round((d.x - BOX.x0) / STEP), Math.round((d.z - BOX.z0) / STEP)];
      return ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => reach.street.get(stage)!.has(key(i + a!, j + b!)));
    }).map((d) => `${d.x}, ${d.z} at ${stage}`));
    expect(lost).toEqual([]);
  });
});
