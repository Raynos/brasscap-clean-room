// What the player puts on is what is seen on them: asked each frame, since a thing can be put on, taken off, or come with a save.
import type { Humanoid } from '../chars/humanoid';
import type { SaveData } from './defs';

export class Wardrobe {
  private hat: string | null = null;
  private coat: string | null = null;
  private boots: string | null = null;

  /** (nothing worn, and what a drifter sets out in, are both their own clothes: chars/folk/gear.ts) */
  follow(human: Humanoid, { hat, coat, boots }: SaveData['equipped']): void {
    if (!human.dress || (hat === this.hat && coat === this.coat && boots === this.boots)) return;
    this.hat = hat;
    this.coat = coat;
    this.boots = boots;
    human.dress({ hat, coat, boots }).catch((e: unknown) => console.warn('the wardrobe did not come; they keep their own clothes on', e));
  }
}
