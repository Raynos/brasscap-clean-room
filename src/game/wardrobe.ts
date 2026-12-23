// What the player puts on is what is seen on them: asked each frame, since a thing can be put on, taken off, or come with a save.
import type { Humanoid } from '../chars/humanoid';
import type { SaveData } from './defs';

/** ms before finds that could not be fetched are asked for again */
const AGAIN = 20000;

export class Wardrobe {
  private hat: string | null = null;
  private coat: string | null = null;
  private boots: string | null = null;
  private asked = 0;
  private failed = false;

  /** (nothing worn, and what a drifter sets out in, are both their own clothes: chars/folk/gear.ts) */
  follow(human: Humanoid, { hat, coat, boots }: SaveData['equipped']): void {
    if (!human.dress || (!this.failed && hat === this.hat && coat === this.coat && boots === this.boots)) return;
    this.failed = false;
    this.hat = hat;
    this.coat = coat;
    this.boots = boots;
    const mine = ++this.asked;
    human.dress({ hat, coat, boots }).catch((e: unknown) => {
      console.warn('the wardrobe did not come; they keep what they had on', e);
      setTimeout(() => {
        if (mine === this.asked) this.failed = true;
      }, AGAIN);
    });
  }
}
