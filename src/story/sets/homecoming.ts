// The end of it: from Ada's last word at the Halt, up on Main Street with everybody home. The drifter
// is really there, in the middle of it, so that what is looked at is what is walked into afterwards.
// The street changes to its last stage under the black (story.ts sends it: game/town-stage.ts).
import * as THREE from 'three';
import { HOMECOMING } from './marks';
import { SceneSet } from './set';

const _v = new THREE.Vector3();

export class HomecomingSet extends SceneSet {
  private tolled = 0;

  enter(): void {
    // (its shots are laid in metres of the world)
    this.space('world', 0, 0, 0, 0);
    this.g.rpg.town.peopled(7);
  }

  update(t: number): void {
    // the bell that was down, over the roofs
    while (this.tolled < HOMECOMING.tolls.length && t >= HOMECOMING.tolls[this.tolled]!) {
      this.tolled++;
      this.g.sound.cue('bell_toll', _v.set(240, 262, 60));
    }
  }
}
