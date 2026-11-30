import { describe, expect, it } from 'vitest';
import { ActionState } from './actionState';

const DT = 1 / 60;

function frame(s: ActionState, dt = DT) {
  s.beginFrame(dt);
  const snap = {
    down: s.down('jump'),
    pressed: s.pressed('jump'),
    released: s.released('jump'),
    held: s.heldTime('jump'),
  };
  s.endFrame();
  return snap;
}

describe('ActionState edges', () => {
  it('press, hold, release produce one-frame edges', () => {
    const s = new ActionState();
    s.set('jump', 'k', true);
    expect(frame(s)).toEqual({ down: true, pressed: true, released: false, held: 0 });
    const f2 = frame(s);
    expect(f2.down).toBe(true);
    expect(f2.pressed).toBe(false);
    expect(f2.held).toBeCloseTo(DT);
    expect(frame(s).held).toBeCloseTo(2 * DT);
    s.set('jump', 'k', false);
    expect(frame(s)).toEqual({ down: false, pressed: false, released: true, held: 0 });
    expect(frame(s)).toEqual({ down: false, pressed: false, released: false, held: 0 });
  });

  it('a tap shorter than a frame is never lost: down+pressed, then released next frame', () => {
    const s = new ActionState();
    s.set('jump', 'k', true);
    s.set('jump', 'k', false);
    expect(frame(s)).toEqual({ down: true, pressed: true, released: false, held: 0 });
    expect(frame(s)).toEqual({ down: false, pressed: false, released: true, held: 0 });
    expect(frame(s).released).toBe(false);
  });

  it('release + re-press within one frame reports both edges and stays down', () => {
    const s = new ActionState();
    s.set('jump', 'k', true);
    frame(s);
    frame(s);
    s.set('jump', 'k', false);
    s.set('jump', 'k', true);
    const f = frame(s);
    expect(f).toEqual({ down: true, pressed: true, released: true, held: 0 });
  });

  it('release, re-press, release within one frame: press now, release next frame', () => {
    const s = new ActionState();
    s.set('jump', 'k', true);
    frame(s);
    s.set('jump', 'k', false);
    s.set('jump', 'k', true);
    s.set('jump', 'k', false);
    expect(frame(s)).toMatchObject({ down: true, pressed: true, released: true });
    expect(frame(s)).toMatchObject({ down: false, pressed: false, released: true });
  });

  it('multiple sources: down while any holds, one press, one release', () => {
    const s = new ActionState();
    s.set('jump', 'key', true);
    expect(frame(s).pressed).toBe(true);
    s.set('jump', 'pad', true);
    expect(frame(s)).toMatchObject({ down: true, pressed: false });
    s.set('jump', 'key', false);
    expect(frame(s)).toMatchObject({ down: true, released: false });
    s.set('jump', 'pad', false);
    expect(frame(s)).toMatchObject({ down: false, released: true });
  });

  it('setting the same source twice is idempotent', () => {
    const s = new ActionState();
    s.set('jump', 'k', true);
    s.set('jump', 'k', true);
    frame(s);
    s.set('jump', 'k', false);
    expect(frame(s).released).toBe(true);
    s.set('jump', 'k', false);
    expect(frame(s).released).toBe(false);
  });

  it('edges persist until consumed by a frame (events between frames)', () => {
    const s = new ActionState();
    s.set('jump', 'k', true);
    // No frame yet: nothing visible.
    expect(s.pressed('jump')).toBe(false);
    s.beginFrame(DT);
    expect(s.pressed('jump')).toBe(true);
    // Input arriving mid-frame is held for the next frame, not cleared.
    s.set('jump', 'k', false);
    s.endFrame();
    expect(s.pressed('jump')).toBe(false);
    s.beginFrame(DT);
    expect(s.released('jump')).toBe(true);
  });

  it('releaseSources releases by prefix', () => {
    const s = new ActionState();
    s.set('jump', 'key:Space', true);
    s.set('attack', 'mouse:0', true);
    frame(s);
    s.releaseSources('key:');
    s.beginFrame(DT);
    expect(s.released('jump')).toBe(true);
    expect(s.down('attack')).toBe(true);
    s.endFrame();
    s.releaseSources();
    s.beginFrame(DT);
    expect(s.released('attack')).toBe(true);
  });

  it('actions are independent', () => {
    const s = new ActionState();
    s.set('attack', 'm', true);
    s.beginFrame(DT);
    expect(s.pressed('attack')).toBe(true);
    expect(s.pressed('jump')).toBe(false);
    expect(s.down('aim')).toBe(false);
  });
});

describe('ActionState repeat', () => {
  it('re-fires pressed every interval while held', () => {
    const s = new ActionState();
    s.set('jump', 'btn', true, 0.1);
    const presses: number[] = [];
    for (let i = 0; i < 30; i++) {
      // 0.5 s at 60 fps
      if (frame(s).pressed) presses.push(i);
    }
    // Initial press at frame 0, then every 6 frames (0.1 s).
    expect(presses[0]).toBe(0);
    expect(presses.length).toBeGreaterThanOrEqual(5);
    expect(presses.length).toBeLessThanOrEqual(6);
    for (let i = 2; i < presses.length; i++) {
      expect(presses[i]! - presses[i - 1]!).toBeGreaterThanOrEqual(5);
      expect(presses[i]! - presses[i - 1]!).toBeLessThanOrEqual(7);
    }
  });

  it('a long hitch fires at most one repeat per frame', () => {
    const s = new ActionState();
    s.set('jump', 'btn', true, 0.1);
    frame(s);
    expect(frame(s, 1.0).pressed).toBe(true);
    // No backlog of the other nine.
    expect(frame(s, 0.01).pressed).toBe(false);
  });

  it('no repeat source = no repeat; stops on release', () => {
    const s = new ActionState();
    s.set('jump', 'k', true);
    frame(s);
    for (let i = 0; i < 60; i++) expect(frame(s).pressed).toBe(false);
    const r = new ActionState();
    r.set('jump', 'b', true, 0.05);
    frame(r);
    r.set('jump', 'b', false);
    expect(frame(r, 0.2)).toMatchObject({ pressed: false, released: true });
  });
});

describe('ActionState toggle', () => {
  it('tap on, tap off', () => {
    const s = new ActionState();
    expect(s.toggle('jump', 'tog')).toBe(true);
    expect(frame(s)).toMatchObject({ down: true, pressed: true });
    for (let i = 0; i < 5; i++) expect(frame(s).down).toBe(true);
    expect(s.toggle('jump', 'tog')).toBe(false);
    expect(frame(s)).toMatchObject({ down: false, released: true });
  });

  it('toggle and a hold source combine', () => {
    const s = new ActionState();
    s.toggle('jump', 'tog');
    frame(s);
    s.set('jump', 'key', true);
    s.toggle('jump', 'tog');
    expect(frame(s)).toMatchObject({ down: true, released: false });
    expect(s.holds('jump', 'key')).toBe(true);
    expect(s.holds('jump', 'tog')).toBe(false);
  });
});
