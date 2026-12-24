// Touch routing against a tiny fake DOM (node has EventTarget/Event built in).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Input } from './index';

class FakeEl extends EventTarget {
  style: Record<string, string> = { transform: '', opacity: '' };
  attrs = new Map<string, string>();
  children: FakeEl[] = [];
  captured = new Set<number>();
  constructor(public rect = { left: 0, top: 0, width: 0, height: 0 }) {
    super();
  }
  setAttribute(k: string, v: string) {
    this.attrs.set(k, v);
  }
  removeAttribute(k: string) {
    this.attrs.delete(k);
  }
  hasAttribute(k: string) {
    return this.attrs.has(k);
  }
  setPointerCapture(id: number) {
    this.captured.add(id);
  }
  releasePointerCapture(id: number) {
    this.captured.delete(id);
  }
  hasPointerCapture(id: number) {
    return this.captured.has(id);
  }
  contains(o: FakeEl): boolean {
    return o === this || this.children.some((c) => c.contains(o));
  }
  getBoundingClientRect() {
    return this.rect;
  }
}

const win = new EventTarget() as EventTarget & Record<string, unknown>;
const doc = new EventTarget() as EventTarget & Record<string, unknown>;
let input: Input;
let t = 0;

function ev(type: string, props: Record<string, unknown>): Event {
  const e = new Event(type, { cancelable: true });
  t += 8;
  Object.defineProperty(e, 'timeStamp', { value: t });
  return Object.assign(e, props);
}

/** Dispatch on the element, then "bubble" to window. */
function fire(el: FakeEl | null, type: string, props: Record<string, unknown>) {
  const e = ev(type, props);
  if (el) el.dispatchEvent(e);
  win.dispatchEvent(e);
  return e;
}

const P = (id: number, x: number, y: number) => ({ pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: y });

function frame(): { lx: number; ly: number; mx: number; my: number } {
  input.beginFrame(1 / 60);
  const r = { lx: input.lookX, ly: input.lookY, mx: input.moveX, my: input.moveY };
  return r;
}
function end() {
  input.endFrame();
}

beforeAll(async () => {
  Object.assign(win, { innerWidth: 402, innerHeight: 874 });
  Object.assign(doc, { visibilityState: 'visible', pointerLockElement: null });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('getComputedStyle', () => ({ transform: 'none' }));
  vi.resetModules();
  input = (await import('./index')).createInput();
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('touch', () => {
  it('prompt words tap on release, drag to look, and ignore a cancelled tap', () => {
    const words = new FakeEl();
    const unbind = input.bindButton(words as unknown as HTMLElement, 'interact', { tapOrLook: true });
    fire(words, 'pointerdown', P(23, 320, 620));
    frame();
    expect(input.pressed('interact')).toBe(false);
    end();
    fire(words, 'pointerup', P(23, 323, 620));
    frame();
    expect(input.pressed('interact')).toBe(true);
    end();
    fire(words, 'pointerdown', P(24, 320, 620));
    fire(words, 'pointermove', P(24, 332, 620));
    fire(words, 'pointermove', P(24, 371, 620));
    fire(words, 'pointerup', P(24, 320, 620));
    expect(frame().lx).toBeGreaterThan(0);
    expect(input.pressed('interact')).toBe(false);
    end();
    fire(words, 'pointerdown', P(25, 320, 620));
    fire(words, 'pointercancel', P(25, 320, 620));
    frame();
    expect(input.pressed('interact')).toBe(false);
    end();
    unbind();
  });

  it('starts on touch device', () => {
    expect(input.device).toBe('touch');
  });

  it('look zone: horizontal drag turns right, upward drag looks up, normalised by short side', () => {
    const zone = new FakeEl();
    const unbind = input.bindLookZone(zone as unknown as HTMLElement);
    fire(zone, 'pointerdown', P(1, 100, 400));
    expect(zone.captured.has(1)).toBe(true);
    fire(zone, 'pointermove', P(1, 110, 390));
    const f = frame();
    expect(f.lx).toBeGreaterThan(0);
    expect(f.ly).toBeGreaterThan(0);
    // Slow-ish 10 px: near the base gain, below the max-accel gain.
    const base = input.settings.touchLookH / 402;
    expect(f.lx).toBeGreaterThanOrEqual(10 * base);
    expect(f.lx).toBeLessThan(10 * base * (1 + input.settings.touchAccel));
    end();
    fire(zone, 'pointerup', P(1, 110, 390));
    expect(zone.captured.has(1)).toBe(false);
    fire(null, 'pointermove', P(1, 200, 390));
    expect(frame().lx).toBe(0);
    end();
    unbind();
  });

  it('look scale makes aiming finer', () => {
    const zone = new FakeEl();
    const unbind = input.bindLookZone(zone as unknown as HTMLElement);
    fire(zone, 'pointerdown', P(2, 100, 400));
    fire(zone, 'pointermove', P(2, 104, 400));
    const a = frame().lx;
    end();
    fire(zone, 'pointerup', P(2, 104, 400));
    input.setLookScale(0.25);
    fire(zone, 'pointerdown', P(3, 100, 400));
    fire(zone, 'pointermove', P(3, 104, 400));
    const b = frame().lx;
    end();
    fire(zone, 'pointerup', P(3, 104, 400));
    input.setLookScale(1);
    expect(b).toBeCloseTo(a * 0.25, 6);
    unbind();
  });

  it('a finger that starts on a button never looks, even inside the look zone', () => {
    const zone = new FakeEl();
    const btn = new FakeEl();
    const u1 = input.bindLookZone(zone as unknown as HTMLElement);
    const u2 = input.bindButton(btn as unknown as HTMLElement, 'jump');
    // Button is a child of the zone: the event bubbles btn -> zone -> window.
    const e = ev('pointerdown', P(4, 300, 700));
    btn.dispatchEvent(e);
    zone.dispatchEvent(e);
    win.dispatchEvent(e);
    expect(btn.hasAttribute('data-down')).toBe(true);
    fire(btn, 'pointermove', P(4, 360, 600));
    const f = frame();
    expect(input.pressed('jump')).toBe(true);
    expect(f.lx).toBe(0);
    expect(f.ly).toBe(0);
    end();
    fire(btn, 'pointerup', P(4, 360, 600));
    frame();
    expect(input.released('jump')).toBe(true);
    expect(btn.hasAttribute('data-down')).toBe(false);
    end();
    u1();
    u2();
  });

  it('lookWhileHeld fire button: shoots and looks after a small slop', () => {
    const btn = new FakeEl();
    const u = input.bindButton(btn as unknown as HTMLElement, 'attack', { lookWhileHeld: true });
    fire(btn, 'pointerdown', P(5, 300, 700));
    fire(btn, 'pointermove', P(5, 302, 700)); // inside slop: tap jitter ignored
    let f = frame();
    expect(input.pressed('attack')).toBe(true);
    expect(f.lx).toBe(0);
    end();
    fire(btn, 'pointermove', P(5, 306, 700)); // crosses slop: re-base, no jump
    fire(btn, 'pointermove', P(5, 316, 700));
    f = frame();
    expect(input.down('attack')).toBe(true);
    expect(f.lx).toBeGreaterThan(0);
    end();
    fire(btn, 'pointerup', P(5, 316, 700));
    frame();
    expect(input.released('attack')).toBe(true);
    end();
    u();
  });

  it('toggle button: tap on, tap off', () => {
    const btn = new FakeEl();
    const u = input.bindButton(btn as unknown as HTMLElement, 'aim', { toggle: true });
    fire(btn, 'pointerdown', P(6, 0, 0));
    fire(btn, 'pointerup', P(6, 0, 0));
    frame();
    end();
    frame();
    expect(input.down('aim')).toBe(true);
    end();
    fire(btn, 'pointerdown', P(7, 0, 0));
    fire(btn, 'pointerup', P(7, 0, 0));
    frame();
    expect(input.released('aim')).toBe(true);
    end();
    u();
  });

  it('floating stick: spawns at the thumb, dead zone, rim sprint, base follows', () => {
    const zone = new FakeEl();
    const ring = new FakeEl({ left: 40, top: 700, width: 112, height: 112 });
    const knob = new FakeEl({ left: 76, top: 736, width: 40, height: 40 });
    ring.children.push(knob);
    const u = input.bindStick(zone as unknown as HTMLElement, ring as unknown as HTMLElement, knob as unknown as HTMLElement);
    fire(zone, 'pointerdown', P(8, 150, 600));
    expect(ring.style['opacity']).toBe('1');
    expect(ring.style['transform']).toContain('translate3d(54px,-156px,0)');
    fire(zone, 'pointermove', P(8, 150, 595)); // 5 px < 12% of 56
    let f = frame();
    expect(f.my).toBe(0);
    end();
    fire(zone, 'pointermove', P(8, 150, 572)); // half way up
    f = frame();
    expect(f.my).toBeGreaterThan(0.2);
    expect(f.my).toBeLessThan(0.6);
    expect(input.sprinting).toBe(false);
    end();
    fire(zone, 'pointermove', P(8, 150, 400)); // way past the rim
    f = frame();
    expect(f.my).toBeCloseTo(1);
    expect(input.sprinting).toBe(true);
    end();
    // Base followed: coming back 30 px from the far point moves backward-ish
    // relative to the dragged base, i.e. immediately less than full forward.
    fire(zone, 'pointermove', P(8, 150, 430));
    f = frame();
    expect(f.my).toBeLessThan(0.7);
    end();
    fire(zone, 'pointercancel', P(8, 150, 430));
    f = frame();
    expect(f.my).toBe(0);
    expect(input.sprinting).toBe(false);
    expect(ring.style['transform']).toBe('');
    expect(ring.style['opacity']).toBe('');
    end();
    u();
  });

  it('a button can change what it does: asked as it goes down, let go as the same', () => {
    const btn = new FakeEl();
    let now: 'dodge' | 'jump' = 'jump';
    const u = input.bindButton(btn as unknown as HTMLElement, 'dodge', { as: () => now });
    fire(btn, 'pointerdown', P(41, 80, 700));
    now = 'dodge'; // the edge is behind him before the thumb is up
    frame();
    expect([input.pressed('jump'), input.pressed('dodge')]).toEqual([true, false]);
    end();
    fire(btn, 'pointerup', P(41, 80, 700));
    frame();
    expect([input.down('jump'), input.down('dodge')]).toEqual([false, false]);
    end();
    u();
  });

  it('the thumb that walks leaves the stick to dodge: the dodge still goes its way', () => {
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout'] });
    const zone = new FakeEl();
    const ring = new FakeEl({ left: 40, top: 700, width: 112, height: 112 });
    const knob = new FakeEl({ left: 76, top: 736, width: 40, height: 40 });
    ring.children.push(knob);
    const btn = new FakeEl();
    const us = [
      input.bindStick(zone as unknown as HTMLElement, ring as unknown as HTMLElement, knob as unknown as HTMLElement),
      input.bindButton(btn as unknown as HTMLElement, 'dodge'),
    ];
    const pushLeft = () => {
      fire(zone, 'pointerdown', P(42, 150, 600));
      fire(zone, 'pointermove', P(42, 60, 600));
      fire(zone, 'pointerup', P(42, 60, 600));
    };
    pushLeft();
    expect(frame().mx, 'let go, he stops').toBe(0);
    end();
    vi.advanceTimersByTime(200);
    fire(btn, 'pointerdown', P(43, 105, 750));
    expect(frame().mx).toBeCloseTo(-1);
    end();
    fire(btn, 'pointerup', P(43, 105, 750));
    vi.advanceTimersByTime(400);
    expect(frame().mx, 'and it is let go again').toBe(0);
    end();
    // long after, a dodge has no way of its own
    pushLeft();
    vi.advanceTimersByTime(2000);
    fire(btn, 'pointerdown', P(44, 105, 750));
    expect(frame().mx).toBe(0);
    end();
    fire(btn, 'pointerup', P(44, 105, 750));
    vi.useRealTimers();
    us.forEach((u) => u());
  });

  it('three fingers at once: stick + look + button', () => {
    const look = new FakeEl();
    const stick = new FakeEl();
    const ring = new FakeEl();
    const knob = new FakeEl();
    const btn = new FakeEl();
    const us = [
      input.bindLookZone(look as unknown as HTMLElement),
      input.bindStick(stick as unknown as HTMLElement, ring as unknown as HTMLElement, knob as unknown as HTMLElement),
      input.bindButton(btn as unknown as HTMLElement, 'attack', { repeat: 0.05 }),
    ];
    fire(stick, 'pointerdown', P(10, 100, 700));
    fire(look, 'pointerdown', P(11, 300, 400));
    fire(btn, 'pointerdown', P(12, 350, 650));
    fire(stick, 'pointermove', P(10, 100, 600));
    fire(look, 'pointermove', P(11, 280, 400));
    const f = frame();
    expect(f.my).toBeGreaterThan(0.9);
    expect(f.lx).toBeLessThan(0);
    expect(input.pressed('attack')).toBe(true);
    end();
    // Lifting everything at once via touchend with no touches left.
    const te = ev('touchend', { touches: { length: 0 } });
    doc.dispatchEvent(te);
    const g = frame();
    expect(g.my).toBe(0);
    expect(input.released('attack')).toBe(true);
    end();
    us.forEach((u) => u());
  });

  it('disabled: stick and look ignore new fingers, UI buttons still work', () => {
    const look = new FakeEl();
    const mapBtn = new FakeEl();
    const u1 = input.bindLookZone(look as unknown as HTMLElement);
    const u2 = input.bindButton(mapBtn as unknown as HTMLElement, 'map');
    input.setEnabled(false);
    fire(look, 'pointerdown', P(20, 100, 100));
    expect(look.captured.size).toBe(0);
    fire(mapBtn, 'pointerdown', P(21, 0, 0));
    frame();
    expect(input.pressed('map')).toBe(true);
    end();
    fire(mapBtn, 'pointerup', P(21, 0, 0));
    input.setEnabled(true);
    u1();
    u2();
  });

  it('a thumb on the stick while a talk is open walks when it closes, and one that has left does not', () => {
    const zone = new FakeEl();
    const ring = new FakeEl({ left: 40, top: 700, width: 112, height: 112 });
    const u = input.bindStick(zone as unknown as HTMLElement, ring as unknown as HTMLElement, new FakeEl() as unknown as HTMLElement);
    const walks = () => {
      const f = frame();
      end();
      return f.my;
    };
    // set down and pushed during the talk
    input.setEnabled(false);
    fire(zone, 'pointerdown', P(30, 150, 600));
    fire(zone, 'pointermove', P(30, 150, 540));
    expect(walks()).toBe(0);
    input.setEnabled(true);
    expect(walks()).toBeCloseTo(1);
    // held on through the next one
    input.setEnabled(false);
    expect(walks()).toBe(0);
    input.setEnabled(true);
    expect(walks()).toBeCloseTo(1);
    fire(zone, 'pointerup', P(30, 150, 540));
    expect(walks()).toBe(0);
    // lifted during the talk
    input.setEnabled(false);
    fire(zone, 'pointerdown', P(31, 150, 600));
    fire(zone, 'pointermove', P(31, 150, 540));
    fire(zone, 'pointerup', P(31, 150, 540));
    input.setEnabled(true);
    expect(walks()).toBe(0);
    // only resting there
    input.setEnabled(false);
    fire(zone, 'pointerdown', P(32, 150, 600));
    input.setEnabled(true);
    expect(walks()).toBe(0);
    fire(zone, 'pointerup', P(32, 150, 600));
    expect(ring.style['opacity']).toBe('');
    u();
  });

  it('orientation change drops active fingers', () => {
    const look = new FakeEl();
    const btn = new FakeEl();
    const u1 = input.bindLookZone(look as unknown as HTMLElement);
    const u2 = input.bindButton(btn as unknown as HTMLElement, 'jump');
    fire(btn, 'pointerdown', P(30, 0, 0));
    frame();
    end();
    Object.assign(win, { innerWidth: 874, innerHeight: 402 });
    win.dispatchEvent(new Event('orientationchange'));
    frame();
    expect(input.released('jump')).toBe(true);
    end();
    Object.assign(win, { innerWidth: 402, innerHeight: 874 });
    win.dispatchEvent(new Event('orientationchange'));
    u1();
    u2();
  });
});
