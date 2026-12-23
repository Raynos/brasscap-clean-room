// The frame counter in the corner: frames a second, the slowest frame of the last half second, the
// picture's size in pixels and the script's own share of a frame. If the script's share is small and
// frames are long, it is the graphics chip that is behind. Settings turns it off.

/** Half a second of frame gaps in; what the counter says. */
export function reading(gaps: number, ms: number, worst: number): { fps: number; worst: number } {
  return { fps: ms > 0 ? Math.round((gaps * 1000) / ms) : 0, worst: Math.round(worst) };
}

export class FpsCounter {
  private readonly el = document.createElement('div');
  private last = 0;
  private gaps = 0;
  private ms = 0;
  private worst = 0;
  private script = 0;

  constructor(root: HTMLElement, private readonly gfx: { width: number; height: number }) {
    this.el.className = 'fps';
    this.el.setAttribute('aria-hidden', 'true');
    root.append(this.el);
  }

  set on(v: boolean) {
    this.el.hidden = !v;
  }

  /** Once a frame: the clock now, and how long the frame's script took. */
  frame(now: number, script: number): void {
    const gap = now - this.last;
    this.last = now;
    // (a tab coming back is not a slow frame)
    if (gap <= 0 || gap > 2000) return;
    this.gaps++;
    this.ms += gap;
    this.script += script;
    if (gap > this.worst) this.worst = gap;
    if (this.ms < 500) return;
    const r = reading(this.gaps, this.ms, this.worst);
    if (!this.el.hidden) {
      this.el.textContent = `${r.fps} fps · worst ${r.worst} ms · script ${(this.script / this.gaps).toFixed(1)} ms · ${this.gfx.width}×${this.gfx.height}`;
      this.el.dataset.pace = r.fps >= 55 ? 'good' : r.fps >= 30 ? 'fair' : 'poor';
    }
    this.gaps = this.ms = this.worst = this.script = 0;
  }
}
