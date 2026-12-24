// Walkers stay out of the rock. A mob walks by a knee-high feeler and a ground
// probe from 1.3 m over its feet: under a shelf whose underside hangs between
// the two the probe started inside the rock and found that underside, so the
// body was lifted into it; and sliding along one face it went into the next.
// Either way it stood in the rock from then on (the report: "their entire body
// merges into the mesa and they stay stuck").
import './wild-all';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { Physics, RAPIER } from '../../physics/physics';
import { BAKE_DIR, loadHeightField } from '../../world/heightfield.node';
import { getEnemy } from '../data';
import { SPAWNS } from '../data/spawns';
import { brainFor } from './brains';
import { Mob, type MobHost } from './mob';
import type { MobBrain, PlayerSense } from './types';

const DT = 1 / 30;

/** A closed box of triangles, as the baked rock is (a trimesh, hollow to a ray from inside). */
function rockBox(ph: Physics, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
  const p = new Float32Array([x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1]);
  const i = new Uint32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  ph.addTrimesh(p, i);
}

function hostFor(ph: Physics, sense: PlayerSense): MobHost {
  const noop = () => {};
  const vfx = new Proxy({}, { get: () => noop });
  const base: Record<string, unknown> = { physics: ph, vfx, sense, alliesNear: () => 0 };
  return new Proxy(base, { get: (t, k: string) => (k in t ? t[k] : noop) }) as unknown as MobHost;
}

const far: PlayerSense = { x: 1e5, y: 0, z: 1e5, vx: 0, vy: 0, vz: 0, dead: false, mounted: false, rolling: false, aiming: false };

/** A gunhand who does nothing but walk to (tx, tz). */
function walker(ph: Physics, x: number, z: number, tx: number, tz: number): Mob {
  const def = getEnemy('tin_gunhand')!;
  const brain: MobBrain = { think: (m) => void m.moveTo(tx, tz, def.speed) };
  const m = new Mob(def, 5, brain, hostFor(ph, far), 7);
  m.place(x, 0, z, 0);
  return m;
}

describe('a walker and the rock', () => {
  beforeAll(async () => {
    await RAPIER.init();
  });

  it('does not climb into a shelf hanging lower than its probe', async () => {
    const ph = await Physics.create();
    rockBox(ph, -20, -2, -20, 20, 0, 20); // the floor
    rockBox(ph, -20, 1, 4, 20, 4, 8); // a shelf, its underside a metre up
    ph.step();
    const m = walker(ph, 0, 0, 0, 12);
    for (let t = 0; t < 8; t += DT) {
      m.update(DT);
      expect(m.pos.y, `t=${t.toFixed(2)}`).toBeLessThan(0.3);
    }
    // it stopped at the lip, not under it
    expect(m.pos.z).toBeLessThan(4);
    expect(m.blocked).toBe(true);
  });

  it('does not slide along one wall into the next', async () => {
    const ph = await Physics.create();
    rockBox(ph, -20, -2, -20, 20, 0, 20);
    rockBox(ph, -20, 0, 3, 20, 6, 5); // across its way
    rockBox(ph, 3, 0, -20, 5, 6, 3); // the corner it slides into
    ph.step();
    const m = walker(ph, 0, 0, 10, 10);
    for (let t = 0; t < 8; t += DT) {
      m.update(DT);
      expect(m.pos.x, `t=${t.toFixed(2)}`).toBeLessThan(3);
      expect(m.pos.z, `t=${t.toFixed(2)}`).toBeLessThan(3);
    }
  });

  it('a wyrm that surfaced under a shelf still moves once it burrows', async () => {
    const ph = await Physics.create();
    rockBox(ph, -20, -2, -20, 20, 0, 20);
    rockBox(ph, -20, 1, 4, 20, 4, 8); // a shelf, its underside a metre up
    ph.step();
    const def = getEnemy('tunnel_wyrm')!;
    const brain: MobBrain = { think: (m) => void m.moveTo(12, 6, def.speed) };
    const m = new Mob(def, 5, brain, hostFor(ph, far), 7);
    m.place(0, 0, 6, 0); // under the shelf
    m.burrow(false);
    m.update(DT); // a walker here is roofed and stays put
    expect(m.pos.x).toBeCloseTo(0);
    m.burrow(true); // a burrower goes under it
    for (let t = 0; t < 2; t += DT) m.update(DT);
    expect(m.pos.x).toBeGreaterThan(1);
  });
});

/** The baked rock, as the game collides with it (world/terrain.ts, physics.ts). */
async function bakedRock(): Promise<Physics | null> {
  if (!existsSync(join(BAKE_DIR, 'terrain.pos.bin'))) return null;
  const ph = await Physics.create();
  const m = JSON.parse(readFileSync(join(BAKE_DIR, 'manifest.json'), 'utf8')) as { chunks: { v: number; i: number; vo: number; io: number }[] };
  const pb = readFileSync(join(BAKE_DIR, 'terrain.pos.bin'));
  const ib = readFileSync(join(BAKE_DIR, 'terrain.idx.bin'));
  const pos = new Float32Array(pb.buffer.slice(pb.byteOffset, pb.byteOffset + pb.byteLength));
  const idx = new Uint16Array(ib.buffer.slice(ib.byteOffset, ib.byteOffset + ib.byteLength));
  for (const c of m.chunks) ph.addTrimesh(pos.slice(c.vo * 3, (c.vo + c.v) * 3), new Uint32Array(idx.subarray(c.io, c.io + c.i)));
  ph.step();
  return ph;
}

describe('the camps under the rock', () => {
  // the camps where, before the fix, someone chasing the drifter ended inside the rock
  const CAMPS = ['boot_hill.north_camp', 'draw.mouth_ledge', 'draw.mouth_riflemen', 'draw.head_cougars', 'draw.bridge_riflemen', 'gulch.mouth_dynamiters', 'gulch.upper_cougars', 'gulch.lower_scorpions', 'perdition.west_end', 'perdition.ledge_cougar', 'high_rim.rim_cougars', 'lazy_k.south_camp'];

  it('nobody chasing the drifter round them stands inside the rock', async () => {
    const ph = await bakedRock();
    const hf = loadHeightField();
    if (!ph || !hf) return; // no bake in this checkout
    const up = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    // inside closed rock a ray straight up crosses its surface an odd number of times
    const inside = (x: number, y: number, z: number): boolean => {
      let n = 0;
      for (let k = 0; k < 40; k++) {
        up.origin = { x, y, z };
        const h = ph.world.castRay(up, 400, false);
        if (!h) break;
        n++;
        y += h.timeOfImpact + 0.01;
      }
      return n % 2 === 1;
    };
    const stuck = new Set<string>();
    for (const r of [8, 25]) {
      const sense = { ...far };
      const mobs: { m: Mob; id: string; inT: number }[] = [];
      let seed = 1;
      for (const s of SPAWNS) {
        if (!CAMPS.some((c) => s.id.startsWith(c + '.'))) continue;
        const def = getEnemy(s.def)!;
        const m = new Mob(def, 5, brainFor(def), hostFor(ph, sense), seed++);
        m.place(s.x, s.y ?? hf.heightAt(s.x, s.z), s.z, 0);
        mobs.push({ m, id: s.id, inT: 0 });
      }
      expect(mobs.length).toBeGreaterThan(20);
      for (let t = 0; t < 120; t += DT)
        for (const o of mobs) {
          const m = o.m;
          // the drifter circles the camp, each mob seeing its own
          const a = t * 0.4 + m.uid;
          sense.x = m.home.x + Math.sin(a) * r;
          sense.z = m.home.z + Math.cos(a) * r;
          sense.y = hf.heightAt(sense.x, sense.z);
          if (!m.aggro) m.setAggro(true);
          m.update(DT);
          // two of three points up its middle in the rock for a second (a seam can flicker one frame)
          let n = 0;
          if (!m.dead && m.def.rig !== 'flyer' && !m.burrowed) for (const f of [0.25, 0.5, 0.75]) if (inside(m.pos.x, m.pos.y + m.body.height * f, m.pos.z)) n++;
          o.inT = n >= 2 ? o.inT + DT : 0;
          if (o.inT >= 1) stuck.add(o.id);
        }
    }
    expect([...stuck]).toEqual([]);
  }, 900_000);
});
