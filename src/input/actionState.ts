// Per-action held/pressed/released bookkeeping, independent of devices.
//
// Many sources (a key, a touch button, a pad button, a test script) can hold
// the same action; the action is down while any source holds it. Raw
// transitions can arrive at any time; beginFrame() turns them into per-frame
// edges with these guarantees:
//  - a press is never lost: a tap that goes down and up between two frames
//    still reports `pressed` (and `down`) for one frame, then `released` on
//    the next frame;
//  - pressed/released are true for exactly one frame (beginFrame..endFrame);
//  - `repeat` sources re-fire `pressed` every n seconds while held.

import { ACTIONS, type Action } from './types';

interface Slot {
  /** source id -> repeat interval (0 = none) */
  sources: Map<string, number>;
  pendPress: boolean;
  pendRelease: boolean;
  /** What the game sees this frame. */
  down: boolean;
  pressed: boolean;
  released: boolean;
  held: number;
  repeatT: number;
}

export class ActionState {
  private slots = new Map<Action, Slot>();

  constructor() {
    for (const a of ACTIONS) {
      this.slots.set(a, {
        sources: new Map(),
        pendPress: false,
        pendRelease: false,
        down: false,
        pressed: false,
        released: false,
        held: 0,
        repeatT: 0,
      });
    }
  }

  private slot(a: Action): Slot {
    const s = this.slots.get(a);
    if (!s) throw new Error(`unknown action ${a}`);
    return s;
  }

  /** Raw: source `src` holds (or lets go of) action `a`. */
  set(a: Action, src: string, down: boolean, repeat = 0): void {
    const s = this.slot(a);
    const was = s.sources.size > 0;
    if (down) s.sources.set(src, repeat > 0 ? repeat : 0);
    else s.sources.delete(src);
    const is = s.sources.size > 0;
    if (!was && is) s.pendPress = true;
    if (was && !is) s.pendRelease = true;
  }

  /** Raw: flip whether `src` holds `a` (toggle buttons). Returns the new state. */
  toggle(a: Action, src: string, repeat = 0): boolean {
    const on = !this.slot(a).sources.has(src);
    this.set(a, src, on, repeat);
    return on;
  }

  /** Is `src` currently holding `a`? */
  holds(a: Action, src: string): boolean {
    return this.slot(a).sources.has(src);
  }

  /** Live raw state (ignores frame boundaries). */
  live(a: Action): boolean {
    return this.slot(a).sources.size > 0;
  }

  /** Release every source whose id starts with `prefix` ('' = all). */
  releaseSources(prefix = ''): void {
    for (const [a, s] of this.slots) {
      for (const src of [...s.sources.keys()]) {
        if (src.startsWith(prefix)) this.set(a, src, false);
      }
    }
  }

  beginFrame(dt: number): void {
    for (const s of this.slots.values()) {
      const live = s.sources.size > 0;
      const prev = s.down;
      let pressed = false;
      let released = false;
      if (prev) {
        if (s.pendRelease || !live) {
          released = true;
          // While it was down, a press can only follow a release: re-pressed.
          if (s.pendPress) pressed = true;
        }
      } else if (s.pendPress) {
        pressed = true;
      }
      s.pendPress = false;
      s.pendRelease = false;
      // A press always shows as down for its frame even if already let go;
      // the release is then reported next frame (because !live).
      s.down = pressed ? true : released ? false : prev;

      if (pressed) {
        s.held = 0;
        s.repeatT = 0;
      } else if (s.down) {
        s.held += dt;
        let interval = 0;
        for (const r of s.sources.values()) {
          if (r > 0 && (interval === 0 || r < interval)) interval = r;
        }
        if (interval > 0) {
          s.repeatT += dt;
          if (s.repeatT >= interval) {
            pressed = true;
            // At most one repeat per frame; a hitch drops the backlog
            // instead of machine-gunning it out over the next frames.
            s.repeatT -= interval;
            if (s.repeatT >= interval) s.repeatT = 0;
          }
        }
      } else {
        s.held = 0;
        s.repeatT = 0;
      }
      s.pressed = pressed;
      s.released = released;
    }
  }

  endFrame(): void {
    for (const s of this.slots.values()) {
      s.pressed = false;
      s.released = false;
    }
  }

  down(a: Action): boolean {
    return this.slot(a).down;
  }
  pressed(a: Action): boolean {
    return this.slot(a).pressed;
  }
  released(a: Action): boolean {
    return this.slot(a).released;
  }
  heldTime(a: Action): number {
    const s = this.slot(a);
    return s.down ? s.held : 0;
  }
}
