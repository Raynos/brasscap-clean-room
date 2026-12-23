import { SceneSet } from './set';

/** The same rider before and after the cut. His horse carries the next mark. */
export class CatchSet extends SceneSet {
  enter(): void {
    const rider = this.st.chase.body!;
    this.spaces.set('fall', rider.root);
    this.g.sound.cue('snort', rider.root.position);
    this.g.cam.shake(0.16);
  }

  override update(t: number, dt: number): void {
    // Renew for one frame at a time so a skip leaves no long hold behind.
    this.g.slow(1 / this.def.length, 0.04);
    this.st.chase.advanceFall(Math.min(1, (t + dt) / this.def.length));
  }

  override leave(): void { this.st.chase.land(); }
}
