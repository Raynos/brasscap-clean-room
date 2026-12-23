// The roofs of the opening, run for real: the real train on the real line, the
// real body with a thumb on the stick, and the hand that catches a fall. From
// every car to the next, from seven places across it, running and jumping.
import * as THREE from 'three';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game } from '../game/game';
import { Player } from '../game/player';
import { Train } from '../game/train';
import { input } from '../input';
import { Physics, RAPIER } from '../physics/physics';
import { Opening } from './opening';
import { RUN } from './opening-logic';
import type { Story } from './story';

vi.mock('../world/props/rolling-view', () => ({
  RollingView: class {
    update(): void {}
  },
}));

const DT = 1 / 60;
const NAMES = ['engine', 'tender', 'boxcar', 'flatcar', 'coach', 'second boxcar', 'second flatcar', 'caboose'];
/** Across the deck, from one edge to the other. */
const ACROSS = [-0.92, -0.6, -0.3, 0, 0.3, 0.6, 0.92];
type How = 'run' | 'jump' | 'sprint';

/** Anything, called or read, and nothing comes of it. */
const soft: any = new Proxy(() => soft, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : soft), apply: () => soft });

async function ride(dt = DT) {
  const ph = await Physics.create();
  const scene = new THREE.Scene();
  const pl = new Player(ph, scene);
  const hints: string[] = [];
  const g: any = {
    physics: ph,
    player: pl,
    terrain: { heightAt: () => -50 },
    gfx: { scene, camera: new THREE.PerspectiveCamera() },
    world: { rail: { portals: [], spans: [], kindAt: () => 'open' } },
    cam: { yaw: 0, pitch: 0, fovPunch: 0, shake() {}, director: soft },
    vfx: soft,
    sound: soft,
    rpg: { interact: { add: () => () => {}, get: () => ({}) } },
    state: { getFlag: () => 0, dead: false, save: { hp: 100, quests: {} }, maxHp: 100 },
    mobs: { inCombat: 0, list: [] },
    time: 0,
  };
  const tr = (g.train = new Train(g as Game));
  tr.scripted = true;
  tr.hold('story', RUN);
  tr.speed = RUN;
  const st: any = { page: { black() {}, hint: (a: string, b: string) => hints.push(`${a}. ${b}`) }, keyName: (k: string) => k, step: () => 0 };
  const op: any = new Opening(g as Game, st as Story);
  // (as game.ts runs them: the train carries, the body moves, the train finds who is aboard, the story looks)
  const frame = (): void => {
    input.beginFrame(dt);
    tr.pre(dt);
    pl.update(dt, g.cam.yaw);
    tr.update(dt);
    op.fall(dt);
    ph.step();
    input.endFrame();
  };
  return { g, pl, tr, op, hints, frame, dt };
}
type Ride = Awaited<ReturnType<typeof ride>>;

/** Go for the car ahead of `car` from `u` across its top deck; a jump leaves `lip` metres before the end. How it went. */
function cross(r: Ride, car: number, u: number, how: How, from: number, lip: number): string {
  const { g, pl, tr, op } = r;
  const v = tr.vehicles[car]!;
  const deck = v.model.decks[0]!;
  tr.jump(from);
  input.inject.move(0, 0);
  // (from in front of the last of the freight on a flatcar, and of the lookout's box on the caboose)
  const start = deck.maxZ - (v.model.kind === 'flatcar' ? 1.7 : v.model.kind === 'caboose' ? 1.9 : 3.4);
  const x = (deck.minX + deck.maxX) / 2 + ((deck.maxX - deck.minX) / 2) * u;
  op.put(v, new THREE.Vector3(x, deck.y + 0.04, start));
  pl.vel.set(0, 0, 0);
  for (let i = 0; i < 6; i++) r.frame();
  const l = new THREE.Vector3();
  const was = op.caught;
  let left = false;
  const done = (s: string): string => {
    input.inject.hold('jump', false);
    input.inject.hold('sprint', false);
    return s;
  };
  for (let t = 0; t < 4; t += r.dt) {
    g.cam.yaw = v.yaw;
    input.inject.move(0, 1);
    input.inject.hold('sprint', how === 'sprint');
    tr.toLocal(v, pl.pos, l);
    if (how === 'jump' && !left && pl.grounded && l.z > deck.maxZ - lip) {
      input.inject.hold('jump', true);
      left = true;
    }
    r.frame();
    if (op.caught > was) return done(`caught at ${t.toFixed(1)} s`);
    const on = tr.riding;
    if (on && pl.grounded && tr.vehicles.indexOf(on) < car) {
      // and stays there
      for (let i = 0; i < 20; i++) r.frame();
      return done(op.caught > was ? 'caught after landing' : how === 'jump' && !left ? 'across, and never jumped' : 'across');
    }
  }
  tr.toLocal(v, pl.pos, l);
  return done(`stuck at ${l.x.toFixed(2)}, ${l.y.toFixed(2)}, ${l.z.toFixed(2)}`);
}

const all = (r: Ride, car: number, how: How, from = 300, lip = 0.8): string[] => ACROSS.map((u) => `${u}: ${cross(r, car, u, how, from, lip)}`);
const over = ACROSS.map((u) => `${u}: across`);

beforeAll(async () => {
  await RAPIER.init();
});
beforeEach(() => void vi.stubGlobal('location', { search: '' }));
afterEach(() => {
  input.inject.move(0, 0);
  input.inject.hold('jump', false);
  input.inject.hold('sprint', false);
  vi.unstubAllGlobals();
});

describe('the gaps between the cars', () => {
  for (let car = 7; car >= 2; car--) {
    const name = `${NAMES[car]} to ${NAMES[car - 1]}`;
    it(`${name}: at a run and at a sprint`, async () => {
      const r = await ride();
      expect(all(r, car, 'run')).toEqual(over);
      expect(all(r, car, 'sprint')).toEqual(over);
    });
    it(`${name}: jumped early and jumped late`, async () => {
      const r = await ride();
      for (const lip of [1.5, 0.8, 0.6]) expect(all(r, car, 'jump', 300, lip), `${lip} m before the end`).toEqual(over);
    });
  }

  it('off the coach roof, all round the line and at thirty frames a second', async () => {
    const r = await ride();
    for (let s = 60; s < r.tr.path.length; s += 260) expect(all(r, 4, 'run', s), `at ${s} m`).toEqual(over);
    const slow = await ride(1 / 30);
    expect(all(slow, 4, 'run')).toEqual(over);
    expect(all(slow, 4, 'jump')).toEqual(over);
  });

  it('a jump off the side is still a fall, and the second one there says what to do', async () => {
    const r = await ride();
    const v = r.tr.vehicles[5]!;
    const deck = v.model.decks[0]!;
    r.tr.jump(300);
    for (let n = 1; n <= 2; n++) {
      r.op.put(v, new THREE.Vector3(0.8, deck.y + 0.04, 0));
      for (let i = 0; i < 6; i++) r.frame();
      input.inject.hold('jump', true);
      for (let t = 0; t < 3 && r.op.caught < n; t += DT) {
        r.g.cam.yaw = v.yaw + Math.PI / 2;
        input.inject.move(0, 1);
        r.frame();
      }
      input.inject.hold('jump', false);
      input.inject.move(0, 0);
      expect(r.op.caught).toBe(n);
    }
    expect(r.hints[0]).toMatch(/^Not yet/);
    expect(r.hints[1]).toMatch(/^Keep to the middle/);
  });

  it('caught twice at one gap, the hint says to run at it', async () => {
    const r = await ride();
    const v = r.tr.vehicles[4]!;
    const deck = v.model.decks[0]!;
    r.tr.jump(300);
    for (let n = 1; n <= 2; n++) {
      r.op.put(v, new THREE.Vector3(0, deck.y + 0.04, deck.maxZ - 0.7));
      r.frame();
      // knocked down between the two cars, under the lower deck
      const at = r.tr.toWorld(v, new THREE.Vector3(0, 0.3, deck.maxZ + 1.2), new THREE.Vector3());
      r.pl.carry(at.x, at.y, at.z, 0);
      r.pl.grounded = false;
      r.tr.riding = null;
      r.op.fall(DT);
      expect(r.op.caught).toBe(n);
    }
    expect(r.hints[1]).toMatch(/^Run at the gap/);
  });
});
