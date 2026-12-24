// Everybody is home, and somebody has walked down the street to see it: the
// names of the book go up over it, and what the game is made with (credits.ts).
import * as THREE from 'three';
import { CREDITS } from '../credits';
import { SceneSet } from './set';

const _v = new THREE.Vector3();

export class CreditsSet extends SceneSet {
  private tolled = false;

  enter(): void {
    // (its shot is laid in metres of the world)
    this.space('world', 0, 0, 0, 0);
    this.g.rpg.town.peopled(7);
    this.after(() => this.st.page.credits(null));
  }

  update(t: number): void {
    this.st.page.credits(Math.max(0, Math.min(1, (t - CREDITS.up) / (CREDITS.down - CREDITS.up))), this.st.name);
    // once, when the last of it has gone by
    if (t >= CREDITS.down && !this.tolled) {
      this.tolled = true;
      this.g.sound.cue('bell_toll', _v.set(240, 262, 60));
    }
  }
}
