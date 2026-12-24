// Nobody a quest counts stays lost. Whatever the cause (it lay in the rock, over a gallery's roof, behind what no
// shot goes through), a step that wants it dead could not be finished: quest 12 stopped for good on a wyrm that lay on
// top of its tunnel. So one that has been neither seen nor hurt for a minute, with the drifter on its ground all that
// time, starts again from the place it was set down at, and comes for them.

export const LOST = {
  /** Seconds, all of them with the drifter on its ground. */
  after: 60,
  /** Its ground: this far round the place it was set down at, m, and this far over or under it. */
  ground: 45,
  storey: 12,
  /** One that walks is only put back if it is this far from there. */
  strayed: 6,
} as const;

export interface LostView {
  /** The drifter from its place: along the ground, and up or down. */
  far: number;
  rise: number;
  /** It and the drifter have a clear line, and it is over the ground. */
  seen: boolean;
  hp: number;
}

export class Lost {
  private readonly at = new Map<number, { t: number; hp: number }>();
  /** Every look at it, `dt` after the last: true once it has been lost long enough. */
  look(uid: number, v: LostView, dt: number): boolean {
    const w = this.at.get(uid);
    if (!w || v.seen || v.hp < w.hp || v.far > LOST.ground || Math.abs(v.rise) > LOST.storey) {
      this.at.set(uid, { t: 0, hp: v.hp });
      return false;
    }
    w.t += dt;
    if (w.t < LOST.after) return false;
    w.t = 0;
    return true;
  }
}
