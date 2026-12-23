// 3. The Lazy K: June throws you the reins, and the foreman runs for it.
import * as THREE from 'three';
import { bus } from '../core/events';
import { getEnemy } from '../game/data/enemies';
import type { Game } from '../game/game';
import { RiderBody } from '../game/mobs/body';
import { HOLD, pace, REACH, runAt, startFor } from './chase-logic';
import { heldSecs } from './held';
import type { Story } from './story';

const SHOTS = [6, 16];
const WINDUP = 1.4;
const muzzle = new THREE.Vector3(), dir = new THREE.Vector3();

export class Chase {
  body: RiderBody | null = null;
  readonly pos = new THREE.Vector3();
  private readonly bag = new THREE.Vector3();
  private s = 0;
  private t = 0;
  private near = 0;
  private readonly lastPlayer = new THREE.Vector3();
  private following = 0;
  private yaw = 0;
  private said = 0;
  private shots = 0;
  private aim = 0;
  private readonly sight = new THREE.Vector3();
  private thrown = false;
  private fall = 0;
  private over = 0;
  /** Walt says what the man has taken, before anybody runs for it. */
  private told = -1;

  constructor(
    private readonly g: Game,
    private readonly st: Story,
  ) {}

  get caught(): boolean { return this.near >= HOLD; }

  /** Find the bay first, then the rider, then the leather bag. */
  get at(): THREE.Vector3 | undefined {
    const h = this.g.horse;
    if (!this.caught && this.st.step('mq03') === 3 && h.present && !h.mounted) return h.pos;
    if (!this.body || this.over > 0) return;
    return this.thrown ? this.bag : this.pos;
  }

  update(dt: number): void {
    const step = this.st.step('mq03');
    if (step !== 3 && step !== 4) {
      if (this.body && (!this.thrown || (this.over += dt) >= 6)) this.clear();
      else this.body?.update(dt);
      this.told = -1;
      return;
    }
    const g = this.g;
    if (!this.body) {
      const saved = g.state.getFlag('chase:s');
      if (step === 3 && saved === undefined) {
        if (this.told < 0) {
          this.told = heldSecs('3.10');
          this.st.bark('3.10');
        }
        if ((this.told -= dt) > 0) return;
      }
      this.begin(typeof saved === 'number' ? saved : undefined, step === 4);
    }
    if (!this.body) return;
    if (step === 4) {
      // Old saves at the collect step have no saved horse. Give them one.
      if (this.fall < 1) this.advanceFall(1);
      this.body.update(dt);
      return;
    }
    if (g.state.getFlag('script:foreman:caught')) {
      // A save can have recorded the outcome just before the quest heard it.
      bus.emit('script', { key: 'foreman:caught' });
      return;
    }
    if (this.caught) return; // The insert owns the rider until the cut back.
    const pl = g.player.pos;
    this.t += dt;
    const gap = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z);
    this.shootBack(dt, gap);
    // He can lap the ranch before the player even finds the bay. Check his
    // horse short of someone waiting in the road. A return from Unstuck or
    // a load isn't pursuit. Foot and mounted movement both count.
    const travel = Math.hypot(pl.x - this.lastPlayer.x, pl.z - this.lastPlayer.z);
    this.lastPlayer.copy(pl);
    if (g.state.dead || travel > 24 * dt || Math.abs(pl.y - this.pos.y) > 3) this.following = 0;
    else this.following = travel > 0.65 * dt ? 0.18 : Math.max(0, this.following - dt);
    let speed = Math.min(pace(this.t, gap), this.aim > 0 ? 5.2 : Infinity);
    if (!this.following && gap < REACH + 8) {
      const next = runAt(this.s + speed * dt);
      if (Math.hypot(next.x - pl.x, next.z - pl.z) < gap) speed = Math.min(speed, Math.max(0, gap - REACH - 2.5) * 1.8);
    }
    this.s += speed * dt;
    const p = runAt(this.s);
    const d = Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw));
    const turn = THREE.MathUtils.clamp(d, -2.2 * dt, 2.2 * dt);
    this.yaw += turn;
    this.ride(speed, turn / Math.max(dt, 1e-3), dt);
    if (this.said === 0 && g.horse.mounted) {
      this.said = 1;
      this.st.bark('3.12');
    } else if (this.said === 1 && gap < 18) {
      this.said = 2;
      if (!this.aim) this.body.man.anim.play('foreman_look', { exclusive: false });
      this.st.bark('3.13');
    }
    this.near = gap < REACH && this.following > 0 ? this.near + dt : 0;
    // Save distance along the measured run, never arbitrary world coordinates.
    g.state.setFlag('chase:s', this.s);
    g.state.setFlag('chase:time', this.t);
    g.state.setFlag('chase:shots', this.shots);
    if (this.caught) g.state.setFlag('chase:down', 1);
  }

  private begin(saved: number | undefined, down: boolean): void {
    const g = this.g;
    this.body = new RiderBody({ ...getEnemy('tin_rider')!, name: 'Tin Hand foreman' }, 5);
    g.gfx.scene.add(this.body.root);
    this.s = saved ?? (down ? 20 : startFor(g.player.pos.x, g.player.pos.z));
    this.t = Number(g.state.getFlag('chase:time')) || 0;
    this.shots = Number(g.state.getFlag('chase:shots')) || 0;
    this.near = down || g.state.getFlag('chase:down') ? HOLD : 0;
    this.lastPlayer.copy(g.player.pos);
    this.following = 0;
    this.yaw = runAt(this.s).yaw;
    this.ride(pace(this.t, 0), 0, 1 / 60);
    if (this.caught) return;
    if (!g.horse.mounted) g.horse.call();
    if (saved === undefined) this.st.bark('3.11');
    else this.said = 2;
    if (!g.horse.mounted) this.st.page.hint('Ride him down', this.st.keyName('mount'), 4, null, 'mount');
  }

  private ride(speed: number, turn: number, dt: number): void {
    const p = runAt(this.s), body = this.body!;
    this.pos.set(p.x, this.g.terrain.heightAt(p.x, p.z), p.z);
    body.root.position.copy(this.pos);
    body.root.rotation.y = this.yaw;
    body.setMove(speed, turn);
    body.update(dt);
  }

  /** He checks his horse to shoot. Once the sights settle, veering beats the shot. */
  private shootBack(dt: number, gap: number): void {
    const g = this.g, body = this.body!, pl = g.player;
    const next = SHOTS[this.shots];
    if (!this.aim && next !== undefined && this.t >= next && gap < 35 && gap > REACH && !g.state.dead) {
      body.man.anim.stop('foreman_look');
      body.man.anim.play('foreman_shot', { exclusive: false });
      this.aim = WINDUP;
      this.st.page.hint('Veer away from his shot', '', WINDUP);
    }
    if (!this.aim) return;
    const left = this.aim;
    this.aim = Math.max(0, left - dt);
    if (left > 0.68) {
      this.sight.copy(pl.pos).addScaledVector(pl.vel, 0.68);
      this.sight.y = pl.pos.y + (g.horse.mounted ? 1.9 : 1.1);
    }
    body.muzzle(muzzle);
    if (this.aim > 0) {
      if (this.aim <= 0.68) g.vfx.tracer(muzzle, this.sight, 0.014, [5, 1.4, 0.7]);
      return;
    }
    this.shots++;
    body.fire();
    const range = dir.subVectors(this.sight, muzzle).length();
    dir.normalize();
    const wall = g.physics.shot(muzzle, dir, range);
    g.vfx.muzzle(muzzle, dir, 1);
    if (wall) this.sight.copy(muzzle).addScaledVector(dir, wall.dist);
    g.vfx.tracer(muzzle, this.sight, 0.025, [6, 3.6, 1.6]);
    bus.emit('sfx', { name: 'enemy_shot', pos: { x: muzzle.x, y: muzzle.y, z: muzzle.z } });
    if (!wall && pl.iframes <= 0 && Math.hypot(pl.pos.x - this.sight.x, pl.pos.z - this.sight.z) < 0.85)
      g.state.damage(Math.min(5, g.state.hp - 1), 'Tin Hand foreman');
  }

  /** Motion's saddle fall, with the mare braking on the same measured track. */
  advanceFall(to: number): void {
    const body = this.body!;
    if (!this.thrown) {
      this.thrown = true;
      body.fallFromSaddle(-0.55);
      body.horse.load(-1);
    }
    // Skips and reloads finish the same motion, including the dropped rifle.
    while (this.fall < to) {
      const dt = Math.min(1 / 60, to - this.fall);
      this.fall += dt;
      const u = this.fall, p = runAt(this.s + 4 * u * (2 - u));
      const horse = body.horse.root;
      body.root.worldToLocal(horse.position.set(p.x, this.g.terrain.heightAt(p.x, p.z), p.z));
      horse.rotation.y = Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw)) * THREE.MathUtils.smoothstep(u, 0, 0.8);
      body.setMove(8 * (1 - u), 0);
      body.update(dt);
    }
    body.horse.root.localToWorld(this.bag.set(0.348, 1.327, -0.336));
  }

  land(): void {
    this.advanceFall(1);
    const p = this.g.player.pos;
    this.g.cam.pitch = -0.16;
    this.g.cam.yaw = Math.atan2(this.bag.x - p.x, this.bag.z - p.z);
  }

  /** Armed by the normal use prompt. Nobody gets the paper for standing nearby. */
  takePaper?: () => void;

  receive(): void {
    const take = this.takePaper;
    this.takePaper = undefined;
    take?.();
  }

  private clear(): void {
    this.body?.dispose();
    this.body = null;
    for (const key of ['s', 'time', 'shots', 'down']) delete this.g.state.save.flags['chase:' + key];
  }
}
