// The whole game in one object: owns every system and runs the frame.
import * as THREE from 'three';
import { bus } from '../core/events';
import { input } from '../input';
import { Physics } from '../physics/physics';
import { Gfx } from '../render/gfx';
import { createSky } from '../render/sky';
import { lights } from '../render/lit';
import { Hud } from '../ui/hud';
import { APRON, ZONE } from '../world/layout';
import { poi } from '../world/pois';
import { Terrain, createFarGround } from '../world/terrain';
import { buildWorld, type World } from '../world/world';
import { CameraRig } from './camera';
import { Player } from './player';
import { PlayerState, defaultStorage, loadOrNew, newGame } from './rules';

/** Anything that wants a tick. */
export interface System {
  update(dt: number): void;
}

export class Game {
  gfx!: Gfx;
  physics!: Physics;
  terrain!: Terrain;
  world!: World;
  player!: Player;
  cam!: CameraRig;
  hud!: Hud;
  /** Level, health, bags, quests: everything that is saved. */
  state!: PlayerState;
  /** Game clock (seconds), stops while paused. */
  time = 0;
  paused = false;
  /** Hit-stop: seconds of near-frozen time left. */
  private freezeLeft = 0;
  /** Slow motion multiplier (duels, killing blows); eases back to 1. */
  slowmo = 1;
  private slowmoHold = 0;
  readonly systems: System[] = [];
  private last = 0;
  frames = 0;
  /** Smoothed CPU ms per frame, for the adaptive resolution. */
  ms = 0;

  static async boot(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<Game> {
    const g = new Game();
    const hud = new Hud(ui);
    g.hud = hud;
    hud.loading(0.02, 'Saddling up');
    g.gfx = new Gfx(canvas);
    const [physics] = await Promise.all([Physics.create()]);
    g.physics = physics;
    g.terrain = new Terrain();
    await g.terrain.load((f) => hud.loading(0.05 + f * 0.7, 'Raising the mesa'));
    g.gfx.scene.add(g.terrain.group);
    g.gfx.scene.add(createFarGround(-APRON, ZONE + APRON));
    g.gfx.scene.add(createSky());
    physics.setTerrain(g.terrain.chunks);
    hud.loading(0.8, 'Laying track');
    await new Promise((r) => setTimeout(r, 0));
    g.world = buildWorld(g.terrain, physics, (f) => hud.loading(0.8 + f * 0.18, 'Raising Brasscap'));
    g.gfx.scene.add(g.world.group);
    g.gfx.shadows.farDirty = true;

    g.player = new Player(physics, g.gfx.scene);
    g.cam = new CameraRig(g.gfx.camera, physics);
    const q = new URLSearchParams(location.search);
    g.state = new PlayerState(q.has('new') ? newGame() : loadOrNew(defaultStorage()));
    const at = q.get('at');
    const start = poi(q.get('poi') ?? 'north_trailhead');
    let sx = start?.x ?? 250;
    let sz = start?.z ?? 8;
    let sy = g.terrain.heightAt(sx, sz) + 0.5;
    let yaw = 0;
    if (at) {
      const p = at.split(',').map(Number);
      sx = p[0]!;
      sy = p[1]!;
      sz = p[2]!;
      yaw = ((p[3] ?? 0) * Math.PI) / 180;
    }
    g.player.teleport(sx, sy, sz, yaw);
    g.cam.yaw = yaw;

    input.attach(canvas);
    hud.bind(g);
    addEventListener('resize', () => g.resize());
    addEventListener('orientationchange', () => setTimeout(() => g.resize(), 250));
    g.resize();

    bus.on('player:land', ({ impact }) => g.cam.land(impact));

    hud.loading(1, 'Ride out');
    (window as unknown as { __bc: unknown }).__bc = { game: g, input, THREE, bus };
    g.last = performance.now();
    requestAnimationFrame(g.frame);
    setTimeout(() => hud.loaded(), 350);
    return g;
  }

  resize(): void {
    this.gfx.resize();
    this.hud.layout();
  }

  /** Freeze the action for a beat: the crunch of a heavy hit. */
  hitstop(seconds: number): void {
    this.freezeLeft = Math.max(this.freezeLeft, seconds);
  }

  /** Slow time to `scale` for `seconds` of real time, then ease back. */
  slow(scale: number, seconds: number): void {
    this.slowmo = Math.min(this.slowmo, scale);
    this.slowmoHold = Math.max(this.slowmoHold, seconds);
  }

  private frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const real = Math.min(0.05, Math.max(0.0005, (now - this.last) / 1000));
    this.last = now;
    const t0 = performance.now();
    input.beginFrame(real);

    let dt = real;
    if (this.paused) dt = 0;
    else {
      if (this.slowmoHold > 0) this.slowmoHold -= real;
      else this.slowmo += (1 - this.slowmo) * Math.min(1, real * 5);
      dt *= this.slowmo;
      if (this.freezeLeft > 0) {
        this.freezeLeft -= real;
        dt *= 0.04;
      }
    }

    if (dt > 0) {
      this.time += dt;
      const p = this.player;
      this.state.update(dt);
      this.cam.look(real);
      p.update(dt, this.cam.yaw);
      for (const s of this.systems) s.update(dt);
      this.world.update(dt, this.gfx.camera.position);
      this.physics.streamTerrain(p.pos);
      this.physics.step();
      this.cam.update(real, p);
      lights.update(dt, this.gfx.camera.position, this.time);
    }
    this.hud.update(real);
    this.gfx.shadowFocus.copy(this.player.pos);
    this.terrain.cull(this.gfx.camera.position);
    this.gfx.render(dt, this.time);
    input.endFrame();
    this.ms = this.ms * 0.95 + (performance.now() - t0) * 0.05;
    this.frames++;
  };
}
