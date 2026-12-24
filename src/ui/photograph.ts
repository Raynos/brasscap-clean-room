// The drifter's photograph: the rider's sheet drawn once more, small and out of sight, and kept as greys. It is taken on the day
// it is paid for, and goes in the save as it is, so the picture on Mags's wall stays as they were then.
import type { Game } from '../game/game';
import { PLATE } from '../game/extras/want-shapes';
import { RiderPortrait } from './rider-portrait';

const frame = (): Promise<number> => new Promise((ok) => requestAnimationFrame(ok));

/** The powder goes off: white, and gone in under a second. The compositor runs it, so it is smooth while the plate is being made behind it. */
function powder(): void {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flash = document.createElement('div');
  flash.style.cssText = 'position:fixed;inset:0;background:#fff6e2;pointer-events:none;z-index:40;opacity:0;will-change:opacity';
  document.body.append(flash);
  const gone = flash.animate([{ opacity: still ? 0.25 : 0.92 }, { opacity: still ? 0.2 : 0.7, offset: 0.35 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
  gone.onfinish = gone.oncancel = () => flash.remove();
}

const timed = <T>(what: string, f: () => T): T => {
  const start = performance.now();
  try { return f(); } finally { performance.measure('photograph:' + what, { start }); }
};

/** The studio made ready: the rider's copy and its programs, a piece to a frame, from when the shop opens until the plate is taken or the door shuts. */
export class Sitting {
  private readonly box = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private sheet: RiderPortrait | null = null;
  private gone = false;
  private readonly ready: Promise<boolean>;

  constructor(private readonly g: Game) {
    this.box.style.cssText = 'position:fixed;left:0;top:0;width:264px;height:336px;opacity:0.001;pointer-events:none;z-index:-1';
    this.canvas.style.cssText = 'width:264px;height:336px';
    this.box.append(this.canvas);
    document.body.append(this.box);
    this.ready = this.set().catch((e) => (console.warn('no sitting', e), false));
  }

  private async set(): Promise<boolean> {
    await frame();
    await frame();
    if (this.gone) return false;
    const sheet = (this.sheet = timed('stand', () => new RiderPortrait(this.g, this.canvas)));
    // (its size is told it by the page, and a coat may still be on its way to it)
    const from = performance.now();
    while (performance.now() - from < 700 || !sheet.painted) {
      if (performance.now() - from > 12000) return false;
      await frame();
      if (this.gone) return false;
      timed('draw', () => sheet.draw(1));
    }
    return true;
  }

  /** Hold still. Null when it did not come out (no canvas to read, or nothing on it). */
  async take(): Promise<string | null> {
    try {
      if (!(await this.ready)) return null;
      powder();
      await frame();
      await frame();
      // (caught before the frame is over: a canvas of the graphics chip is blank after it; and read off it without holding the frame up)
      const caught = timed('catch', () => {
        this.sheet!.draw(1);
        return createImageBitmap(this.canvas, { resizeWidth: PLATE.w, resizeHeight: PLATE.h, resizeQuality: 'high' });
      });
      const plate = await caught;
      return timed('read', () => {
        const small = document.createElement('canvas');
        [small.width, small.height] = [PLATE.w, PLATE.h];
        const c = small.getContext('2d', { willReadFrequently: true })!;
        c.drawImage(plate, 0, 0);
        plate.close();
        return greys(c.getImageData(0, 0, PLATE.w, PLATE.h).data);
      });
    } catch (e) {
      console.warn('the photograph did not come out', e);
      return null;
    } finally {
      this.end();
    }
  }

  end(): void {
    if (this.gone) return;
    this.gone = true;
    this.sheet?.dispose();
    this.box.remove();
  }
}

/** Points of a picture as greys from 0 to f, stretched from its darkest to its lightest; null for a blank one. */
export function greys(px: ArrayLike<number>): string | null {
  const l = Array.from({ length: px.length / 4 }, (_, i) => 0.3 * px[i * 4]! + 0.59 * px[i * 4 + 1]! + 0.11 * px[i * 4 + 2]!);
  const by = [...l].sort((a, b) => a - b);
  const [lo, hi] = [by[Math.floor(by.length * 0.01)]!, by[Math.floor(by.length * 0.99)]!];
  if (!(hi - lo > 12)) return null;
  return l.map((v) => Math.max(0, Math.min(15, Math.round(((v - lo) / (hi - lo)) * 15))).toString(16)).join('');
}
