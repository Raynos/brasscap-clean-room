// Under a stair with somebody up it. Two bruisers stood inside the steps of the bench
// trail with their heads through the treads, where they could neither reach the
// drifter nor be shot: here is that stair's foot (crossings.ts: stairTower, 37 degrees,
// flights 1.52 m either side of the middle, 4.2 m long), on a bare floor.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { arena, type Arena } from '../arena.node';
import type { Mob } from './mob';
import { headroom } from './way-round';

const H = 3.2;
const RUN = 4.2;

/** A flight's slab from (x, ya, za) up to (x, yb, zb), as `slab` makes them. */
function flight(a: Arena, x: number, ya: number, za: number, yb: number, zb: number): void {
  const [dy, dz] = [yb - ya, zb - za];
  const run = Math.abs(dz);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(dy, run), Math.atan2(0, dz), 0, 'YXZ'));
  const c = new THREE.Vector3(0, -0.15, 0).applyQuaternion(q).add(new THREE.Vector3(x, (ya + yb) / 2, (za + zb) / 2));
  a.physics.addBox(c, new THREE.Vector3(0.76, 0.15, Math.hypot(run, dy) / 2 + 0.1), q);
  // its rails
  for (const s of [-1, 1]) a.physics.addBox(new THREE.Vector3(x + s * 0.78, (ya + yb) / 2 + 0.55, (za + zb) / 2), new THREE.Vector3(0.04, 0.5, Math.hypot(run, dy) / 2), q);
}

describe('somebody up a stair', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 12 });
    // two flights and the landing between them, by the origin; and forty metres off a shelf with no way up
    flight(a, 1.52, 0, 0, H, -RUN);
    a.physics.addBox(new THREE.Vector3(0, H - 0.1, -RUN - 0.75), new THREE.Vector3(2.35, 0.1, 0.8));
    a.physics.addBox(new THREE.Vector3(0, H + 0.5, -RUN - 1.55), new THREE.Vector3(2.35, 0.5, 0.05));
    flight(a, -1.52, H, -RUN, H * 2, 0);
    a.physics.addBox(new THREE.Vector3(60, 3.3, 0), new THREE.Vector3(2, 0.1, 2));
    a.physics.step();
  });

  /** The least room over its head after the first two seconds, against how tall it is. */
  function watch(m: Mob, seconds: number, hold: () => void, each: () => void = () => {}): number {
    let least = Infinity;
    const t0 = a.real;
    a.run(seconds, () => {
      a.state.save.hp = a.state.maxHp;
      hold();
      if (a.real - t0 > 2) least = Math.min(least, headroom(a.physics, m.pos.x, m.pos.y, m.pos.z, m.body.height));
      each();
    });
    return least / Math.min(m.body.height, 1.85);
  }

  it.each(['tin_bruiser', 'tin_cutthroat', 'coyote'])('a %s from behind and under it goes round to its foot and up to them', (id) => {
    a.clear();
    const at = { x: 0, y: H + 0.05, z: -RUN - 0.75 };
    a.player.teleport(at.x, at.y, at.z, 0);
    const m = a.foe(id, 1.5, -8);
    m.pos.y = 0;
    let up = Infinity;
    const room = watch(m, 20, () => a.player.teleport(at.x, at.y, at.z, 0), () => {
      if (up === Infinity && Math.abs(m.pos.y - at.y) < 1.6 && m.dist < 3) up = a.real;
    });
    expect(up).toBeLessThan(Infinity);
    expect(room).toBeGreaterThan(0.98);
  });

  it('one set down inside the steps comes out of them', () => {
    a.clear();
    a.player.teleport(1.52, 2.5, -3, 0);
    const m = a.foe('tin_bruiser', 1.52, -2.2);
    m.pos.set(1.52, 0, -2.2);
    let out = Infinity;
    const t0 = a.real;
    a.run(10, () => {
      a.state.save.hp = a.state.maxHp;
      a.player.teleport(1.52, 2.4, -3, 0);
      if (out === Infinity && headroom(a.physics, m.pos.x, m.pos.y, m.pos.z, m.body.height) >= m.body.height - 0.01) out = a.real - t0;
    });
    expect(out).toBeLessThan(6);
  });

  // (on the stair at the Halt he stood with the steps 1.2 m over his feet, and nothing would let him out)
  it.each([-1.9, -1.6])('one wedged under the low end of the flight, at %s, gets out and up', (z) => {
    a.clear();
    const at = { x: 0, y: H + 0.05, z: -RUN - 0.75 };
    a.player.teleport(at.x, at.y, at.z, 0);
    const m = a.foe('tin_bruiser', 1.7, z);
    m.pos.set(1.7, 0, z);
    expect(headroom(a.physics, 1.7, 0, z, 2)).toBeLessThan(1.3);
    let up = Infinity;
    const t0 = a.real;
    a.run(20, () => {
      a.state.save.hp = a.state.maxHp;
      a.player.teleport(at.x, at.y, at.z, 0);
      if (up === Infinity && Math.abs(m.pos.y - at.y) < 1.6 && m.dist < 3) up = a.real - t0;
    });
    expect(up).toBeLessThan(20);
  });

  // (one start in twelve never got up, and as many took a quarter of a minute: the way went against the end of a rail)
  it.each(['tin_bruiser', 'tinplate_guard'])('a %s set down anywhere under the flight is up it in eight seconds', (id) => {
    const at = { x: 0, y: H + 0.05, z: -RUN - 0.75 };
    const slow: string[] = [];
    for (let i = 0; i < 10; i++) {
      a.clear();
      a.player.teleport(at.x, at.y, at.z, 0);
      const [x, z] = [1.3 + i * 0.05, i % 2 ? -1.9 : -1.6];
      const m = a.foe(id, x, z);
      m.pos.set(x, 0, z);
      let up = false;
      a.run(8, () => {
        a.state.save.hp = a.state.maxHp;
        a.player.teleport(at.x, at.y, at.z, 0);
        up ||= Math.abs(m.pos.y - at.y) < 1.6 && m.dist < 3;
      });
      if (!up) slow.push(`${x.toFixed(2)}, ${z}`);
    }
    expect(slow).toEqual([]);
  });

  it.each(['tin_bruiser', 'coyote', 'tin_shotgunner'])('with no way up, a %s draws back to where it can be seen, and strikes at nothing', (id) => {
    a.clear();
    a.player.teleport(60, 3.45, 0, 0);
    const m = a.foe(id, 61, 0);
    m.pos.set(61, 0, 0);
    let seen = 0;
    let n = 0;
    const t0 = a.real;
    watch(m, 30, () => a.player.teleport(60, 3.45, 0, 0), () => {
      if (a.real - t0 < 6) return;
      n++;
      if (m.los) seen++;
    });
    expect(seen / n, `seen; ended ${m.dist.toFixed(1)} m off`).toBeGreaterThan(0.75);
    if (id !== 'tin_shotgunner') expect(m.attacks).toBeLessThanOrEqual(1);
  });

  it('nobody up there: they come straight on as ever', () => {
    a.clear();
    a.player.teleport(-20, 0, 0, 0);
    const m = a.foe('tin_bruiser', -20, 9);
    let near = Infinity;
    a.run(6, () => {
      a.state.save.hp = a.state.maxHp;
      near = Math.min(near, m.dist);
    });
    expect(near).toBeLessThan(2.6);
  });
});
