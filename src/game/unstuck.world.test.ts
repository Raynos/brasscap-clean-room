// Never stuck, in the world as built (docs/SAVES.md): the baked rock, every
// static solid buildWorld places, and the lifts and the mission door as Rides
// and Mission build them (ride-solids.ts), with the real drifter and the real
// unstuck facility. The adversarial review's probes (2026-12-08), kept:
//   - a save made on a lift cage reloaded inside the landing block (5 of 5
//     bottom stops), because the spot was checked before the lifts were built;
//   - Unstuck next to the locked mission door crossed it (3 of 60 presses);
//   - feet sunk 0.05-0.28 m into a crate's top were held (11-12 of 35).
// Needs the bake (npm run bake); skipped without it, like the other world tests.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { input } from '../input';
import { buried, checkSpot, nearestOpen, placeLoaded, type GroundProbe } from '../physics/open-ground';
import { QUERY_WORLD_ONLY, RAPIER, type Physics } from '../physics/physics';
import { ON_FOOT, ON_HORSE, WAY_ON, wayOn } from '../physics/way-on';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import type { Game } from './game';
import { Player } from './player';
import { BLOCK_H, BLOCK_HW, buildRideSolids, inShaft, LIFTS, MISSION_DOOR, syncLiftSolids } from './ride-solids';
import { HOUSES, LADDERS } from '../world/houses';
import { POSTS, travelSpotAt } from './rpg/posts';
import { Unstuck } from './unstuck';

const DT = 1 / 60;
const down = new THREE.Vector3(0, -1, 0);
const _o = new THREE.Vector3();

let w: HeadlessWorld;
let ph: Physics;
let probe: GroundProbe;
let pl: Player;
let u: Unstuck;
const POST = { x: 250, y: 0, z: 8, yaw: 0, post: { x: 250, z: 9 } };

function run(seconds: number): void {
  for (let t = 0; t < seconds; t += DT) {
    input.beginFrame(DT);
    pl.update(DT, 0);
    u.update(DT);
    ph.step();
    input.endFrame();
  }
}

/** A fresh watch on the one drifter (the world is costly to build: one for the file). */
function fresh(): void {
  u = new Unstuck({ physics: ph, terrain: { heightAt: w.heightAt }, player: pl, state: { dead: false, save: { discovered: [], quests: {} } }, cam: { yaw: 0, arrive() {}, director: { cutTo() {} } } } as unknown as Game);
  u.posts = () => POST;
  pl.mode = 'move';
}

const groundAt = (x: number, z: number, top: number) => {
  ph.ensureTerrain({ x, y: top, z });
  return ph.raycast(_o.set(x, top, z), down, 8, QUERY_WORLD_ONLY)?.point.y ?? NaN;
};

describe.skipIf(!hasBake())('never stuck in the world as built', () => {
  let solids: ReturnType<typeof buildRideSolids>;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
    ph = w.physics;
    probe = { physics: ph, heightAt: w.heightAt };
    POST.y = w.heightAt(250, 8);
    // as Game.boot: the world, then the systems with solids (every cage at its start stop, the door shut)
    solids = buildRideSolids(ph.world);
    ph.step();
    pl = new Player(ph, new THREE.Scene());
    fresh();
  }, 900_000);
  afterEach(() => input.inject.move(0, 0));

  describe('the load order', () => {
    it('Game.boot places the saved spot after the lifts and the mission door are built', () => {
      const boot = readFileSync(join(import.meta.dirname, 'game.ts'), 'utf8');
      const placed = boot.indexOf('g.rpg.placeSaved()');
      expect(placed).toBeGreaterThan(0);
      expect(boot.indexOf('new Rides(g)')).toBeLessThan(placed);
      expect(boot.indexOf('new Mission(g)')).toBeLessThan(placed);
      // and the RPG layer no longer places it as it is built (before them)
      const rpg = readFileSync(join(import.meta.dirname, 'rpg/rpg.ts'), 'utf8');
      const from = rpg.indexOf('  placeSaved(): void {'), to = rpg.indexOf('\n  }\n', from);
      const at = [...rpg.matchAll(/placeLoaded\(/g)].map((m) => m.index);
      expect(at.length).toBeGreaterThan(0);
      for (const i of at) expect(i > from && i < to).toBe(true);
    });
  });

  describe('lift cages', () => {
    it('a spot on a cage floor, at any stop, is never open ground: never safe, never saved, never loaded', () => {
      for (const L of LIFTS) {
        for (let i = 0; i < L.stops.length; i++) {
          const sy = L.stops[i]!;
          for (const [dx, dz] of [[0, 0], [0.3, 0.3], [-0.8, 0.8], [0.9, -0.9]] as const) {
            const c = checkSpot(probe, L.x + dx, sy, L.z + dz);
            expect(c.ok, `${L.id} stop ${i} (${dx}, ${dz})`).toBe(false);
          }
        }
      }
    });

    it('a save written riding a cage (an old build: the spot on its floor at the bottom) loads outside the shaft, on open ground', () => {
      for (const L of LIFTS) {
        const sy = L.stops[0]!;
        const p = placeLoaded(probe, [L.x + 0.3, sy, L.z + 0.3]);
        expect(p.how, L.id).not.toBe('saved');
        if (!p.at) continue; // (the post)
        expect(inShaft(p.at.x, p.at.z), L.id).toBeNull();
        expect(buried(ph, p.at.x, p.at.y, p.at.z), L.id).toBe(false);
        // not on top of the landing block either
        const onBlock = Math.abs(p.at.x - L.x) < BLOCK_HW && Math.abs(p.at.z - L.z) < BLOCK_HW && Math.abs(p.at.y - (sy + BLOCK_H)) < 0.3;
        expect(onBlock, L.id).toBe(false);
      }
    });

    it('riding a cage, the last safe spot is never the cage floor, and the save never holds a spot in the shaft', () => {
      // each cage stood at its bottom stop (the start is the top): the drifter walks round on its floor
      for (const [li, L] of LIFTS.entries()) {
        syncLiftSolids(solids.lifts[li]!, L, -1);
        solids.lifts[li]!.body.setTranslation({ x: L.x, y: L.stops[0]!, z: L.z }, true);
        syncLiftSolids(solids.lifts[li]!, L, 0);
        ph.step();
        fresh();
        pl.teleport(L.x + 0.3, L.stops[0]! + 0.02, L.z + 0.3, 0, false);
        for (const [mx, my] of [[0, 0.6], [0.6, 0], [0, -0.6], [-0.6, 0]] as const) {
          input.inject.move(mx, my);
          run(0.5);
        }
        input.inject.move(0, 0);
        run(0.5);
        const s = u.safe.get();
        const pend = u.safe.pending();
        if (s) expect(inShaft(s.x, s.z), L.id).toBeNull();
        if (pend) expect(inShaft(pend.x, pend.z), L.id).toBeNull();
        const [x, , z] = u.spotToSave();
        expect(inShaft(x, z), L.id).toBeNull();
        expect(u.last, L.id).toBeNull(); // standing in a cage is not stuck
        // back to its start
        solids.lifts[li]!.body.setTranslation({ x: L.x, y: L.stops[L.start]!, z: L.z }, true);
        syncLiftSolids(solids.lifts[li]!, L, L.start);
        ph.step();
      }
    });

    it('every cage, at every stop: stepping off through the open side ends on open ground, never rescued', () => {
      for (const [li, L] of LIFTS.entries()) {
        const S = solids.lifts[li]!;
        for (let i = 0; i < L.stops.length; i++) {
          const sy = L.stops[i]!;
          S.body.setTranslation({ x: L.x, y: sy, z: L.z }, true);
          syncLiftSolids(S, L, i);
          ph.step();
          const side = L.sides[i] || 1;
          fresh();
          pl.teleport(L.x, sy + 0.02, L.z, 0, false);
          // (stick +y walks +z at camera yaw 0)
          input.inject.move(0, side);
          run(2.5);
          input.inject.move(0, 0);
          run(0.3);
          const at = `${L.id} stop ${i}`;
          expect(u.last, at).toBeNull();
          expect(inShaft(pl.pos.x, pl.pos.z), at).toBeNull();
          const c = checkSpot(probe, pl.pos.x, pl.pos.y, pl.pos.z);
          expect(c.ok, `${at}: ${JSON.stringify(c)} at ${pl.pos.toArray().map((n) => n.toFixed(2))}`).toBe(true);
        }
        S.body.setTranslation({ x: L.x, y: L.stops[L.start]!, z: L.z }, true);
        syncLiftSolids(S, L, L.start);
        ph.step();
      }
    });
  });

  describe('the mission door, shut', () => {
    const D = MISSION_DOOR;

    it('Unstuck beside it never crosses it (the review: 3 of 60 presses did)', () => {
      let crossed = 0;
      let n = 0;
      for (const side of [1, -1]) {
        for (let dx = 0.35; dx <= 1.6; dx += 0.25) {
          for (let dz = -1.0; dz <= 1.0; dz += 0.5) {
            const x = D.x + side * dx;
            const z = D.z + dz;
            const gy = groundAt(x, z, D.y + 1.5);
            if (!Number.isFinite(gy) || !checkSpot(probe, x, gy, z).ok) continue;
            fresh();
            pl.teleport(x, gy + 0.02, z, 0, false);
            u.press(1000 + n * 100);
            n++;
            if (Math.sign(pl.pos.x - D.x) !== side) crossed++;
          }
        }
      }
      expect(n).toBeGreaterThan(40);
      expect(crossed).toBe(0);
    });

    it('a rescue beside it (wedged, trapped) never crosses it either', () => {
      for (const side of [1, -1]) {
        for (const dz of [-0.8, 0, 0.8]) {
          const x = D.x + side * 0.45;
          const z = D.z + dz;
          const gy = groundAt(x, z, D.y + 1.5);
          for (const kind of ['wedged', 'trapped', 'crease'] as const) {
            fresh();
            pl.teleport(x, gy + 0.02, z, 0, false);
            expect(u.rescue(kind), `${side} ${dz} ${kind}`).toBe('nearby');
            expect(Math.sign(pl.pos.x - D.x), `${side} ${dz} ${kind}`).toBe(side);
          }
        }
      }
    });

    it('a saved spot in the doorway (written with the door open) loads clear of the bar', () => {
      const p = placeLoaded(probe, [D.x, D.y + 0.05, D.z]);
      expect(p.how).not.toBe('saved');
      if (p.at) expect(buried(ph, p.at.x, p.at.y, p.at.z)).toBe(false);
    });
  });

  describe('feet sunk into a crate top, the chest clear (the review: 11-12 of 35 held 4 s)', () => {
    it('every one is freed onto open ground, pushed or not', () => {
      const props: { x: number; z: number; top: number }[] = [];
      ph.world.forEachCollider((c) => {
        if (c.shapeType() !== RAPIER.ShapeType.Cuboid || ph.terrainHandles.has(c.handle)) return;
        const b = c.parent();
        if (b && !b.isFixed()) return;
        if (((c.collisionGroups() >>> 16) & 1) === 0) return;
        const r = c.rotation();
        if (Math.abs(r.x) > 0.02 || Math.abs(r.z) > 0.02) return;
        const e = c.halfExtents() as { x: number; y: number; z: number } | null;
        if (!e || e.x < 0.6 || e.z < 0.6 || e.y < 0.25) return;
        if (!c.isEnabled()) return;
        const t = c.translation();
        props.push({ x: t.x, z: t.z, top: t.y + e.y });
      });
      const sample = props.filter((_, i) => i % Math.max(1, Math.floor(props.length / 40)) === 0).slice(0, 40);
      const held: string[] = [];
      let tried = 0;
      for (const d of [0.05, 0.1, 0.2, 0.27]) {
        for (const p of sample) {
          if (!checkSpot(probe, p.x, p.top, p.z).ok) continue;
          tried++;
          fresh();
          pl.placeUnchecked(p.x, p.top - d, p.z);
          const sx = pl.pos.x;
          const sz = pl.pos.z;
          let moved = 0;
          for (const [mx, my] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
            input.inject.move(mx, my);
            run(0.7);
            moved = Math.max(moved, Math.hypot(pl.pos.x - sx, pl.pos.z - sz));
            if (u.last) break;
          }
          input.inject.move(0, 0);
          // held: nothing freed him and he went nowhere, or he is still in the crate
          if (!u.last && moved < 0.2) held.push(`sunk ${d} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
          else if (buried(ph, pl.pos.x, pl.pos.y, pl.pos.z)) held.push(`sunk ${d} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)}): still in a solid`);
        }
      }
      expect(tried).toBeGreaterThan(100);
      expect(held).toEqual([]);
    }, 900_000);
  });

  describe('the designed spots, at the exact height they teleport to', () => {
    it('every ladder: off at the top and at the bottom (the climb ends there) onto open ground, as placed', () => {
      const bad: string[] = [];
      for (const l of LADDERS) {
        for (const [end, [x, y, z]] of [['top', l.top], ['bottom', l.bottom]] as const) {
          fresh();
          pl.teleport(x, y + 1, z, 0, false);
          pl.mode = 'ride';
          run(DT);
          pl.placeUnchecked(x, y, z);
          pl.mode = 'move'; // (ladders.ts release: the ride ends where the climb put him)
          u.update(DT);
          const c = checkSpot(probe, x, y, z);
          if (!c.ok || Math.abs(c.y - y) > 0.3) bad.push(`${l.id} ${end}: ${JSON.stringify(c)}`);
          if (Math.hypot(pl.pos.x - x, pl.pos.y - y, pl.pos.z - z) > 0.3) bad.push(`${l.id} ${end}: moved off it`);
        }
      }
      expect(bad).toEqual([]);
      expect(LADDERS.length).toBeGreaterThan(0);
    });


    it('every hitching post a ride, a waking or a death sets him at (y + 0.5, then the settle): open ground, and he walks off', () => {
      const bad: string[] = [];
      for (const p of POSTS) {
        const s = travelSpotAt(p.id, w.heightAt)!;
        fresh();
        // rpg.travel, combat's waking and Unstuck.toPost all do exactly this
        pl.teleport(s.x, s.y + 0.5, s.z, s.yaw);
        const c = checkSpot(probe, pl.pos.x, pl.pos.y, pl.pos.z);
        if (!c.ok || Math.abs(c.y - pl.pos.y) > 0.3) bad.push(`${p.id}: ${JSON.stringify(c)} at ${pl.pos.toArray().map((n) => n.toFixed(2))}`);
        const at = pl.pos.clone();
        let best = 0;
        for (const [mx, my] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
          pl.teleport(at.x, at.y, at.z, s.yaw, false);
          input.inject.move(mx, my);
          run(0.8);
          best = Math.max(best, Math.hypot(pl.pos.x - at.x, pl.pos.z - at.z));
        }
        input.inject.move(0, 0);
        if (best < 1) bad.push(`${p.id}: walks ${best.toFixed(2)} m at best`);
        if (u.last) bad.push(`${p.id}: rescued (${JSON.stringify(u.last)})`);
      }
      expect(bad).toEqual([]);
    });
  });

  // Story's bot: a ledge under the Needles one press left him on, and a pocket the mare rode down into and stood in for
  // minutes.
  describe('ground that goes nowhere', () => {
    const LEDGE = { x: 382, y: 217, z: 87 };
    const POCKET = { x: 391, y: 240, z: 301 };
    const open = (at: { x: number; y: number; z: number }) => {
      ph.ensureTerrain(at, WAY_ON.away + 6);
      ph.step();
      return nearestOpen(probe, at.x, at.y, at.z, 4)!;
    };

    it('one press ends where there is a way on: from the long ledge at (382, 217, 87) the ground over it, from the pocket the post; on Main Street it stays by him', () => {
      for (const [x, y, z, goes] of [[382, LEDGE.y, 87, 'nearby'], [376, LEDGE.y, 86, 'nearby'], [388, LEDGE.y, 86, 'nearby'], [POCKET.x, POCKET.y, POCKET.z, 'post']] as const) {
        const from = open({ x, y, z });
        fresh();
        pl.teleport(from.x, from.y + 0.02, from.z, 0, false);
        // (the ground it used to take: more of the same ledge)
        const near = u.nearest(from, 1)!;
        expect(wayOn(probe, near, ON_FOOT), `beside ${x}, ${z}`).toBe(false);
        expect(u.press(5000 + x * 100), `${x}, ${z}`).toBe(goes);
        const now = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z };
        expect(wayOn(probe, now, ON_FOOT), `${x}, ${z} to ${pl.pos.toArray()}`).toBe(true);
      }
      const street = open({ x: 228, y: w.heightAt(228, 84), z: 84 });
      fresh();
      pl.teleport(street.x, street.y + 0.02, street.z, 0, false);
      expect(u.press(90_000), 'the street').toBe('nearby');
      expect(Math.hypot(pl.pos.x - street.x, pl.pos.z - street.z)).toBeLessThan(6);
    });

    it('one press on a deck of the cliff walk leaves him on that deck: its ladders are the way on', () => {
      const { x0, x1, z0, z1, ys } = HOUSES.walk;
      for (const y of ys) {
        const from = open({ x: (x0 + x1) / 2, y, z: 286.4 });
        expect(Math.abs(from.y - y), `a place to stand on the deck at ${y}`).toBeLessThan(0.3);
        fresh();
        pl.teleport(from.x, from.y + 0.02, from.z, 0, false);
        expect(u.press(200_000 + y * 100), `the deck at ${y}`).toBe('nearby');
        const { x, y: py, z } = pl.pos;
        // (or up on what stands there: on the cookhouse's deck it is the dinner table, 0.8 m, one step from the boards)
        expect(py - y > -0.3 && py - y < 1 && x > x0 && x < x1 && z > z0 && z < z1, `the deck at ${y}, to ${pl.pos.toArray()}`).toBe(true);
      }
    });

    it('a rider pushing about the pocket at (391, 240, 301) is let out by himself; one pushing on open range is not', () => {
      const ride = (from: { x: number; y: number; z: number }) => {
        fresh();
        pl.teleport(from.x, from.y + 0.02, from.z, 0, false);
        const pos = new THREE.Vector3(from.x, from.y, from.z);
        const horse = { mounted: true, pos, setDown: (x: number, y: number, z: number) => pos.set(x, y, z) };
        (u as unknown as { g: { horse: typeof horse } }).g.horse = horse;
        pl.mode = 'ride';
        input.inject.move(0, 1);
        for (let t = 0; t < 4 && !u.last; t += DT) {
          input.beginFrame(DT);
          u.update(DT);
          input.endFrame();
        }
        return { last: u.last, pos };
      };
      const p = ride(open(POCKET));
      expect(p.last?.kind).toBe('trapped');
      const at = p.last!.how === 'post' ? pl.pos : p.pos;
      expect(wayOn(probe, { x: at.x, y: at.y, z: at.z }, ON_HORSE), `${p.last!.how} ${at.toArray()}`).toBe(true);
      expect(ride(open({ x: 430, y: w.heightAt(430, 250), z: 250 })).last).toBeNull();
    });
  });
});
