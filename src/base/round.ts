import type { Object3D } from 'three';

/** So many in a part at the least. */
const LEAST = 600;

/**
 * A walk over everything under a thing, a part of it in each call: `turns` calls to a round, and the next begins where one
 * ends. So what is new is come by within a round, as it is if all is walked every so many frames, and no frame pays for all.
 * What is taken away while a round is on is still handed over once.
 */
export class Round {
  private readonly left: Object3D[] = [];
  /** how many there were in the round before, and so far in this one */
  private many = 0;
  private met = 0;

  constructor(private readonly of: Object3D, private readonly each: (o: Object3D) => void) {}

  /** The next part; with one turn to a round, everything. */
  go(turns: number): void {
    const { left } = this;
    if (turns <= 1) {
      left.length = 0;
      this.many = this.met = 0;
      this.of.traverse(this.each);
      return;
    }
    if (!left.length) {
      left.push(this.of);
      this.met = 0;
    }
    // (the first round does not know how long it is, and a scene grows while it loads)
    for (let n = Math.max(LEAST, Math.ceil(this.many / turns)); n > 0 && left.length; n--) {
      const o = left.pop()!;
      this.met++;
      this.each(o);
      const { children } = o;
      for (let i = children.length - 1; i >= 0; i--) left.push(children[i]!);
    }
    if (!left.length) this.many = this.met;
  }
}
