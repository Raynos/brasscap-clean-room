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

describe('beside a car', () => {
  it('held at its end he goes along it to the corner, and never out over nothing', async () => {
    const r = await ride();
    const { g, pl, tr, op } = r;
    const l = new THREE.Vector3();
    for (let car = 7; car >= 2; car--) for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const v = tr.vehicles[car]!, d = v.model.decks[0]!;
      input.inject.move(0, 0);
      for (let i = 0; i < 6; i++) r.frame();
      tr.jump(300);
      op.put(v, new THREE.Vector3(0, d.y + 0.05, end > 0 ? d.maxZ - 0.5 : d.minZ + 0.5));
      pl.vel.set(0, 0, 0);
      let widest = 0;
      // up to the end at a walk and along it, for three seconds
      for (let t = 0; t < 3; t += r.dt) {
        g.cam.yaw = v.yaw + (end > 0 ? 0 : Math.PI);
        const way = side * end;
        input.inject.move(-way * 0.4, t < 0.6 ? 0.4 : 0.1);
        r.frame();
        if (tr.riding && pl.grounded) widest = Math.max(widest, Math.abs(tr.toLocal(tr.riding, pl.pos, l).x));
      }
      expect(widest, `${NAMES[car]}, side ${side}, end ${end}`).toBeLessThan(1.75);
    }
  });

  it('on a platform as high as her decks he is not aboard, however close he stands', async () => {
    const r = await ride();
    const { g, pl, tr } = r;
    tr.hold('story', 0);
    tr.speed = 0;
    tr.jump(300);
    r.frame();
    const v = tr.vehicles[5]!;
    const at = tr.toWorld(v, new THREE.Vector3(3.5, 0.9, 0), new THREE.Vector3());
    // its edge 0.1 m off the car's side
    g.physics.addBox(at, new THREE.Vector3(1.95, 0.2, 6), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw));
    const spot = tr.toWorld(v, new THREE.Vector3(1.74, 1.15, 0), new THREE.Vector3());
    tr.riding = null;
    pl.teleport(spot.x, spot.y, spot.z, v.yaw, false);
    input.inject.move(0, 0);
    for (let i = 0; i < 30; i++) {
      // (as close as his shoulders let him)
      pl.carry(spot.x, pl.pos.y, spot.z, 0);
      r.frame();
    }
    expect(pl.grounded).toBe(true);
    expect(tr.toLocal(v, pl.pos, new THREE.Vector3()).y).toBeGreaterThan(0.95);
    expect(tr.riding).toBeNull();
  });
});

// The train adopts a new rider inside update(), after the drop.
function leaveDeck(tr: Train) {
  tr.riding = null;
}

// A tap has a lower apex than holding Jump. Drop into the pocket with no
// run-up. Count only a grounded exit aboard, never a rescue or a fall.
function dropIn(r: Ride, car: number, x: number, z: number, deck: number) {
  const { pl, tr, op, frame } = r;
  const v = tr.vehicles[car]!;
  const d = v.model.decks[deck]!;
  const local = new THREE.Vector3();
  input.inject.move(0, 0);
  // Drain the previous tap's short input buffer before dropping again.
  for (let i = 0; i < 6; i++) frame();
  tr.jump(300);
  op.put(v, local.set(x, d.y + 0.16, z));
  pl.teleport(pl.pos.x, pl.pos.y, pl.pos.z, v.yaw, false);
  leaveDeck(tr);
  pl.grounded = false;
  const caught = op.caught;
  for (let i = 0; i < 9; i++) {
    if (i && !pl.grounded) tr.velocity(v, pl.platformVel);
    frame();
  }
  const start = tr.toLocal(v, pl.pos, new THREE.Vector3());
  if (!pl.grounded || tr.riding !== v || op.caught !== caught || Math.hypot(x - start.x, z - start.z) > 0.18)
    throw Error(`Missed drop on ${car} at ${x},${z}: ${start.toArray()}`);
  return { start, v, caught };
}

function escapePocket(r: Ride, car: number, x: number, z: number, heading: number, tap: boolean, deck: number) {
  const { g, pl, tr, op, frame, dt } = r;
  const { start, v, caught } = dropIn(r, car, x, z, deck);
  const local = new THREE.Vector3();
  const dx = Math.sin(heading * Math.PI / 4), dz = Math.cos(heading * Math.PI / 4);
  input.inject.move(-dx, dz);
  for (let i = 0; i < Math.round(3 / dt); i++) {
    g.cam.yaw = v.yaw;
    if (tap && i % Math.round(0.4 / dt) === 0) input.inject.tap('jump');
    frame();
    if (op.caught !== caught) break;
    if (!pl.grounded || !tr.riding) continue;
    tr.toLocal(v, pl.pos, local);
    const across = tap && !heading && v.model.kind === 'flatcar';
    const clear = across ? local.z > 3.82 : (local.x - start.x) * dx + (local.z - start.z) * dz > 1.2;
    if (tr.riding !== v || clear) return i + 1;
  }
  return 0;
}

// Both loads have the same seven footprints. The first three starts cover
// the approach. The others lie between cases, kegs, and the forward stack.
const freightGaps = [
  [-0.7, -4.3], [0, -4.35], [0.6, -4.25],
  [-0.85, -1.48], [-0.3, -1.78], [0.94, -1.22],
  [-0.08, 0.13], [-0.74, 0.75], [0.77, 1.4], [-0.62, 3.1],
] as const;

// Eight headings with and without Jump. Some face a wall or open air.
// Each pocket needs a way out. On freight, straight ahead with short
// taps must get right through the last stack, even from the far end.
it('escapes the pockets from caboose to engine in three seconds', async () => {
  const r = await ride(1 / 30);
  const failed: string[] = [];
  function check(car: number, x: number, z: number, deck = 0) {
    const where = `${car} at ${x},${z}`;
    const walk: number[] = [], jump: number[] = [];
    for (let h = 0; h < 8; h++) {
      walk.push(escapePocket(r, car, x, z, h, false, deck));
      jump.push(escapePocket(r, car, x, z, h, true, deck));
    }
    if (!walk.some(Boolean) || (!deck && !jump.some(Boolean))) failed.push(where);
    if (deck) {
      // The last platform has a wall ahead and no car behind. Up its
      // ladder is the way forward. A sideways shuffle alone won't do.
      const { v, caught } = dropIn(r, car, x, z, deck);
      r.tr.climb(v);
      for (let i = 0; i < 90 && !r.tr.riding; i++) r.frame();
      const at = r.tr.toLocal(v, r.pl.pos, new THREE.Vector3());
      if (r.op.caught !== caught || r.tr.riding !== v || at.y < v.model.decks[0]!.y - 0.1) failed.push(where + ' ladder');
    }
    if ((car === 3 || car === 6) && !jump[0]) failed.push(where + ' forward');
  }
  for (let car = 7; car >= 0; car--) {
    const m = r.tr.vehicles[car]!.model;
    if (m.kind === 'flatcar') {
      for (const [x, z] of freightGaps) check(car, x, z);
    } else {
      // Both sides of the cupola, unbroken roofs, and the ends of
      // every lower landing a fall between two cars can reach.
      for (const [i, d] of m.decks.entries()) {
        if (d.maxZ - d.minZ < 2) check(car, 0, (d.minZ + d.maxZ) / 2, i);
        else for (const z of [d.minZ + 0.65, d.maxZ - 0.65]) check(car, 0, z, i);
      }
    }
  }
  expect(failed).toEqual([]);
}, 180_000);

// A fall through a coupling may need the opening's catch. It only counts
// once the feet are back on a car and at least a body clear of the gap.
it('gets clear of all seven couplings within three seconds', async () => {
  const { g, pl, tr, op, frame, dt } = await ride(1 / 30);
  for (let car = 7; car >= 1; car--) {
    const v = tr.vehicles[car]!, deck = v.model.decks[0]!;
    const next = tr.vehicles[car - 1]!;
    const gap = (v.front + v.off - next.off + next.rear) / 2;
    let exits = 0;
    for (let h = 0; h < 8; h++) for (const tap of [false, true]) {
      input.inject.move(0, 0);
      for (let i = 0; i < 6; i++) frame();
      tr.jump(300);
      op.put(v, new THREE.Vector3(0, deck.y + 0.04, deck.maxZ - 0.72));
      const p = tr.toWorld(v, new THREE.Vector3(0, 4.6, gap), new THREE.Vector3());
      pl.teleport(p.x, p.y, p.z, v.yaw, false);
      pl.grounded = false;
      leaveDeck(tr);
      for (let i = 0; i < Math.round(3 / dt); i++) {
        if (i === 1) tr.velocity(v, pl.platformVel);
        if (i === 4) input.inject.move(-Math.sin(h * Math.PI / 4), Math.cos(h * Math.PI / 4));
        g.cam.yaw = v.yaw;
        if (tap && i >= 4 && (i - 4) % 12 === 0) input.inject.tap('jump');
        frame();
        if (pl.grounded && tr.riding && Math.abs(tr.toLocal(v, pl.pos, p).z - gap) > 0.7) {
          exits++;
          break;
        }
      }
    }
    expect(exits, NAMES[car]).toBeGreaterThan(0);
  }
}, 180_000);

/** Along the curve below the first butte, where the train turns fastest: 25 degrees a second. */
const BEND = 480;

/** On a crate, a keg or the cab, not on a deck or a roof: his body, 0.3 m about, rolls off an edge there and is over it for a blink. */
const onFreight = (v: Ride['tr']['vehicles'][number], l: THREE.Vector3): boolean =>
  (v.model.kind === 'flatcar' && l.y > v.model.decks[0]!.y + 0.2) || v.model.kind === 'loco';

/** How far under the boots the drawn car is, straight down (m): 9 with nothing drawn there. */
function paintUnder(v: Ride['tr']['vehicles'][number], l: THREE.Vector3): number {
  // (a boot may hang over an edge by its own length)
  let best = 9;
  const w = onFreight(v, l) ? 0.36 : 0.2;
  const round: [number, number][] = [[0, 0]];
  for (let k = 0; k < 16; k++) for (const u of [0.5, 0.75, 1]) round.push([Math.cos((k * Math.PI) / 8) * w * u, Math.sin((k * Math.PI) / 8) * w * u]);
  for (const [dx, dz] of round) {
    const ray = new THREE.Raycaster(new THREE.Vector3(l.x + dx, l.y + 0.3, l.z + dz), new THREE.Vector3(0, -1, 0), 0, 6);
    const h = ray.intersectObject(v.model.mesh, false)[0];
    if (h) best = Math.min(best, Math.abs(h.distance - 0.3));
  }
  return best;
}

// A newcomer stood in the air beside the cars in three rides of three: the solid roofs were flat lids, as wide as the
// car, and the drawn ones are pitched or end at a brass rail. The bend carried whoever ran straight on out over them.
describe('boots on a roof are on the roof one sees', () => {
  for (const hz of [60, 120]) {
    it(`round the bend at ${hz} frames a second, whichever way he goes`, async () => {
      const off: string[] = [];
      for (const car of [0, 1, 2, 3, 4, 6, 7]) {
        for (const way of hz > 60 ? [90, 270] : [0, 90, 180, 270]) {
          const r = await ride(1 / hz);
          const { g, pl, tr, op } = r;
          const v = tr.vehicles[car]!;
          const l = new THREE.Vector3();
          tr.jump(BEND);
          op.put(v, new THREE.Vector3(0, v.model.decks[0]!.y + 0.04, v.model.kind === 'caboose' ? -2.4 : 0));
          pl.vel.set(0, 0, 0);
          let worst = 0;
          let at = '';
          let stood = 0;
          for (let t = 0; t < 3.5; t += r.dt) {
            g.cam.yaw = v.yaw + (way * Math.PI) / 180;
            input.inject.move(0, t > 0.1 && t < 2.5 ? 1 : 0);
            r.frame();
            const on = tr.riding;
            stood = on && pl.grounded && pl.mode === 'move' ? stood + r.dt : 0;
            // (a boot lands before it stands)
            if (!on || stood < 0.15) continue;
            tr.toLocal(on, pl.pos, l);
            const d = paintUnder(on, l);
            if (d > worst && d > (onFreight(on, l) ? 0.5 : 0.2)) {
              worst = d;
              at = `${on.model.kind} ${l.x.toFixed(2)}, ${l.y.toFixed(2)}, ${l.z.toFixed(2)}`;
            }
          }
          if (worst) off.push(`${NAMES[car]}, ${way} degrees: ${worst.toFixed(2)} m over the paint at ${at}`);
        }
      }
      expect(off).toEqual([]);
    }, 600_000);
  }

  // The side rail took any step without a floor for a slip over the side, and set him back at the height he had: off a
  // crate he hung half a metre over the deck in a jumper's pose, for as long as he liked.
  for (const hz of [60, 120]) {
    it(`a step down on the same car comes down, at ${hz} frames a second`, async () => {
      const off: string[] = [];
      for (const [car, x, y, z, way] of [[3, -1, 1.84, 2, 90], [3, 0, 1.84, 2, 90], [3, 0.5, 1.73, -2, 0], [2, 0, 4.12, 0, 90], [2, 0, 4.12, 0, 270], [5, 0, 4.12, 5, 90], [4, 0, 4.1, 0, 90]] as const) {
        const r = await ride(1 / hz);
        const { g, pl, tr } = r;
        const v = tr.vehicles[car]!;
        const l = new THREE.Vector3();
        tr.seat(v, new THREE.Vector3(x, y, z), BEND, RUN);
        let up = 0;
        let worst = 0;
        for (let t = 0; t < 2.5; t += r.dt) {
          g.cam.yaw = v.yaw + (way * Math.PI) / 180;
          input.inject.move(0, t < 1.8 ? 1 : 0);
          r.frame();
          // (held up by the rail: no fall, and nothing under the boots)
          up = tr.riding && pl.vel.y === 0 && paintUnder(tr.riding, tr.toLocal(tr.riding, pl.pos, l)) > 0.06 ? up + r.dt : 0;
          worst = Math.max(worst, up);
        }
        if (worst > 0.1 || tr.riding !== v) off.push(`${NAMES[car]} ${x}, ${y}, ${z}, ${way} degrees: ${worst.toFixed(2)} s in the air, now on ${tr.riding?.model.kind} at ${l.toArray().map((n) => n.toFixed(2))}`);
        input.inject.move(0, 0);
      }
      expect(off).toEqual([]);
    }, 600_000);
  }

  // (seen in the opening: W held after the climb from the flat car, off the far side of the boxcar's roof and on in the air)
  for (const hz of [60, 120]) {
    it(`nobody gets further out than a foot over the drawn edge, on both sides of all eight cars, at ${hz} frames a second`, async () => {
      const off: string[] = [];
      let climbed = 0;
      for (const car of [0, 1, 2, 3, 4, 5, 6, 7]) {
        for (const side of [90, 270]) {
          for (const climbs of car === 2 || car === 5 ? [false, true] : [false]) {
            const r = await ride(1 / hz);
            const { g, pl, tr, op } = r;
            const v = tr.vehicles[car]!;
            const from = tr.vehicles[car + 1]!;
            const l = new THREE.Vector3();
            const w = new THREE.Vector3();
            const deck = v.model.decks[0]!;
            tr.jump(BEND);
            if (climbs) op.put(from, new THREE.Vector3(0, from.model.decks[0]!.y + 0.04, from.model.decks[0]!.maxZ - 0.3));
            else op.put(v, new THREE.Vector3(0, deck.y + 0.04, (deck.minZ + deck.maxZ) / 2));
            pl.vel.set(0, 0, 0);
            let up = false;
            let left = climbs ? 6 : 3;
            for (let t = 0; t < left; t += r.dt) {
              if (climbs && !up && t > 0.15 && tr.riding === from && pl.mode === 'move' && pl.grounded) tr.climb(v);
              if (!up && t > 0.3 && tr.riding === v && pl.grounded && pl.pos.y > v.pos.y + deck.y - 0.5) (up = true), (climbed += Number(climbs)), (left = t + 3);
              // (W held from the climb on, as the player holds it)
              g.cam.yaw = v.yaw + (up ? (side * Math.PI) / 180 : 0);
              input.inject.move(0, up ? 1 : 0);
              r.frame();
              if (!up) continue;
              tr.toLocal(v, pl.pos, l);
              const out = Math.max(l.x - deck.maxX, deck.minX - l.x);
              // (the paint itself, and not only the deck's own numbers: a foot is 0.3 m)
              let near = 9;
              for (let x = l.x - 0.3; x <= l.x + 0.31; x += 0.1) {
                const h = new THREE.Raycaster(new THREE.Vector3(x, l.y + 0.5, l.z), new THREE.Vector3(0, -1, 0), 0, 1.2).intersectObject(v.model.mesh, false)[0];
                if (h) near = Math.min(near, Math.abs(x - l.x));
              }
              if (tr.riding !== v || out > 0.3 || near > 0.301) {
                off.push(`${NAMES[car]}, ${side} degrees${climbs ? ', climbed' : ''}: ${out.toFixed(2)} m out, on ${tr.riding?.model.kind} at ${tr.toLocal(v, pl.pos, w).toArray().map((n) => n.toFixed(2))} after ${t.toFixed(2)} s`);
                break;
              }
            }
            if (!up) off.push(`${NAMES[car]}: never stood on it`);
            input.inject.move(0, 0);
          }
        }
      }
      expect(off).toEqual([]);
      expect(climbed).toBe(4);
    }, 600_000);
  }
});
