// The mare as runs.node.ts drives her: the real Horse with the real Player in
// the saddle, in a game cut down to what she reads. `ride` false leaves the
// drifter out of the way (a prompt's test).
import * as THREE from 'three';
import { input } from '../input';
import { GROUPS_PLAYER, RAPIER, type Physics } from '../physics/physics';
import { Stride, type StrideAsk, type VaultPath } from '../physics/stride';
import type { Game } from './game';
import { Horse } from './horse';
import { HORSE } from './horse-logic';
import { Player } from './player';
import type { Runner } from './runs.node';
import { vaultTime, vaultX, vaultY } from './stride-logic';

export function mareGame(ph: Physics, heightAt: (x: number, z: number) => number, pl = new Player(ph, new THREE.Scene())): Game {
  const nop = () => {};
  const g = {
    physics: ph,
    player: pl,
    terrain: { heightAt },
    gfx: { scene: new THREE.Scene() },
    cam: { yaw: 0, pitch: 0, boom: 4.3, fpTarget: 0, fovPunch: 0, shake: nop, land: nop, director: { ask: nop, drop: nop, follow: nop } },
    vfx: { dust: nop, impact: nop, ring: nop },
    sound: { cue: nop, hoof: nop },
    hud: { cooldown: nop },
    train: { riding: null, driving: false, vehicles: [] },
    mobs: { inCombat: 0, list: [] },
    rpg: { interact: { add: () => nop } },
    state: { dead: false, getFlag: (k: string) => (k === 'has_horse' ? 1 : 0), save: { flags: {} } },
    time: 0,
  };
  return g as unknown as Game;
}

export function mareRunner(ph: Physics, heightAt: (x: number, z: number) => number): Runner & { horse: Horse; game: Game } {
  const g = mareGame(ph, heightAt);
  const horse = new Horse(g);
  const pl = g.player;
  const h = horse as unknown as { warp(x: number, y: number, z: number, yaw: number): void; sit(): void; state: string };
  const frame = (dt: number, yaw: number, go: boolean) => {
    g.cam.yaw = yaw;
    input.inject.move(0, go ? 1 : 0);
    input.beginFrame(dt);
    pl.update(dt, yaw);
    horse.update(dt);
    ph.step();
    input.endFrame();
    g.time += dt;
  };
  return {
    horse,
    game: g,
    radius: 0.5,
    height: 2.1,
    speed: HORSE.canter,
    pos: horse.pos,
    place(x, y, z, yaw) {
      if (horse.mounted) horse.leapFrom();
      pl.mode = 'move';
      // (as placeNear sets her down: on the ground under open sky, not on a roof over the post)
      pl.teleport(x, y + 0.5, z, yaw);
      h.warp(pl.pos.x, pl.pos.y + 0.1, pl.pos.z, yaw);
      h.sit();
      for (let i = 0; i < 20; i++) frame(1 / 60, yaw, false);
      return horse.mounted && horse.grounded && Math.hypot(horse.pos.x - x, horse.pos.z - z) < 1.5;
    },
    frame,
    leave() {
      if (horse.mounted) horse.leapFrom();
      pl.teleport(0, -900, 0, 0);
      h.warp(0, -900, 0, 0);
      ph.step();
    },
  };
}

/**
 * A body the mare's size, getting along through physics/stride.ts and nothing
 * else: what she will do once horse.ts calls it. Low things she jumps are
 * crossed along the same path the drifter's vault takes.
 */
export function mareBody(ph: Physics): Runner & { jumps: number } {
  const RADIUS = 0.5;
  const HALF = 0.55;
  const w = ph.world;
  const rb = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  const collider = w.createCollider(RAPIER.ColliderDesc.capsule(HALF, RADIUS).setCollisionGroups(GROUPS_PLAYER), rb);
  const c = w.createCharacterController(0.03);
  c.setUp({ x: 0, y: 1, z: 0 });
  c.setMaxSlopeClimbAngle((44 * Math.PI) / 180);
  c.setMinSlopeSlideAngle((40 * Math.PI) / 180);
  c.enableAutostep(0.5, 0.25, false);
  c.enableSnapToGround(0.5);
  const stride = new Stride(ph, { ctrl: c, collider, radius: RADIUS, half: HALF, centre: HALF + RADIUS, stepUp: 0.5, over: 1.25 });
  const pos = new THREE.Vector3();
  const ask: StrideAsk = { dt: 0, groups: GROUPS_PLAYER, push: false, vaultAfter: 1 };
  let v: VaultPath | null = null;
  let t = 0;
  let speed = 0;
  let vy = 0;
  let time = { rise: 0, all: 1 };
  const sync = () => {
    const at = { x: pos.x, y: pos.y + HALF + RADIUS, z: pos.z };
    rb.setNextKinematicTranslation(at);
    collider.setTranslation(at);
  };
  const me: Runner & { jumps: number } = {
    radius: RADIUS,
    height: 2.1,
    speed: HORSE.canter,
    pos,
    jumps: 0,
    place(x, y, z, yaw) {
      v = null;
      speed = vy = 0;
      stride.reset();
      pos.set(x, y, z);
      ph.step();
      const gy = ph.groundY(x, y + 1.5, z, 40);
      if (gy === -Infinity) return false;
      pos.y = gy + 0.05;
      sync();
      ph.step();
      for (let i = 0; i < 20; i++) me.frame(1 / 60, yaw, false);
      return Math.hypot(pos.x - x, pos.z - z) < 1.5;
    },
    frame(dt, yaw, go) {
      if (v) {
        t += dt;
        const u = vaultX(t, time.rise, time.all, v.on);
        pos.set(v.x0 + (v.x1 - v.x0) * u, u >= 1 ? v.y1 : vaultY(t, time.rise, time.all, v.y0, v.y1, v.top, v.on, v.off), v.z0 + (v.z1 - v.z0) * u);
        if (u >= 1) v = null;
      } else {
        speed = go ? Math.min(HORSE.canter, speed + HORSE.accelLow * dt) : 0;
        vy = Math.max(-30, vy - 24 * dt);
        ask.dt = dt;
        ask.push = go;
        const g = stride.step(pos, Math.sin(yaw) * speed * dt, vy * dt, Math.cos(yaw) * speed * dt, ask);
        pos.set(pos.x + g.x, pos.y + g.y, pos.z + g.z);
        if (g.grounded) vy = -1;
        if (g.vault) {
          v = { ...g.vault };
          t = 0;
          me.jumps++;
          time = vaultTime(v.top - v.y0, Math.hypot(v.x1 - v.x0, v.z1 - v.z0));
        }
      }
      sync();
      ph.step();
    },
    leave() {
      pos.set(0, -900, 0);
      sync();
      ph.step();
    },
  };
  return me;
}
