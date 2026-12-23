// 3. The Lazy K: June throws you the reins, and the foreman runs for it.
import * as THREE from 'three';
import { bus } from '../core/events';
import { getEnemy } from '../game/data/enemies';
import type { Game } from '../game/game';
import { RiderBody } from '../game/mobs/body';
import { HOLD, pace, REACH, runAt, startFor } from './chase-logic';
import { lineSecs } from './script';
import type { Story } from './story';

export class Chase {
  body: RiderBody | null = null;
  readonly pos = new THREE.Vector3();
  private s = 0;
  private t = 0;
  private near = 0;
  private yaw = 0;
  private said = 0;
  private over = 0;
  /** Walt says what the man has taken, before anybody runs for it. */
  private told = -1;

  constructor(
    private readonly g: Game,
    private readonly st: Story,
  ) {}

  /** Where the foreman is, while he is running. */
  get at(): THREE.Vector3 | undefined {
    return this.body && this.over <= 0 ? this.pos : undefined;
  }

  update(dt: number): void {
    const step = this.st.step('mq03');
    if (this.over > 0) {
      this.over -= dt;
      this.body?.update(dt);
      if (this.over <= 0) this.clear();
      return;
    }
    if (step !== 3) {
      if (this.body) this.clear();
      this.told = -1;
      return;
    }
    if (!this.body) {
      if (this.told < 0) {
        this.told = lineSecs('3.10');
        this.st.bark('3.10');
      }
      if ((this.told -= dt) > 0) return;
      this.told = 0;
      return this.begin();
    }
    const g = this.g;
    const pl = g.player.pos;
    this.t += dt;
    const gap = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z);
    const v = pace(this.t, gap);
    this.s += v * dt;
    const p = runAt(this.s);
    this.pos.set(p.x, g.terrain.heightAt(p.x, p.z), p.z);
    const d = Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw));
    const turn = Math.max(-2.2 * dt, Math.min(2.2 * dt, d));
    this.yaw += turn;
    this.body.setMove(v, turn / Math.max(dt, 1e-3));
    this.body.root.position.copy(this.pos);
    this.body.root.rotation.y = this.yaw;
    this.body.update(dt);
    if (this.said === 0 && g.horse.mounted) {
      this.said = 1;
      this.st.bark('3.12');
    } else if (this.said === 1 && gap < 18) {
      this.said = 2;
      this.st.bark('3.13');
    }
    this.near = gap < REACH && !g.state.dead ? this.near + dt : 0;
    if (this.near >= HOLD) this.catch();
  }

  /** The bay is at your elbow, and he is already going. */
  private begin(): void {
    const def = getEnemy('tin_rider');
    if (!def) return this.catch();
    this.body = new RiderBody({ ...def, name: 'Tin Hand foreman' }, 5);
    this.g.gfx.scene.add(this.body.root);
    this.t = this.near = this.said = 0;
    this.s = startFor(this.g.player.pos.x, this.g.player.pos.z);
    this.yaw = runAt(this.s).yaw;
    this.g.horse.call();
    this.st.bark('3.11');
    this.st.page.hint('Ride him down', this.st.keyName('mount'), 4);
  }

  private catch(): void {
    const g = this.g;
    this.body?.unhorse(true);
    this.over = 6;
    g.sound.cue('snort', this.pos);
    g.cam.shake(0.3);
    bus.emit('script', { key: 'foreman:caught' });
    // the saddlebag is under your hand: no second search for it
    if (!g.state.inv.has('lazy_k_deed')) g.state.giveItem('lazy_k_deed', 1);
  }

  private clear(): void {
    this.body?.root.removeFromParent();
    this.body?.dispose();
    this.body = null;
  }
}
