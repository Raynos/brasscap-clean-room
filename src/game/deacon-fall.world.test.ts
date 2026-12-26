// Down the well after the Deacon, in the world as built: the ring at the top is
// solid right through, and the first way in left the drifter standing on it.
// Needs the bake (npm run bake); skipped without it, like the other world tests.
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { RAPIER } from '../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../world/headless.node';
import { MISSION, OCULUS, room, stairPath } from '../world/mission';
import { arena } from './arena.node';
import { DeaconFall, FALL } from './deacon-fall';
import { WALL, WALL_LENS } from './deacon-last';
import type { Game } from './game';
import { DEACON_BELOW } from './mobs/shouts';
import { Player } from './player';

const DT = 1 / 60;

describe.skipIf(!hasBake())('the way down the well', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    // (the arena's page first: the world puts one of its own there that has no plates)
    await arena({ level: 7 });
    w = await headlessWorld();
  }, 900_000);
  afterEach(() => input.inject.move(0, 0));

  it('he stands up on the broken wall, all of him in the picture, and the bell behind him as it falls', () => {
    const top = MISSION.top;
    w.physics.step();
    const y = w.physics.groundY(WALL.x, top + 3.2, WALL.z, 4);
    expect(y).toBeGreaterThan(top + 1);
    const eye = new THREE.Vector3(WALL_LENS.x, top + WALL_LENS.up, WALL_LENS.z);
    const sees = (x: number, up: number, z: number): boolean => {
      const d = new THREE.Vector3(x, up, z).sub(eye);
      const n = d.length();
      return !(w.physics.sphereCast(eye, d.normalize(), 0.05, n) < n - 0.1);
    };
    for (const up of [0.3, 1, 1.8]) expect(sees(WALL.x, y + up, WALL.z), `${up} m up him`).toBe(true);
    for (const [x, up, z] of [[106.2, 15.6, 223.4], [106.2, 11, 223.6], [106.2, 6, 223.7]] as const) expect(sees(x, top + up, z), `the bell ${up} m up`).toBe(true);
    // (and near enough one behind the other for a phone held upright)
    const way = (x: number, z: number): number => Math.atan2(x - eye.x, eye.z - z);
    expect(Math.abs(way(106.2, 223.5) - way(WALL.x, WALL.z))).toBeLessThan(0.5);
  });

  it('can be seen and shot from anywhere in his church, all through it, and tells who stays outside where the door is', async () => {
    const top = MISSION.top;
    const a = await arena({ level: 7, physics: w.physics, heightAt: w.heightAt });
    w.physics.ensureTerrain({ x: 92, y: top, z: 219 });
    const m = a.mobs.spawn('boss_deacon', 96.8, top, 219.2, -Math.PI / 2, { camp: 'mission', level: 7, rare: false })!;
    m.setAggro(true);
    const eye = new THREE.Vector3();
    const chest = new THREE.Vector3();
    for (const [x, z] of [[87.5, 219.4], [89, 217.2], [91, 221.4], [94.5, 219], [97.5, 221.5]] as const) {
      a.player.teleport(x, top + 0.05, z, Math.PI / 2);
      let n = 0;
      let seen = 0;
      a.run(20, () => {
        a.state.save.hp = a.state.maxHp;
        m.hp = m.maxHp;
        const p = a.player.pos;
        if (Math.hypot(p.x - x, p.z - z) > 1) a.player.teleport(x, top + 0.05, z, Math.PI / 2);
        n++;
        if (w.physics.lineOfSight(eye.set(p.x, p.y + 1.35, p.z), chest.set(m.wpos.x, m.wpos.y + 1.1, m.wpos.z))) seen++;
      });
      expect(seen / n, `from ${x}, ${z}: he is at ${m.wpos.x.toFixed(1)}, ${m.wpos.z.toFixed(1)}`).toBeGreaterThan(0.9);
    }
    const told: (string | null)[] = [];
    const off = bus.on('task', (e) => void (e.by === 'deacon-door' && told.push(e.text)));
    a.g.rpg.interact = { add() {} };
    a.g.rpg.quests = { past: () => false };
    a.g.world = { dresser: { hinges: { show() {} } } };
    const fall = new DeaconFall(a.game, { stop() {} }, false);
    a.player.teleport(92, top + 0.05, 211.5, 0);
    a.run(4, () => fall.update(DT));
    expect(told.at(-1)).toMatch(/west door/);
    a.player.teleport(88, top + 0.05, 219.4, 0);
    a.run(1, () => fall.update(DT));
    expect(told.at(-1)).toBe(null);
    off();
    a.mobs.despawn(m);
  }, 200_000);

  for (const [x, z] of [[92, 240.6], [89.4, 243.4], [94.4, 244.6]] as const) {
    it(`goes from the garth at ${x}, ${z} to the stones of the Cistern`, () => {
      const pl = new Player(w.physics, new THREE.Scene());
      const m = { def: { id: 'boss_deacon' }, spawnId: 'mission.deacon', mem: { below: 1 } as Record<string, number>, aggro: true, dead: false, hp: 10, maxHp: 40, time: 0, wpos: new THREE.Vector3(97, 325, 243) };
      let down: { enabled?: () => boolean; use: () => void } | undefined;
      const said: string[] = [];
      const g = {
        player: pl,
        physics: w.physics,
        world: { dresser: { hinges: { show() {} } } },
        cam: { yaw: 0 },
        state: { getFlag: () => 0 },
        mobs: { list: [m], markAt: new Map(), bark: (_: unknown, line: string) => void said.push(line) },
        rpg: { interact: { add: (i: typeof down) => void (down = i) }, quests: { past: () => false } },
      };
      const fall = new DeaconFall(g as unknown as Game, { stop() {} });
      fall.state = 'below';
      (fall as unknown as { show(on: boolean): void }).show(true); // the bell is in the pool, and solid
      pl.teleport(x, MISSION.top + 0.1, z);
      const run = (secs: number, done?: () => boolean): number => {
        let t = 0;
        for (; t < secs && !done?.(); t += DT) {
          m.time += DT;
          input.beginFrame(DT);
          pl.update(DT, 0);
          fall.update(DT);
          w.physics.step();
          input.endFrame();
        }
        return t;
      };
      run(0.5);
      expect(down!.enabled!()).toBe(true);
      down!.use();
      expect(run(5, () => m.mem.met === 1)).toBeLessThan(2 + FALL.stands);
      expect(said).toEqual([DEACON_BELOW]);
      // on the stones or the ring of the pool, clear of the bell
      const floor = room('cistern').floorY;
      expect(pl.grounded).toBe(true);
      expect(pl.pos.y).toBeGreaterThan(floor - 0.1);
      expect(pl.pos.y).toBeLessThan(floor + 0.8);
      const off = Math.hypot(pl.pos.x - OCULUS.x, pl.pos.z - OCULUS.z);
      expect(off, "clear of the bell").toBeGreaterThan(1.7);
      expect(off, "and of the rock").toBeLessThan(4.6);
      expect(down!.enabled!()).toBe(false);
      // (the bell does not stand between them and him: how far the line to where he waits passes from its middle)
      const [hx, hz] = [97.3 - pl.pos.x, OCULUS.z - pl.pos.z];
      const past = Math.abs((OCULUS.x - pl.pos.x) * hz - (OCULUS.z - pl.pos.z) * hx) / Math.hypot(hx, hz);
      expect(past, 'he is seen').toBeGreaterThan(1.3);
      // and back up on foot: west out of the Cistern, and the last of the stair, and in at the church door
      const path = stairPath();
      const way = path.pts.filter((p) => p[1] > floor + 0.3).map(([px, , pz]) => [px, pz] as const);
      way.unshift([88.4, 246.6]);
      way.push([83.2, 219.2], [89, 219.2]);
      for (const [wx, wz] of way) {
        const near = (): boolean => Math.hypot(wx - pl.pos.x, wz - pl.pos.z) < 0.7;
        run(6, () => {
          const [dx, dz] = [wx - pl.pos.x, wz - pl.pos.z];
          const k = Math.hypot(dx, dz) || 1;
          input.inject.move(-dx / k, dz / k);
          return near();
        });
        expect(near(), `stuck at ${pl.pos.toArray().map((v) => v.toFixed(1))} on the way to ${wx.toFixed(1)}, ${wz.toFixed(1)}`).toBe(true);
      }
      expect(pl.pos.y).toBeGreaterThan(MISSION.top - 0.2);
      expect(down!.enabled!(), 'and down again, while he is still there').toBe(true);
    });
  }
});
