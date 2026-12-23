// The frame-rate governor: on a phone, trade a little sharpness for a steady
// frame rate (rules in governor-logic.ts). Only on touch devices: a desktop
// has the room, and review shots must not go soft because the machine taking
// them was busy.

import { input } from '../input';
import type { Game, System } from './game';
import { GOV, govStart, govern } from './governor-logic';
import { startScale } from './lost';

export class Governor implements System {
  private s = govStart();
  private last = 0;
  private sum = 0;
  private n = 0;
  private span = 0;
  private warm = 6;
  /** A real phone, not a desk wearing ?touch: review shots keep their sharpness. */
  private phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  private g: Game;

  constructor(g: Game) {
    this.g = g;
    // (the graphics chip was taken away a minute ago: ask less of it)
    const scale = startScale();
    if (scale < 1) {
      this.s = { ...this.s, scale };
      g.gfx.resScale = scale;
      g.gfx.resize();
    }
  }

  update(_dt: number): void {
    const now = performance.now();
    const ms = now - this.last;
    this.last = now;
    // a tab coming back, a panel open, a build hitch: not the phone's steady state
    if (ms > 120 || ms <= 0 || this.g.paused || !this.phone || input.device !== 'touch') {
      this.sum = this.n = this.span = 0;
      return;
    }
    if (this.warm > 0) {
      this.warm -= ms / 1000;
      return;
    }
    this.sum += ms;
    this.n++;
    this.span += ms / 1000;
    if (this.span < GOV.window) return;
    const before = this.s.scale;
    this.s = govern(this.s, this.sum / this.n);
    this.sum = this.n = this.span = 0;
    if (this.s.scale !== before) {
      this.g.gfx.resScale = this.s.scale;
      this.g.gfx.resize();
      // the new targets cost a frame or two to make: do not judge those
      this.warm = 1;
    }
  }
}
