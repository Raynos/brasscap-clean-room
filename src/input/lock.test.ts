// The mouse at a desk: a page lets it go, and whoever shuts the page gets it back. (The Judge: after every talk and
// every panel the view no longer turned, and nothing on the screen said why.)
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Input } from './index';

type Stub = EventTarget & Record<string, unknown>;
let win: Stub;
let doc: Stub;
/** What the browser would do with a request. */
let grant: 'yes' | 'no' | 'later' = 'yes';
let asked = 0;
let input: Input;
const canvas = Object.assign(new EventTarget(), {
  requestPointerLock: () => {
    asked++;
    if (grant === 'yes') lockTo(canvas);
    return grant === 'no' ? Promise.reject(Object.assign(new Error('refused'), { name: 'SecurityError' })) : Promise.resolve();
  },
}) as unknown as HTMLCanvasElement;

function lockTo(el: unknown): void {
  doc.pointerLockElement = el;
  doc.dispatchEvent(new Event('pointerlockchange'));
}
const frame = (game?: () => void) => {
  input.beginFrame(1 / 60);
  game?.();
  input.endFrame();
};
const key = (code: string) => {
  win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code }));
  win.dispatchEvent(Object.assign(new Event('keyup'), { code }));
};
const click = (target: unknown = null) => {
  const e = Object.assign(new Event('mousedown', { cancelable: true }), { button: 0 });
  if (target) Object.defineProperty(e, 'target', { value: target });
  doc.dispatchEvent(e);
  doc.dispatchEvent(Object.assign(new Event('mouseup'), { button: 0 }));
};
/** Does moving the mouse turn the view? (The browser's first move after a lock is junk, and dropped.) */
const turns = () => {
  for (const movementX of [4, 30]) doc.dispatchEvent(Object.assign(new Event('mousemove'), { movementX, movementY: 0 }));
  input.beginFrame(1 / 60);
  const x = input.lookX;
  input.endFrame();
  return x !== 0;
};

beforeEach(async () => {
  // (fresh ones: the input of the test before goes on listening to its own)
  win = new EventTarget() as Stub;
  doc = new EventTarget() as Stub;
  Object.assign(doc, { visibilityState: 'visible', pointerLockElement: null, exitPointerLock: () => lockTo(null) });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('fine') }));
  vi.resetModules();
  input = (await import('./index')).createInput();
  grant = 'yes';
  input.attach(canvas);
  asked = 0;
});
afterAll(() => vi.unstubAllGlobals());

describe('the mouse after a page', () => {
  it('comes back when the last who held the hands lets go, and not before', () => {
    expect(turns()).toBe(true);
    input.take('panel', true);
    input.take('sheet', true);
    expect(input.pointerLocked).toBe(false);
    expect(input.mouseLoose).toBe(false);
    input.take('panel', false);
    frame();
    expect(asked).toBe(0);
    input.take('sheet', false);
    frame();
    expect(input.pointerLocked).toBe(true);
    expect(input.mouseLoose).toBe(false);
    expect(turns()).toBe(true);
  });

  it('refused (Escape shut the page), it says so, and the next key or click asks again', () => {
    for (const again of [() => key('KeyW'), () => click()]) {
      input.take('panel', true);
      grant = 'no';
      input.take('panel', false);
      frame();
      expect(input.mouseLoose).toBe(true);
      expect(turns()).toBe(false);
      // (not every frame: a browser that has said no is not asked sixty times a second)
      const before = asked;
      for (let i = 0; i < 60; i++) frame();
      expect(asked).toBe(before);
      grant = 'yes';
      again();
      frame();
      expect(input.mouseLoose).toBe(false);
      expect(turns()).toBe(true);
    }
  });

  it('Escape shut the page: it is asked for once the key is up, or the same press would let it go again', () => {
    input.take('panel', true);
    win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code: 'Escape' }));
    frame(() => input.take('panel', false));
    frame();
    expect(asked).toBe(0);
    win.dispatchEvent(Object.assign(new Event('keyup'), { code: 'Escape' }));
    frame();
    expect(asked).toBe(1);
    expect(input.mouseLoose).toBe(false);
  });

  it('is not asked for by the key that opens the next page, nor by a click on a button', () => {
    input.take('panel', true);
    grant = 'no';
    input.take('panel', false);
    frame();
    asked = 0;
    grant = 'yes';
    key('KeyB');
    frame(() => input.take('panel', true));
    expect(asked).toBe(0);
    grant = 'no';
    input.take('panel', false);
    frame();
    asked = 0;
    click({ closest: () => ({}) });
    frame();
    expect(asked).toBe(0);
  });

  it('granted only after another page has opened, it is let go again, and no pause comes of it', () => {
    input.take('panel', true);
    grant = 'later';
    input.take('panel', false);
    frame();
    input.take('panel', true);
    lockTo(canvas);
    expect(input.pointerLocked).toBe(false);
    input.beginFrame(1 / 60);
    expect(input.pressed('pause')).toBe(false);
    input.endFrame();
  });

  it('a page open for less than the browser takes to let go: it is asked for all the same', () => {
    doc.exitPointerLock = () => undefined;
    input.take('panel', true);
    input.take('panel', false);
    frame();
    lockTo(null);
    input.beginFrame(1 / 60);
    expect(input.pressed('pause')).toBe(false);
    input.endFrame();
    expect(input.pointerLocked).toBe(true);
  });

  it('the browser taking it in play (Escape) still pauses', () => {
    lockTo(null);
    input.beginFrame(1 / 60);
    expect(input.pressed('pause')).toBe(true);
    input.endFrame();
  });

  it('a finger or a pad never asks, and is never told', () => {
    for (const device of ['touch', 'pad'] as const) {
      input.take('panel', true);
      (input as unknown as { setDevice(d: string): void }).setDevice(device);
      input.take('panel', false);
      frame();
      expect(asked).toBe(0);
      expect(input.mouseLoose).toBe(false);
      if (device === 'touch') click();
      expect(asked).toBe(0);
    }
  });
});
