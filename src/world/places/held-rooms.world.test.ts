// Mesa House, the Cattlemens Bank and the Assay Office can be gone into at every stage of the town: round the back while
// the front is nailed up, by either way from then on. Whoever is in one can always get out, everything that is sold, read
// or found there can be got to, and a save made where a counter stands now puts the drifter down beside it. In the world as
// built: needs the bake (npm run bake); skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { STAGES, during, type Stage } from '../../game/data/town-stages';
import { placeLoaded } from '../../physics/open-ground';
import { QUERY_WORLD_ONLY, RAPIER, type Physics } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../headless.node';
import { ROOM_MARKS } from './spots';

/** The front door on the street, which way is in, how wide and deep, the way out at the back, and from which stage the front is open. */
const HOUSES = {
  hotel: { x: 217.4, z: 78, into: -1, w: 11, d: 11, way: 0.4, opens: 2 },
  bank: { x: 238.6, z: 61.8, into: 1, w: 9, d: 10, way: -0.8, opens: 3 },
  assay: { x: 238.6, z: 109.6, into: 1, w: 8, d: 8, way: 1.2, opens: 2 },
} as const;
type House = keyof typeof HOUSES;
const STEP = 0.2;

describe.skipIf(!hasBake())('the three houses that were held', () => {
  let w: HeadlessWorld;
  let ph: Physics;
  const been = new Map<string, Map<string, THREE.Vector3>>();
  const world = (h: House, x: number, z: number) => ({ x: HOUSES[h].x - HOUSES[h].into * z, z: HOUSES[h].z + HOUSES[h].into * x });

  const shape = () => new RAPIER.Capsule(0.45, 0.3);
  /** Everywhere a body can get to from a place in the house's own frame, in and close round it. */
  const flood = (h: House, from: [number, number]): Map<string, THREE.Vector3> => {
    const { w: wide, d } = HOUSES[h];
    const s = shape();
    const seen = new Map<string, THREE.Vector3>();
    const at = (i: number, j: number, y: number): THREE.Vector3 | null => {
      const p = world(h, i * STEP, j * STEP);
      const hit = ph.world.castRay(new RAPIER.Ray({ x: p.x, y: y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }), 1.0, true, undefined, QUERY_WORLD_ONLY);
      if (!hit) return null;
      const fy = y + 0.5 - hit.timeOfImpact;
      if (ph.world.intersectionWithShape({ x: p.x, y: fy + 1.08, z: p.z }, { x: 0, y: 0, z: 0, w: 1 }, s, undefined, QUERY_WORLD_ONLY) !== null) return null;
      return new THREE.Vector3(p.x, fy, p.z);
    };
    const [i0, j0] = [Math.round(from[0] / STEP), Math.round(from[1] / STEP)];
    const p0 = world(h, i0 * STEP, j0 * STEP);
    const start = at(i0, j0, w.heightAt(p0.x, p0.z) + 0.4);
    expect(start, `${h}: ${from} is free`).not.toBeNull();
    const key = (i: number, j: number, y: number) => `${i},${j},${Math.round(y / 0.7)}`;
    const queue: [number, number, THREE.Vector3][] = [[i0, j0, start!]];
    seen.set(key(i0, j0, start!.y), start!);
    for (let n = 0; n < queue.length; n++) {
      const [i, j, p] = queue[n]!;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const [x, z] = [(i + a) * STEP, (j + b) * STEP];
        if (Math.abs(x) > wide / 2 + 1.2 || z > 1.8 || z < -d - 2.2) continue;
        const q = at(i + a, j + b, p.y);
        if (!q) continue;
        const k = key(i + a, j + b, q.y);
        if (seen.has(k)) continue;
        seen.set(k, q);
        queue.push([i + a, j + b, q]);
      }
    }
    return seen;
  };
  const near = (seen: Map<string, THREE.Vector3>, p: { x: number; y: number; z: number }, r: number, up = 2.5) => [...seen.values()].some((q) => Math.hypot(q.x - p.x, q.z - p.z) <= r && Math.abs(q.y - p.y) < up);

  beforeAll(async () => {
    w = await headlessWorld();
    ph = w.physics;
    ph.streamTerrain(new THREE.Vector3(228, w.heightAt(228, 85), 85), true, 90);
    ph.step();
    for (const { stage } of STAGES) {
      w.stage(stage);
      for (const h of Object.keys(HOUSES) as House[]) been.set(`${h}-${stage}`, flood(h, [HOUSES[h].way, -HOUSES[h].d - 1.4]));
    }
  }, 900_000);

  for (const h of ['hotel', 'bank', 'assay'] as const) for (const { stage } of STAGES) {
    it(`${h}, stage ${stage}: in at the back and about in it, and the front only when it is open`, () => {
      const seen = been.get(`${h}-${stage}`)!;
      const { x, z } = world(h, 0, -1.0);
      const y = w.heightAt(x, z) + 0.34;
      expect(near(seen, { x, y, z }, 0.35, 0.8), 'to the front door from inside').toBe(true);
      // (outside it on the boardwalk, reached through the door: the flood does not go round the house, its sides are left out)
      const through = [...seen.keys()].some((k) => k.startsWith('0,0,') || k.startsWith('0,1,'));
      expect(through, 'through the front door').toBe(stage >= HOUSES[h].opens);
    });
    it(`${h}, stage ${stage}: whatever there is to use can be got to`, () => {
      const seen = been.get(`${h}-${stage}`)!;
      const here = ROOM_MARKS.filter((m) => m.id.startsWith(`${h}:`) && (!m.when || during(m.when, stage)) && !m.id.includes('note:'));
      expect(new Set(here.map((m) => m.id)).size, 'each once').toBe(here.length);
      expect(here.some((m) => m.id === `${h}:keeper`)).toBe(true);
      const reach: Record<string, number> = { keeper: 2.4, bath: 1.6, bed: 1.7, notes: 1.6, strongbox: 1.5, letter: 1.4, drawer: 1.4, surveys: 1.6, counter: 1.8 };
      expect(here.filter((m) => !near(seen, m.at, reach[m.id.split(':')[1]!] ?? 1.8)).map((m) => m.id)).toEqual([]);
    });
    it(`${h}, stage ${stage}: a save made in a wall or a counter of it wakes beside it, and can walk away`, () => {
      const seen = been.get(`${h}-${stage}`)!;
      const { w: wide, d } = HOUSES[h];
      const lost: string[] = [];
      for (let i = -4; i <= 4; i++) for (let j = 0; j <= 9; j++) {
        const [lx, lz] = [(i / 4) * (wide / 2 - 0.2), -0.1 - (j / 9) * (d - 0.2)];
        const p = world(h, lx, lz);
        const y = w.heightAt(p.x, p.z) + 0.36;
        const got = placeLoaded({ physics: ph, heightAt: w.heightAt }, [p.x, y, p.z]);
        if (!got.at) lost.push(`${lx.toFixed(1)}, ${lz.toFixed(1)}: nowhere`);
        else if (got.at.y < y + 1.5 && !near(seen, got.at, 0.45, 1)) {
          // (or outside the house altogether, where the street and the yard are)
          const [ox, oz] = [(got.at.z - HOUSES[h].z) * HOUSES[h].into, -(got.at.x - HOUSES[h].x) * HOUSES[h].into];
          if (Math.abs(ox) < wide / 2 && oz < 0 && oz > -d) lost.push(`${lx.toFixed(1)}, ${lz.toFixed(1)}: shut in at ${ox.toFixed(1)}, ${oz.toFixed(1)}`);
        }
      }
      expect(lost).toEqual([]);
    });
  }

  it('upstairs in Mesa House can be got to, bed and balcony', () => {
    for (const { stage } of STAGES) {
      const bed = ROOM_MARKS.find((m) => m.id === 'hotel:bed' && (!m.when || during(m.when, stage as Stage)))!;
      expect(near(been.get(`hotel-${stage}`)!, bed.at, 1.7, 1.2), `stage ${stage}`).toBe(true);
    }
  });
});
