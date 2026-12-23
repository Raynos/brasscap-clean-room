// The shared mover on a flat floor with one thing on it at a time: the real
// drifter, the real input. (The built world: game/runs.world.test.ts.)
import * as THREE from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { footRunner } from '../game/footrunner.node';
import { MOVE } from '../game/player';
import { GROUP, Physics, RAPIER } from './physics';

const DT = 1 / 60;
let ph: Physics;
let me: ReturnType<typeof footRunner>;
const gone: RAPIER.Collider[] = [];

const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0, rail = false) => {
  const d = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
  d.setCollisionGroups(((rail ? GROUP.RAIL : GROUP.WORLD) << 16) | 0xffff);
  return ph.world.createCollider(d);
};

/** Hold the stick toward +z for `secs`; returns the longest time he made less than a fifth of his speed after the run-up. */
function run(secs: number): number {
  let still = 0;
  let worst = 0;
  for (let t = 0; t < secs; t += DT) {
    const x = me.pos.x;
    const z = me.pos.z;
    me.frame(DT, 0, true);
    if (t < 0.5) continue;
    still = Math.hypot(me.pos.x - x, me.pos.z - z) < MOVE.run * DT * 0.2 ? still + DT : 0;
    worst = Math.max(worst, still);
  }
  return worst;
}

describe('getting along', () => {
  beforeAll(async () => {
    await RAPIER.init();
  });
  beforeEach(async () => {
    ph = await Physics.create();
    box(0, -0.5, 0, 60, 0.5, 60);
    ph.step();
    me = footRunner(ph);
  });
  const start = () => {
    ph.step();
    expect(me.place(0, 0, 0, 0)).toBe(true);
  };

  it('ten degrees off square he goes along a wall at better than half his run', () => {
    box(0, 2, 4, 30, 2, 0.2, (10 * Math.PI) / 180);
    start();
    expect(run(4)).toBeLessThan(0.15);
    expect(Math.abs(me.pos.x)).toBeGreaterThan(MOVE.run * 0.5 * 2);
  });

  it('square on to a long wall he stops, still', () => {
    box(0, 2, 4, 30, 2, 0.2);
    start();
    expect(run(3)).toBeGreaterThan(1);
    expect(Math.abs(me.pos.x)).toBeLessThan(0.3);
    expect(me.pos.z).toBeLessThan(3.8);
  });

  it('goes round the near end of a wall met square on', () => {
    box(1.4, 2, 4, 2, 2, 0.2);
    start();
    expect(run(3)).toBeLessThan(0.15);
    expect(me.pos.z).toBeGreaterThan(8);
  });

  it.each([0.5, 0.8, 1.2])('goes over a wall %s m high at a run', (h) => {
    box(0, h / 2, 5, 30, h / 2, 0.2);
    start();
    expect(run(2.6)).toBeLessThan(0.3);
    expect(me.pos.z).toBeGreaterThan(8);
    expect(me.pos.y).toBeLessThan(0.1);
  });

  it('does not go over a wall higher than his chest', () => {
    box(0, 0.75, 5, 30, 0.75, 0.2);
    start();
    run(3);
    expect(me.pos.z).toBeLessThan(5);
  });

  it('never over a guard rail: those stand at edges', () => {
    box(0, 0.5, 5, 30, 0.5, 0.05, 0, true);
    start();
    run(3);
    expect(me.pos.z).toBeLessThan(5);
  });

  // Perdition's terrace: the ground climbs just inside the guard, whose top was 0.41 m over his boots there. He
  // stepped up onto it as onto a kerb, walked off the far side, and fell 88 m.
  it.each([0.44, 0.41, 0.36, 0.3])('nor up onto one whose top is only %s m over his boots: square on, askew, or where two meet', (top) => {
    for (const yaw of [0, 0.35, -0.7]) {
      box(0, top - 0.5, 5, 30, 0.5, 0.05, yaw, true);
      start();
      let high = 0;
      for (let i = 0; i < 6; i++) {
        run(0.5);
        high = Math.max(high, me.pos.y);
      }
      expect(high, `yaw ${yaw}`).toBeLessThan(0.1);
      // (on his side of its line)
      expect((me.pos.z - 5) * Math.cos(yaw) + me.pos.x * Math.sin(yaw), `yaw ${yaw}`).toBeLessThan(0);
      ph.world.forEachCollider((c) => c.collisionGroups() >>> 16 === GROUP.RAIL && gone.push(c));
      for (const c of gone.splice(0)) ph.world.removeCollider(c, false);
    }
    box(-3, top - 0.5, 5, 3, 0.5, 0.05, 0.5, true);
    box(3, top - 0.2, 5, 3, 0.5, 0.05, -0.5, true);
    start();
    run(4);
    expect(me.pos.y).toBeLessThan(0.1);
  });

  it('up a stair with its rail against his shoulder he goes as before', () => {
    for (let i = 0; i < 12; i++) box(0, 0.1 + i * 0.2 - 1, 3 + i * 0.35 + 5, 1, 1, 5);
    for (const x of [-0.45, 0.45]) box(x, 1.5, 6, 0.03, 1.5, 3, 0, true);
    start();
    run(3);
    expect(me.pos.y).toBeGreaterThan(1.8);
  });

  it('with a prompt up he leans on the counter most of a second before he goes over it', () => {
    box(0, 0.4, 3, 30, 0.4, 0.2);
    start();
    me.player.hasPrompt = true;
    run(1.3);
    expect(me.pos.z).toBeLessThan(3);
    run(1.2);
    expect(me.pos.z).toBeGreaterThan(3);
  });

  it('in a corner he stands: no trembling', () => {
    box(0, 2, 4, 30, 2, 0.2, (12 * Math.PI) / 180);
    box(-3, 2, 0, 0.2, 2, 30);
    box(3, 2, 0, 0.2, 2, 30);
    start();
    run(3);
    let far = 0;
    const x = me.pos.x;
    const z = me.pos.z;
    for (let i = 0; i < 90; i++) {
      me.frame(DT, 0, true);
      far = Math.max(far, Math.hypot(me.pos.x - x, me.pos.z - z));
    }
    expect(far).toBeLessThan(0.05);
  });
});
