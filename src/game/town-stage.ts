// The town at the stage the story has brought it to (data/town-stages.ts): set before the first
// picture of a loaded game, and after that only while the place is out of sight. Each of the places
// changes by itself.
import * as THREE from 'three';
import { ALOFT, STAGE_PLACES, stageAt, unseenFrom, type Stage, type StagePlace } from './data/town-stages';
import type { Game } from './game';

const PLACES = Object.keys(STAGE_PLACES) as StagePlace[];
/** Seconds between two looks at whether something is due. */
const EVERY = 0.7;
/** How far off the middle of the picture a place on a height must be, to change: past the edge of a wide one (cosine). */
const AWAY = 0.3;
const _look = new THREE.Vector3();

export class TownStage {
  private next = 0;
  constructor(private readonly g: Game) {
    for (const p of PLACES) this.show(p, this.due(p));
  }

  /** The stage the quests have brought to a place. */
  due(place: StagePlace): Stage {
    return stageAt(place, this.g.state.save.quests);
  }

  /** What a place shows now. */
  at(place: StagePlace): Stage {
    return this.g.world.dresser.stages[place];
  }

  private show(place: StagePlace, stage: Stage): void {
    const g = this.g;
    g.world.stage(place, stage, g.physics);
    g.gfx.shadows.farDirty = true;
    g.cam.director.drawn?.recut();
  }

  /** The world itself is another (late-world.ts): every place is set to what is due in it. */
  again(): void {
    for (const p of PLACES) this.show(p, this.due(p));
  }

  /** The picture is black, or cut to another place: whatever is due may come now, all of it. */
  cut(to?: Stage, places: readonly StagePlace[] = PLACES): void {
    for (const p of places) {
      const due = to ?? this.due(p);
      if (this.at(p) !== due) this.show(p, due);
    }
  }

  update(dt: number): void {
    this.next -= dt;
    if (this.next > 0) return;
    this.next = EVERY;
    const { x, y, z } = this.g.player.pos;
    const eye = this.g.gfx.camera.position;
    for (const p of PLACES) {
      const due = this.due(p);
      if (this.at(p) === due || !unseenFrom(p, x, y, z) || !unseenFrom(p, eye.x, eye.y, eye.z)) continue;
      if (ALOFT.has(p) && !this.turnedFrom(p)) continue;
      // (one place a look: each is a handful of solids and one more drawing of the sun's far map)
      this.show(p, due);
      return;
    }
  }

  private turnedFrom(place: StagePlace): boolean {
    const cam = this.g.gfx.camera;
    const at = STAGE_PLACES[place];
    const [dx, dz] = [at.x - cam.position.x, at.z - cam.position.z];
    cam.getWorldDirection(_look).setY(0).normalize();
    return _look.x * dx + _look.z * dz < AWAY * Math.hypot(dx, dz);
  }
}
