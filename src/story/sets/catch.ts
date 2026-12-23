import * as THREE from 'three';
import type { P3 } from '../scene-def';
import { SceneSet } from './set';

/** The same rider before and after the cut. His horse carries the next mark. */
export class CatchSet extends SceneSet {
  enter(): void {
    const rider = this.st.chase.body!;
    this.spaces.set('fall', rider.root);
    this.spaces.set('bag', rider.horse.root);
    this.hideDrifter();
    const bay = this.g.horse.body.root, was = bay.visible;
    this.after(() => { bay.visible = was; });
    bay.visible = false;
    this.g.sound.cue('snort', rider.root.position);
    this.g.cam.shake(0.16);
  }

  override place(space: string, p: P3, out: THREE.Vector3): THREE.Vector3 | null {
    const at = super.place(space, p, out);
    // The camera crosses a bank on the south turn. Clear the grass on its own side.
    if (at && space === 'fall' && p[0] > 3) at.y = Math.max(at.y, this.g.terrain.heightAt(at.x, at.z) + 1.16);
    return at;
  }

  override update(t: number, dt: number): void {
    // Renew for one frame at a time so a skip leaves no long hold behind.
    this.g.slow(1 / this.def.length, 0.04);
    this.st.chase.advanceFall(Math.min(1, (t + dt) / this.def.length));
  }

  override leave(): void {
    this.st.chase.land();
    // The bay is still hidden. Clear the line to the stopped saddle before
    // the lens returns, including when the player held skip during the fall.
    const bag = this.st.chase.at;
    if (bag) this.g.horse.clearSaddle(bag);
  }
}

/** The player chose the flap. Take the near side, draw the paper, then tuck it away. */
export class DeedSet extends SceneSet {
  enter(): void {
    const horse = this.st.chase.body!.horse.root, pl = this.g.player;
    const side = horse.worldToLocal(pl.pos.clone()).x < 0 ? -1 : 1;
    const m = pl.anim.takeDeed(horse, side);
    pl.teleport(m.x, m.y, m.z, m.yaw);
    this.space('deed', m.x, pl.pos.y, m.z, m.yaw);
    this.after(() => pl.anim.stop('take_deed'));
  }

  override act(name: string): boolean {
    if (name !== 'paper') return false;
    this.st.chase.receive();
    return true;
  }
}
