// The mare by the real buttons, on a bare floor: whistle and up in under four
// seconds, off she walks when a fight starts, and the rope works from her back.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { input } from '../input';
import { DT, arena, type Arena } from './arena.node';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let A: Arena;
let H: Any;
const Y = 20;

/** Run as Game.frame does, the mare and the rope with it. */
const run = (seconds: number, each?: (t: number) => void) => A.run(seconds, each);

beforeAll(async () => {
  A = await arena({ level: 25, floor: Y, gear: ['lariat_silver_honda'] });
  vi.stubGlobal('location', { search: '?horse' });
  const [{ Horse }, { Lariat }] = await Promise.all([import('./horse'), import('./lariat')]);
  A.g.train = { riding: null, driving: false, vehicles: [] };
  A.g.rpg.interact.add = () => () => {};
  A.g.lariat = new Lariat(A.g);
  A.g.horse = H = new Horse(A.g);
  const mobs = A.g.mobs.update.bind(A.g.mobs);
  A.g.mobs.update = (dt: number) => {
    mobs(dt);
    A.g.lariat.pre(dt);
    H.update(dt);
    A.g.lariat.update(dt);
  };
}, 900_000);

beforeEach(() => {
  A.clear();
  if (H.mounted) H.leapFrom();
  A.player.mode = 'move';
  A.player.teleport(0, Y, 0, 0);
  A.cam.yaw = 0;
  run(1.5);
});

/** Seconds from the whistle to the saddle; the button is pressed again after `again` seconds. */
function whistleAndMount(x: number, z: number, again: number): number {
  H.warp(x, Y, z, 0);
  H.state = 'idle';
  H.speed = 0;
  H.callCd = 0;
  const t0 = A.real;
  A.tap('mount');
  let pressed = false;
  let up = Infinity;
  run(8, (t) => {
    if (!pressed && t - t0 >= again) {
      pressed = true;
      A.tap('mount');
    }
    if (up === Infinity && H.mounted) up = t - t0;
  });
  return up;
}

describe('the mare', () => {
  it('leaves the sightline to the other saddle free on the cut back, even after a skip', () => {
    H.warp(1.16, Y, 2.12, 0);
    H.state = 'idle';
    const bag = new THREE.Vector3(-2.86, Y + 1.33, 2.48);
    H.clearSaddle(bag);
    const side = Math.abs(H.pos.x * bag.z - H.pos.z * bag.x) / Math.hypot(bag.x, bag.z);
    expect(side).toBeGreaterThan(4);
    expect(H.pos.distanceTo(bag)).toBeGreaterThan(4);
    const place = H.pos.clone();
    H.clearSaddle(bag);
    expect(H.pos.distanceTo(place)).toBeLessThan(0.01);
    H.warp(0, Y, -1, 0);
    A.state.save.hp = 0;
    try {
      H.clearSaddle(bag);
      expect(H.pos.z).toBe(-1);
    } finally {
      A.state.save.hp = A.state.maxHp;
    }
  });

  for (const [far, x, z] of [
    ['twelve metres off', 12, 0],
    ['thirty metres off', 0, 30],
    ['at the other end of the map', 130, 130],
  ] as const)
    it(`whistled for from ${far}, she is under the drifter in less than four seconds`, () => {
      expect(whistleAndMount(x, z, 1)).toBeLessThan(4);
    });

  // (she will not be moved closer where the drifter can see it: 4.6 s of galloping)
  it('from forty metres off in plain sight, in under five', () => {
    expect(whistleAndMount(0, 40, 1)).toBeLessThan(5);
  });

  it('walks off when a fight starts by her, and stops when it is over', () => {
    H.warp(4, Y, 0, 0);
    H.state = 'idle';
    run(1);
    const d0 = Math.hypot(H.pos.x, H.pos.z);
    expect(d0).toBeLessThan(4.5);
    const m = A.foe('tin_cutthroat', 0, 9, { idle: true, hp: 1e6 });
    m.setAggro(true);
    let top = 0;
    run(6, () => (top = Math.max(top, H.speed)));
    expect(Math.hypot(H.pos.x, H.pos.z)).toBeGreaterThan(12);
    // (walks or trots: she does not bolt)
    expect(top).toBeLessThan(5);
    A.clear();
    run(2);
    expect(H.speed).toBeLessThan(0.1);
  });

  for (const yaw of [0, 1.7])
    it('clears the line of sight, waits, then returns at yaw ' + yaw, () => {
      A.cam.yaw = yaw;
      const fx = Math.sin(yaw),
        fz = Math.cos(yaw);
      H.warp(-2.7 * fx, Y, -2.7 * fz, yaw + Math.PI * 0.5);
      H.state = 'idle';
      const m = A.foe('tin_cutthroat', fx * 8, fz * 8, { idle: true, hp: 1e6 });
      m.setAggro(true);
      const d = () => Math.hypot(H.pos.x, H.pos.z);
      run(2);
      expect(Math.abs(H.pos.x * fz - H.pos.z * fx)).toBeGreaterThan(3);
      run(5);
      expect(d()).toBeGreaterThanOrEqual(8);
      expect(d()).toBeLessThanOrEqual(15);
      expect(H.speed).toBeLessThan(0.1);
      A.cam.yaw = Math.atan2(-H.pos.x, -H.pos.z);
      run(8);
      expect(d()).toBeGreaterThanOrEqual(8);
      expect(d()).toBeLessThanOrEqual(15);
      expect(H.pos.x * Math.sin(A.cam.yaw) + H.pos.z * Math.cos(A.cam.yaw)).toBeGreaterThan(-0.5 * d());
      A.clear();
      run(8);
      expect(d()).toBeLessThan(4);
      expect(H.speed).toBeLessThan(0.1);
    });

  it('rejects a broken trail and answers a whistle from her waiting place', () => {
    H.warp(0, Y, -2, Math.PI * 0.5);
    H.state = 'idle';
    const m = A.foe('tin_cutthroat', 0, 8, { idle: true, hp: 1e6 });
    m.setAggro(true);
    const ph: import('../physics/physics').Physics = A.g.physics,
      ground = ph.groundY.bind(ph);
    const rim = vi
      .spyOn(ph, 'groundY')
      .mockImplementation((x: number, y: number, z: number, h?: number) => (x > 2 && x < 6 ? -Infinity : ground(x, y, z, h)));
    try {
      let max = 0;
      run(8, () => {
        max = Math.max(max, H.pos.x);
      });
      expect(max).toBeLessThan(2);
      expect(H.pos.x).toBeLessThan(-7);
      H.callCd = 0;
      H.call();
      run(3);
      expect(Math.hypot(H.pos.x, H.pos.z)).toBeLessThan(4);
      expect(H.state).toBe('idle');
    } finally {
      rim.mockRestore();
    }
  });

  it('comes to the whistle in the middle of a fight', () => {
    const m = A.foe('tin_cutthroat', 0, 14, { idle: true, hp: 1e6 });
    m.setAggro(true);
    expect(whistleAndMount(18, 0, 1)).toBeLessThan(4);
  });

  for (const speed of [0, 1])
    it(`the rope takes a man off his feet from the saddle, ${speed ? 'at a run' : 'standing'}`, () => {
      expect(whistleAndMount(8, 0, 1)).toBeLessThan(4);
      input.inject.move(0, speed);
      run(1);
      const p = H.pos;
      const m = A.foe('tin_cutthroat', p.x + 3, p.z + 14, { idle: true, hp: 1e6 });
      m.setAggro(true);
      A.cam.yaw = 0;
      A.g.lariat.cd = 0;
      const hp = m.hp;
      let down = 0;
      A.tap('lariat');
      run(2.2, () => {
        if ((m as Any).staggerT > 0) down += DT;
        expect(H.mounted).toBe(true);
      });
      input.inject.move(0, 0);
      expect(m.hp).toBeLessThan(hp);
      expect(down).toBeGreaterThan(0.5);
    });
});

it('is set down on the ground under open sky: never on a roof, beside the drifter or below them, nor under one', () => {
  const ph = A.g.physics;
  // a station: a canopy 4.2 m up over the platform's one side, a shed's roof on the other
  const canopy = ph.addBox(new THREE.Vector3(-7, Y + 4.2, 0), new THREE.Vector3(6, 0.12, 14));
  const shed = ph.addBox(new THREE.Vector3(9, Y + 1, 0), new THREE.Vector3(4, 1, 5));
  ph.world.propagateModifiedBodyPositionsToColliders();
  run(0.2);
  try {
    for (const [x, z] of [[-6, 0], [-10, 8], [9, 0]] as const) expect(H.ground(x, z, Y, false), `${x}, ${z}`).toBeNull();
    // the drifter up on something three metres high: the shed's roof is no lower ground for her
    expect(H.ground(9, 0, Y + 3, false)).toBeNull();
    expect(H.ground(0, 9, Y, false)).toBeCloseTo(Y, 1);
    expect(H.placeNear()).toBe(true);
    expect(H.pos.y).toBeCloseTo(Y, 1);
    expect(H.pos.x).toBeGreaterThan(-1);
  } finally {
    ph.world.removeCollider(canopy, false);
    ph.world.removeCollider(shed, false);
  }
});
