// The frame-rate governor: trade a little sharpness for a steady frame rate
// (rules in governor-logic.ts). A phone's whole picture is drawn at a smaller
// size; a desk's canvas keeps its size, and only the scene behind it is drawn
// smaller (base/upscale.ts). At a desk never for a tool's address: review shots
// must not go soft because the machine taking them was busy.

import { input } from '../input';
import type { Game, System } from './game';
import { DESK, GOV, PHONE, type Room, govStart, govern, isPlayers, screenFrame, typical } from './governor-logic';
import { startScale } from './lost-card';

export class Governor implements System {
  private s;
  private last = 0;
  /** The window under way: the gaps between frames, and the page's own work in each. */
  private gaps: number[] = [];
  private work: number[] = [];
  private span = 0;
  private warm = 6;
  /** The phone's picture, or the desk's. */
  private readonly small: boolean;
  private readonly room: Room;
  /** A real phone, not a desk wearing ?touch: review shots keep their sharpness. */
  private phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  /** A player at a desk, not a tool. */
  private player = isPlayers(location.search);
  private g: Game;
  /** The screen's own frame, ms: the shortest found so far, and the gaps it is found in. */
  private screen = 1000 / 60;
  private ticks: number[] = [];

  constructor(g: Game) {
    this.g = g;
    this.small = g.gfx.tier.screen === 'none';
    this.room = this.small ? PHONE : DESK;
    // (the graphics chip was taken away a minute ago: ask less of it)
    this.s = govStart(this.room, startScale());
    if (this.s.at) this.set();
    if (this.small ? this.phone : this.player) this.watch();
    // (and a tab just come back is not judged at once)
    document.addEventListener('visibilitychange', () => this.rest(2));
  }

  private set(): void {
    this.g.gfx.resScale = this.room.scales[this.s.at]!;
    this.g.gfx.resize();
  }

  /**
   * How often the screen shows a frame: the title and the menus are light enough to say, and so is
   * play now and then. By the times the browser gives its frames, not when the page got to them.
   */
  private watch(): void {
    let last = 0;
    const tick = (t: number): void => {
      requestAnimationFrame(tick);
      if (last) this.ticks.push(t - last);
      last = t;
      if (this.ticks.length < 240) return;
      this.screen = Math.min(this.screen, screenFrame(this.ticks));
      this.ticks.length = 0;
    };
    requestAnimationFrame(tick);
  }

  /** Forget the window under way, and judge nothing for a while. */
  private rest(seconds: number): void {
    this.forget();
    this.warm = Math.max(this.warm, seconds);
  }

  private forget(): void {
    this.gaps.length = this.work.length = 0;
    this.span = 0;
  }

  update(_dt: number): void {
    const now = performance.now();
    const ms = now - this.last;
    this.last = now;
    // a tab coming back, a panel open, a build hitch: not the machine's steady state
    if (ms > 120 || ms <= 0 || this.g.paused || document.hidden || (this.small ? !this.phone || input.device !== 'touch' : !this.player)) {
      this.forget();
      return;
    }
    if (this.warm > 0) {
      this.warm -= ms / 1000;
      return;
    }
    this.gaps.push(ms);
    this.work.push(this.g.ms); // (its running mean)
    this.span += ms / 1000;
    if (this.span < GOV.window) return;
    const was = this.s.at;
    this.s = govern(this.s, { ms: typical(this.gaps), script: typical(this.work), screen: this.screen }, this.room);
    this.forget();
    if (this.s.at === was) return;
    this.set();
    // the new targets cost a frame or two to make: do not judge those
    this.rest(1);
  }
}
