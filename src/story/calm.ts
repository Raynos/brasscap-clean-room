// Is it quiet enough for a scene? Not "is anybody anywhere after you": a
// coyote that followed you to the edge of town and cannot get at you would
// hold the next scene back for as long as it cared to sulk (three minutes, at
// the porch, in the bot's run).
import { bus } from '../core/events';

export interface Foe {
  dead: boolean;
  gone?: boolean;
  aggro: boolean;
  /** At a blow or a shot this moment. */
  busy?: boolean;
  def?: { boss?: boolean };
  wpos: { x: number; y: number; z: number };
}

/** Near enough to be the fight you are in, across and up or down (m). */
export const CLOSE = { flat: 24, high: 7 } as const;

/**
 * Somebody after you this long (s) with no blow struck at you and no blood
 * drawn on either side is no fight: he cannot get at you, nor you at him (a
 * snake behind a wall, a man under the bridge), and he would hold the next
 * scene back for good.
 * A boss is always one: he may be under the ground, or changing his mind.
 */
export const STAND_OFF = 20;

/** What the card says while a scene is due and somebody, or the saddle, will not let it begin. */
export const AT_YOUR_BACK = 'Not with them at your back.';
export const IN_THE_SADDLE = 'Get down first.';

/** Somebody after this body, and near enough to spoil a scene. */
const after = (m: Foe, p: { x: number; y: number; z: number }): boolean =>
  m.aggro && !m.dead && !m.gone && Math.hypot(m.wpos.x - p.x, m.wpos.z - p.z) < CLOSE.flat && Math.abs(m.wpos.y - p.y) < CLOSE.high;
export const pressed = (foes: readonly Foe[], p: { x: number; y: number; z: number }): boolean => foes.some((m) => after(m, p));

/** The fight you are in, as far as a scene that waits for its end cares. */
export class Fight {
  /** Is it one that a scene has to wait for? */
  on = false;
  /** Seconds somebody has been after you here with no blood drawn. */
  private idle = 0;

  constructor() {
    bus.on('player:damaged', () => (this.idle = 0));
    bus.on('enemy:damaged', () => (this.idle = 0));
  }

  update(foes: readonly Foe[], p: { x: number; y: number; z: number }, dt: number): void {
    let near = false;
    let live = false;
    for (const m of foes) {
      if (!after(m, p)) continue;
      near = true;
      // (a shot that misses is a shot)
      if (m.busy || m.def?.boss) live = true;
    }
    this.idle = near && !live ? this.idle + dt : 0;
    this.on = near && this.idle < STAND_OFF;
  }
}
