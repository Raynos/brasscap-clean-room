import type { HumanAnim } from './humanAnim';
import type { SpokenLine } from './speaking';
import { lineSecs, scriptLine } from '../story/script';
import { loudAt, voiceOf } from '../story/voices';

type Actor = HumanAnim | null | undefined;
type Words = {who: string; text: string};

/** The subtitle and the performance share a clock. A cut releases everyone
 * from the previous line immediately, including a listener on another car. */
export class DialogueMotion {
  private readonly active = new Set<HumanAnim>();

  cut() {
    for (const anim of this.active) {
      anim.say(null);
      anim.inDialogue = false;
    }
    this.active.clear();
  }

  cue(line: SpokenLine, speaker: Actor, ...listeners: Actor[]) {
    this.cut();
    if (!speaker) return;
    this.active.add(speaker);
    speaker.inDialogue = true;
    speaker.say(line);
    for (const listener of listeners) {
      if (!listener || this.active.has(listener)) continue;
      listener.inDialogue = true;
      listener.say(line, speaker);
      this.active.add(listener);
    }
  }

  line(id: string | null, drifter: number, scene: string | undefined, fallback?: Words): SpokenLine | null {
    if (!id) {
      if (!fallback) return null;
      return { ...fallback, seconds: Math.max(.8, fallback.text.split(/\s+/).length / 2.6 + .4), scene };
    }
    const {who, text} = scriptLine(id);
    const voice = voiceOf(id, drifter);
    return {id, who, text, scene, seconds: voice?.secs ?? lineSecs(id),
      loudAt: voice?.loud.length ? t => loudAt(id, drifter, t) : undefined};
  }
}
