// The guards along the deadly drops: each stands on walkable ground (the
// rock the game collides with, or something built over it), keeps out of the
// ways down that are meant, and stops a drifter who runs into it, though he
// can jump it.
import RAPIER from '@dimforge/rapier3d-compat';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { BAKE_DIR } from './heightfield.node';
import { RAIL_GAPS, RAILS, type RailSegment } from './rails-data';
import { HAND_RAILS } from './rails-hand';
import { GUARD, guardBox, guardSolid, segDistance, segLength, type GuardSolid } from './rails-logic';

// The drifter's body and stride, as src/game/player.ts has them.
const RADIUS = 0.3;
const HALF = 0.56;
const SPRINT = 7.9;
const GRAVITY = 26;
const JUMP = 8.9;
const MAX_SLOPE = 54;

/** The baked rock, as the game collides with it (world/terrain.ts, physics.ts), in one Rapier world. */
let rock: RAPIER.World | null = null;
function loadRock(): RAPIER.World | null {
  if (!existsSync(join(BAKE_DIR, 'terrain.pos.bin'))) return null;
  const m = JSON.parse(readFileSync(join(BAKE_DIR, 'manifest.json'), 'utf8')) as { chunks: { v: number; i: number; vo: number; io: number }[] };
  const pb = readFileSync(join(BAKE_DIR, 'terrain.pos.bin'));
  const ib = readFileSync(join(BAKE_DIR, 'terrain.idx.bin'));
  const pos = new Float32Array(pb.buffer.slice(pb.byteOffset, pb.byteOffset + pb.byteLength));
  const idx = new Uint16Array(ib.buffer.slice(ib.byteOffset, ib.byteOffset + ib.byteLength));
  const w = new RAPIER.World({ x: 0, y: 0, z: 0 });
  for (const c of m.chunks) w.createCollider(RAPIER.ColliderDesc.trimesh(pos.slice(c.vo * 3, (c.vo + c.v) * 3), new Uint32Array(idx.subarray(c.io, c.io + c.i))));
  w.step();
  return w;
}

/** The first rock surface going down from y0 for `len` metres, or null. */
function rockDown(x: number, y0: number, z: number, len: number): number | null {
  const h = rock!.castRay(new RAPIER.Ray({ x, y: y0, z }, { x: 0, y: -1, z: 0 }), len, true);
  return h ? y0 - h.timeOfImpact : null;
}

describe('rail segments', () => {
  it('are short straight pieces with unique ids', () => {
    expect(RAILS.length).toBeGreaterThan(0);
    const ids = new Set<string>();
    for (const s of RAILS) {
      expect(ids.has(s.id), s.id).toBe(false);
      ids.add(s.id);
      const L = segLength(s);
      expect(L, s.id).toBeGreaterThan(0.2);
      expect(L, s.id).toBeLessThanOrEqual(6.05);
      expect(Math.abs(s.b[1] - s.a[1]) / L, `${s.id} too steep`).toBeLessThan(Math.tan((MAX_SLOPE * Math.PI) / 180));
    }
  });

  it('leave the meant ways down open', () => {
    const shut: string[] = [];
    for (const g of RAIL_GAPS)
      for (const s of RAILS) {
        if (Math.abs((s.a[1] + s.b[1]) / 2 - g.at[1]) > 4) continue;
        if (segDistance(s, g.at[0], g.at[2]) < g.r) shut.push(`${s.id} shuts ${g.id}`);
      }
    expect(shut).toEqual([]);
  });

  it('stand on walkable ground: rock under them, or something built over it, never buried', async () => {
    await RAPIER.init();
    rock ??= loadRock();
    if (!rock) return; // no bake in this checkout
    const bad: string[] = [];
    const steep = Math.tan((MAX_SLOPE * Math.PI) / 180);
    for (const s of RAILS) {
      const L = segLength(s);
      let prev: number | null = null;
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const x = s.a[0] + (s.b[0] - s.a[0]) * t;
        const y = s.a[1] + (s.b[1] - s.a[1]) * t;
        const z = s.a[2] + (s.b[2] - s.a[2]) * t;
        // rock within 0.6 m of the feet: it stands on rock; rock from there to 1.5 m over them: it is buried
        const f = rockDown(x, y + 1.5, z, 2.1);
        if (f !== null && f > y + 0.6) { bad.push(`${s.id} at (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}): buried, rock at ${f.toFixed(2)}`); break; }
        // a quarter of the way on, the rock rises or falls no more than the drifter can walk
        if (f !== null && prev !== null && Math.abs(f - prev) > steep * (L / 4) + 0.05) { bad.push(`${s.id}: rock along it steeper than ${MAX_SLOPE} deg`); break; }
        prev = f;
        // no rock at the feet: then it is a deck, a bridge or a porch, over rock or air (the game's
        // own collision, props and all, is checked by tools/scan when the data is made)
      }
    }
    expect(bad).toEqual([]);
  }, 900_000);

  it('stand on rock for the most part: built ground is decks, bridges and porches, not a habit', async () => {
    await RAPIER.init();
    rock ??= loadRock();
    if (!rock) return;
    let onRock = 0;
    for (const s of RAILS) {
      const mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, (s.a[2] + s.b[2]) / 2];
      const f = rockDown(mid[0]!, mid[1]! + 0.6, mid[2]!, 1.2);
      if (f !== null) onRock++;
    }
    expect(onRock / RAILS.length).toBeGreaterThan(0.5);
  }, 900_000);
});

describe('a guard', () => {
  beforeAll(async () => {
    await RAPIER.init();
  });

  /** Run (or jump) a capsule at a guard square on from `back` m off; returns where it ends, across the line or not. */
  function charge(s: Pick<RailSegment, 'a' | 'b'>, jump: boolean, back = 1.6): { crossed: boolean; side: number } {
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    const g = guardSolid(s.a, s.b);
    const desc = g.points ? RAPIER.ColliderDesc.convexHull(g.points)! : RAPIER.ColliderDesc.cuboid(...g.half).setRotation({ x: g.quat[0], y: g.quat[1], z: g.quat[2], w: g.quat[3] });
    world.createCollider(desc.setTranslation(...g.center));
    // (the ground tilts with the line, as a box of one piece would)
    const tilt = guardBox(s.a, s.b).quat;
    const q = { x: tilt[0], y: tilt[1], z: tilt[2], w: tilt[3] };
    // the ground: a slab whose top is the line from a to b, pitched with it
    const mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, (s.a[2] + s.b[2]) / 2];
    const ux = 2 * (q.x * q.y - q.w * q.z);
    const uy = 1 - 2 * (q.x * q.x + q.z * q.z);
    const uz = 2 * (q.y * q.z + q.w * q.x);
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(8, 0.5, Math.max(4, segLength(s)))
        .setTranslation(mid[0]! - ux * 0.5, mid[1]! - uy * 0.5, mid[2]! - uz * 0.5)
        .setRotation(q),
    );
    // square on to the segment, from one side
    const dx = s.b[0] - s.a[0];
    const dz = s.b[2] - s.a[2];
    const L = Math.hypot(dx, dz);
    const nx = dz / L;
    const nz = -dx / L;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(mid[0]! - nx * back, mid[1]! + RADIUS + HALF + 0.05, mid[2]! - nz * back));
    const col = world.createCollider(RAPIER.ColliderDesc.capsule(HALF, RADIUS), body);
    const c = world.createCharacterController(0.025);
    c.setUp({ x: 0, y: 1, z: 0 });
    c.setMaxSlopeClimbAngle((MAX_SLOPE * Math.PI) / 180);
    c.setMinSlopeSlideAngle((44 * Math.PI) / 180);
    c.enableAutostep(0.46, 0.18, false);
    c.enableSnapToGround(0.4);
    world.step();
    const dt = 1 / 60;
    let vy = jump ? JUMP : 0;
    for (let i = 0; i < 90; i++) {
      vy -= GRAVITY * dt;
      const d = { x: nx * SPRINT * dt, y: vy * dt, z: nz * SPRINT * dt };
      if (vy > 0.5) c.disableSnapToGround();
      else c.enableSnapToGround(0.4);
      c.computeColliderMovement(col, d);
      const m = c.computedMovement();
      const p = body.translation();
      body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
      if (c.computedGrounded() && vy < 0) vy = 0;
      world.step();
    }
    const p = body.translation();
    const side = (p.x - mid[0]!) * nx + (p.z - mid[2]!) * nz;
    world.free();
    return { crossed: side > 0, side };
  }

  it('stops a sprint at every segment', () => {
    const through = RAILS.filter((s) => charge(s, false).crossed).map((s) => s.id);
    expect(through).toEqual([]);
  }, 900_000);

  /** How high the solid stands over the line at `t` of the way from a to b, and how far past its ends it reaches in plan (m). */
  function cover(s: Pick<RailSegment, 'a' | 'b'>, b: GuardSolid): { least: number; past: number } {
    const run = segLength(s);
    const ux = (s.b[0] - s.a[0]) / run;
    const uz = (s.b[2] - s.a[2]) / run;
    let least = Infinity;
    let past = 0;
    // its outline on the upright plane through a and b, as four corners in turn: (along, up)
    const [qx, qy, qz, qw] = b.quat;
    const up = [2 * (qx * qy - qw * qz), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz + qw * qx)] as const;
    const on = [2 * (qx * qz + qw * qy), 2 * (qy * qz - qw * qx), 1 - 2 * (qx * qx + qy * qy)] as const;
    const corner = (i: number, j: number) => {
      const k = ((i + 1) / 2) * 6 + (j + 1) / 2;
      const p = [0, 1, 2].map((n) => b.center[n]! + (b.points ? b.points[k * 3 + n]! : on[n]! * b.half[2] * i + up[n]! * b.half[1] * j));
      return [(p[0]! - s.a[0]) * ux + (p[2]! - s.a[2]) * uz, p[1]!] as const;
    };
    const quads = [[corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]];
    for (const q of quads) for (const [l] of q) past = Math.max(past, -l, l - run);
    for (let i = 0; i <= 40; i++) {
      const l = (run * i) / 40;
      let top = -Infinity;
      for (const q of quads)
        for (let k = 0; k < 4; k++) {
          const [l0, y0] = q[k]!;
          const [l1, y1] = q[(k + 1) % 4]!;
          if (l < Math.min(l0, l1) || l > Math.max(l0, l1) || Math.abs(l1 - l0) < 1e-9) continue;
          top = Math.max(top, y0 + ((y1 - y0) * (l - l0)) / (l1 - l0));
        }
      least = Math.min(least, top - (s.a[1] + ((s.b[1] - s.a[1]) * i) / 40));
    }
    return { least, past };
  }

  // a tilted box leans back from its upper end: perdition-28 (41 degrees) stood 0.1 m high at its upper post, and there he climbed over
  it('stands a metre high from end to end, however steep its line, and reaches no more than a hand past either end', () => {
    const low = [...RAILS, ...HAND_RAILS].map((s) => ({ id: s.id, ...cover(s, guardSolid(s.a, s.b)) }));
    expect(low.filter((c) => c.least < 1).map((c) => `${c.id} ${c.least.toFixed(2)}`)).toEqual([]);
    expect(low.filter((c) => c.past > 0.21).map((c) => `${c.id} ${c.past.toFixed(2)}`)).toEqual([]);
  });

  it('can be jumped on purpose, on the flat and on a grade', () => {
    expect(GUARD.height).toBeLessThan((JUMP * JUMP) / (2 * GRAVITY));
    // taken at a sprint from two and a half metres short, as a fence is
    expect(charge({ a: [0, 0, -2], b: [0, 0, 2] }, true, 2.6).crossed).toBe(true);
    expect(charge({ a: [0, 0, -2], b: [0, 1, 2] }, true, 2.6).crossed).toBe(true);
    // and the same run without the jump does not
    expect(charge({ a: [0, 0, -2], b: [0, 0, 2] }, false, 2.6).crossed).toBe(false);
  });
});
