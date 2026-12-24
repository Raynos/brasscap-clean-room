// The town at the stage the story has brought it to (data/town-stages.ts): set before the first
// picture of a loaded game, and after that only while the place is out of sight. Each of the three
// places changes by itself.
import { STAGE_PLACES, stageOf, unseenFrom, type Stage, type StagePlace } from './data/town-stages';
import type { Game } from './game';

const PLACES = Object.keys(STAGE_PLACES) as StagePlace[];
/** Seconds between two looks at whether something is due. */
const EVERY = 0.7;

export class TownStage {
  private next = 0;
  constructor(private readonly g: Game) {
    for (const p of PLACES) this.show(p, this.due());
  }

  /** The stage the quests have brought. */
  due(): Stage {
    return stageOf(this.g.state.save.quests);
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
    for (const p of PLACES) this.show(p, this.due());
  }

  /** The picture is black, or cut to another place: whatever is due may come now, all of it. */
  cut(to = this.due()): void {
    for (const p of PLACES) if (this.at(p) !== to) this.show(p, to);
  }

  update(dt: number): void {
    this.next -= dt;
    if (this.next > 0) return;
    this.next = EVERY;
    const due = this.due();
    const { x, y, z } = this.g.player.pos;
    const eye = this.g.gfx.camera.position;
    for (const p of PLACES) {
      if (this.at(p) === due || !unseenFrom(p, x, y, z) || !unseenFrom(p, eye.x, eye.y, eye.z)) continue;
      // (one place a look: each is a handful of solids and one more drawing of the sun's far map)
      this.show(p, due);
      return;
    }
  }
}
