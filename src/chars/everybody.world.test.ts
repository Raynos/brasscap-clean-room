// The ground under everybody's soles, where the game stands them: at every place the story gives somebody, in all four
// stages of the town, the floor that is seen lies where the game puts their feet. (That the feet are there, and the body
// whole above them: everybody.test.ts.) Needs the bake (npm run bake); skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NPCS } from '../game/data/npcs';
import { ROADSIDE } from '../game/data/roadside';
import { during, STAGE_PLACES, type Stage, type StagePlace } from '../game/data/town-stages';
import { built, DrawnNear } from '../game/drawn';
import { rims } from '../game/extras/trails';
import { npcSpot, SCRIPT_SPOTS } from '../game/rpg/logic';
import { clearRound } from '../game/rpg/npcs';
import { roundFor } from '../game/rpg/townlife-logic';
import { Physics, RAPIER } from '../physics/physics';
import { hasBake, headlessWorld } from '../world/headless.node';
import { ROOM_MARKS, WORK_SPOTS } from '../world/places/spots';
import { POIS, poi } from '../world/pois';
import { buildWorld } from '../world/world';
import type { World } from '../world/world-view';

const SOLE = 0.05;
/** where the hips of whoever plays cards rest over the soles (chars/townWork.ts) */
const CHAIR = 0.4725;
/** Found by this test and not mended yet: feet in something, or over it, by this much. Whoever is mended leaves the list. */
const KNOWN: Record<string, number> = {
  'ignacio seeing to things': -0.12, // the edge of a heap beside his post
  wen_cage: -0.08, // the boards of the cage, drawn over a floor that lies lower
};

describe.skipIf(!hasBake())('the ground under everybody', () => {
  let world: World, ph: Physics, drawn: DrawnNear, heightAt: (x: number, z: number) => number;
  beforeAll(async () => {
    const h = await headlessWorld();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    world = buildWorld({ heightAt: h.heightAt, setRoadMask() {}, skyAt: () => 1 } as never, await Physics.create(), () => {});
    vi.restoreAllMocks();
    world.group.updateMatrixWorld(true);
    ph = h.physics;
    heightAt = h.heightAt;
    drawn = new DrawnNear();
    drawn.add(world.group, built);
  }, 900_000);

  interface Who { name: string; x: number; y: number; z: number; seat?: number }
  /** everybody at one stage of the town, their feet where the game puts them */
  function standing(stage: Stage): Who[] {
    const out: Who[] = [];
    // (as Npc.settle and extras/common groundAt do it: whatever is solid under the spot)
    const put = (name: string, x: number, y: number, z: number, up: number, reach: number) => {
      ph.ensureTerrain({ x, y, z });
      ph.step();
      const g = ph.groundY(x, y + up, z, reach);
      out.push({ name, x, y: g > -Infinity ? g : y, z });
    };
    for (const n of NPCS) {
      // (Sam's own address is one he never stands at: when it is all over he has the Halt's)
      const s = npcSpot(n, n.id === 'sam' ? 'sam_halt' : n.poi, (id) => POIS.find((p) => p.id === id), NPCS.filter((o) => o.poi === n.poi).map((o) => o.id));
      if (!s) continue;
      const y = s.y ?? heightAt(s.x, s.z) + (s.deck ? 0.34 : 0);
      put(n.id, s.x, y, s.z, 2.4, 9);
      for (const [i, r] of clearRound(ph, roundFor(n.id, s), y).entries()) if (i) put(`${n.id} ${r.label}`, r.x, y, r.z, 1.6, 4);
    }
    for (const [name, s] of Object.entries(SCRIPT_SPOTS)) {
      if (name.endsWith('_inside')) continue; // (behind a shut door, in a house with no inside)
      const p = poi(s.poi);
      put(name, p.x + s.dx, s.y ?? p.y ?? heightAt(p.x + s.dx, p.z + s.dz), p.z + s.dz, 2.4, 9);
    }
    for (const r of ROADSIDE) if (r.play.t === 'stranger') put(`by the road: ${r.id}`, r.x, r.y ?? heightAt(r.x, r.z), r.z, 1.5, 6);
    for (const k of rims) put(k.name, k.x, heightAt(k.x, k.z), k.z, 1.5, 6);
    // (these are written down with their height, and nothing moves them)
    for (const m of ROOM_MARKS) if (/keeper/.test(m.id) && (!m.when || during(m.when, stage))) out.push({ name: m.id, x: m.at.x, y: m.at.y, z: m.at.z });
    for (const w of Object.values(WORK_SPOTS).flat()) if (!w.when || during(w.when, stage)) out.push({ name: w.id, x: w.position.x, y: w.position.y, z: w.position.z, seat: w.job === 'cards' ? CHAIR : 0 });
    return out;
  }

  /** the highest thing that is seen from half a metre over the feet to a metre under them */
  function floor(w: Who): number {
    const hit = new Float32Array(1), from = new THREE.Vector3(w.x, w.y + 0.5, w.z);
    drawn.cast(from, new Float32Array([0, -1, 0]), 1, 1.5, hit);
    const made = hit[0]! > 0 && hit[0]! < 1.5 ? from.y - hit[0]! : -Infinity;
    // (the land, of the caves too, is what the physics has of it: the drawn one is no part of this world)
    const land = ph.world.castRay(new RAPIER.Ray(from, { x: 0, y: -1, z: 0 }), 1.5, true, undefined, undefined, undefined, undefined, (c) => ph.terrainHandles.has(c.handle));
    return Math.max(made, land ? from.y - land.timeOfImpact : -Infinity);
  }

  it('is where they stand', () => {
    const wrong = new Map<string, number>();
    let n = 0;
    for (const stage of [1, 2, 3, 4] as const) {
      for (const p of Object.keys(STAGE_PLACES) as StagePlace[]) world.stage(p, stage, ph);
      drawn.recut();
      ph.step();
      for (const w of standing(stage)) {
        n++;
        const off = w.y + (w.seat ?? 0) - floor(w);
        if (Math.abs(off) > SOLE) wrong.set(w.name, +off.toFixed(2));
      }
    }
    expect(Object.fromEntries(wrong)).toEqual(KNOWN);
    expect(n).toBeGreaterThan(200);
  }, 300_000);
});
