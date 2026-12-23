import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAD, padButtonAction, padButtonDown } from './gamepad';
import { ACTIONS, createInput, input, PANEL_ACTIONS, requestGyroPermission, UI_ACTIONS, type Action, type Input } from './index';
import { keyAction, keysToMove } from './kbm';

const DT = 1 / 60;

describe('module', () => {
  it('imports in node without a DOM and exposes a singleton', () => {
    expect(typeof window).toBe('undefined');
    expect(input.moveX).toBe(0);
    expect(input.pointerLocked).toBe(false);
    expect(input.device).toBe('kbm');
    // DOM bindings are no-ops without a DOM.
    expect(typeof input.bindButton({} as HTMLElement, 'jump')).toBe('function');
    expect(() => input.attach({} as HTMLCanvasElement)).not.toThrow();
  });

  it('requestGyroPermission resolves false without a DOM', async () => {
    await expect(requestGyroPermission()).resolves.toBe(false);
  });
});

describe('Input hub (via inject)', () => {
  it('tap is pressed for one frame then released', () => {
    const i = createInput();
    i.inject.tap('jump');
    i.beginFrame(DT);
    expect(i.pressed('jump')).toBe(true);
    expect(i.down('jump')).toBe(true);
    i.endFrame();
    i.beginFrame(DT);
    expect(i.pressed('jump')).toBe(false);
    expect(i.released('jump')).toBe(true);
    expect(i.down('jump')).toBe(false);
    i.endFrame();
  });

  it('tap injected mid-frame shows up next frame', () => {
    const i = createInput();
    i.beginFrame(DT);
    i.inject.tap('dodge');
    expect(i.pressed('dodge')).toBe(false);
    i.endFrame();
    i.beginFrame(DT);
    expect(i.pressed('dodge')).toBe(true);
    i.endFrame();
  });

  it('hold reports heldTime', () => {
    const i = createInput();
    i.inject.hold('attack', true);
    for (let n = 0; n < 31; n++) {
      i.beginFrame(DT);
      i.endFrame();
    }
    i.beginFrame(DT);
    expect(i.heldTime('attack')).toBeCloseTo(31 * DT);
    i.endFrame();
    i.inject.hold('attack', false);
    i.beginFrame(DT);
    expect(i.released('attack')).toBe(true);
    expect(i.heldTime('attack')).toBe(0);
  });

  it('look accumulates until endFrame and is cleared after', () => {
    const i = createInput();
    i.inject.look(0.1, -0.05);
    i.inject.look(0.1, 0);
    i.beginFrame(DT);
    expect(i.lookX).toBeCloseTo(0.2);
    expect(i.lookY).toBeCloseTo(-0.05);
    i.endFrame();
    expect(i.lookX).toBe(0);
    i.beginFrame(DT);
    expect(i.lookX).toBe(0);
  });

  it('move is clamped to the unit disc', () => {
    const i = createInput();
    i.inject.move(1, 1);
    i.beginFrame(DT);
    expect(Math.hypot(i.moveX, i.moveY)).toBeCloseTo(1);
    i.endFrame();
    i.inject.move(0.3, 0);
    i.beginFrame(DT);
    expect(i.moveX).toBeCloseTo(0.3);
  });

  it('sprinting follows the sprint action', () => {
    const i = createInput();
    i.inject.hold('sprint', true);
    i.beginFrame(DT);
    expect(i.sprinting).toBe(true);
    i.endFrame();
    i.inject.hold('sprint', false);
    i.beginFrame(DT);
    expect(i.sprinting).toBe(false);
  });

  it('setEnabled(false) swallows gameplay but lets UI actions through', () => {
    const i = createInput();
    i.setEnabled(false);
    i.inject.tap('jump');
    i.inject.tap('map');
    i.inject.move(0, 1);
    i.inject.look(1, 1);
    i.beginFrame(DT);
    expect(i.pressed('jump')).toBe(false);
    expect(i.down('jump')).toBe(false);
    expect(i.pressed('map')).toBe(true);
    expect(i.moveY).toBe(0);
    expect(i.lookX).toBe(0);
    i.endFrame();
    i.setEnabled(true);
    i.beginFrame(DT);
    expect(i.moveY).toBe(1);
    // Look gathered while the menu was open does not jerk the camera.
    expect(i.lookX).toBe(0);
    i.endFrame();
  });

  it('setLookScale ignores junk values', () => {
    const i = createInput();
    expect(() => i.setLookScale(NaN)).not.toThrow();
    expect(() => i.setLookScale(0.4)).not.toThrow();
  });
});

describe('who has the input', () => {
  /** Which of `list` read as pressed when each is tapped alone. */
  const heard = (i: Input, list: readonly Action[]): Action[] =>
    list.filter((a) => {
      i.inject.tap(a);
      i.beginFrame(DT);
      const yes = i.pressed(a) || i.down(a);
      i.endFrame();
      i.beginFrame(DT);
      i.endFrame();
      return yes;
    });

  it('lets only a scene see an attack, and never through the pause menu', () => {
    const i = createInput();
    i.take('scene', true);
    i.inject.tap('attack');
    i.beginFrame(DT);
    expect(i.sceneStrike).toBe(true);
    expect(i.pressed('attack')).toBe(false);
    i.take('panel', true);
    expect(i.sceneStrike).toBe(false);
    i.take('panel', false);
    i.take('scene', false);
    expect(i.sceneStrike).toBe(false);
    expect(i.pressed('attack')).toBe(true);
    i.endFrame();
  });

  it('a panel leaves every UI action, a scene only its skip and pause, a page or the title only their buttons', () => {
    const i = createInput();
    expect(heard(i, ACTIONS)).toEqual(ACTIONS);
    i.take('panel', true);
    expect(heard(i, ACTIONS)).toEqual(ACTIONS.filter((a) => UI_ACTIONS.has(a)));
    i.take('panel', false);
    i.take('scene', true);
    expect(heard(i, ACTIONS)).toEqual(['pause', 'confirm', 'cancel']);
    // (nor from inside the scene's own pause menu)
    i.take('panel', true);
    expect(heard(i, ACTIONS)).toEqual(['pause', 'confirm', 'cancel']);
    i.take('panel', false);
    i.take('scene', false);
    for (const who of ['sheet', 'title'] as const) {
      i.take(who, true);
      expect(heard(i, ACTIONS), who).toEqual(['confirm', 'cancel']);
      i.take(who, false);
    }
    expect(heard(i, ACTIONS)).toEqual(ACTIONS);
  });

  it.each([...PANEL_ACTIONS, 'pause'] as Action[])('closing what %s opened gives back what was before, never plain "on"', () => {
    const i = createInput();
    // in the middle of a scene: still the scene's
    i.take('scene', true);
    i.take('panel', true);
    i.take('panel', false);
    expect(i.enabled).toBe(false);
    expect(i.heldBy('scene')).toBe(true);
    // a scene that begins while one is up, and the panel put away by it
    i.take('scene', false);
    expect(i.enabled).toBe(true);
    i.take('panel', true);
    i.take('scene', true);
    i.take('panel', false);
    expect(i.enabled).toBe(false);
    i.take('scene', false);
    expect(i.enabled).toBe(true);
    // letting go twice, or of what was never held, gives nobody anything
    i.take('scene', true);
    i.take('panel', false);
    i.setEnabled(true);
    expect(i.enabled).toBe(false);
  });
});

describe('gamepad polling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function fakePad(over: { axes?: number[]; pressed?: number[]; values?: Record<number, number> } = {}): Gamepad {
    const buttons = Array.from({ length: 17 }, (_, i) => {
      const value = over.values?.[i] ?? (over.pressed?.includes(i) ? 1 : 0);
      return { pressed: value > 0.5 || !!over.pressed?.includes(i), touched: false, value };
    });
    return {
      id: 'fake',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: over.axes ?? [0, 0, 0, 0],
      buttons,
    } as unknown as Gamepad;
  }

  it('maps sticks and buttons and switches device', () => {
    let pad = fakePad({ axes: [0, -1, 1, 0], pressed: [PAD.A] });
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    const i = createInput();
    i.beginFrame(DT);
    expect(i.device).toBe('pad');
    expect(i.moveY).toBeCloseTo(1);
    expect(i.moveX).toBeCloseTo(0);
    expect(i.lookX).toBeGreaterThan(0);
    expect(i.pressed('jump')).toBe(true);
    i.endFrame();

    pad = fakePad({ values: { [PAD.RT]: 0.25 } });
    i.beginFrame(DT);
    expect(i.released('jump')).toBe(true);
    expect(i.down('attack')).toBe(false); // below trigger threshold
    i.endFrame();

    pad = fakePad({ values: { [PAD.RT]: 0.6 } });
    i.beginFrame(DT);
    expect(i.pressed('attack')).toBe(true);
    i.endFrame();
  });

  it('L3 latches sprint until the stick returns to centre', () => {
    let pad = fakePad({ axes: [0, -1, 0, 0], pressed: [PAD.L3] });
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    const i = createInput();
    i.beginFrame(DT);
    expect(i.sprinting).toBe(true);
    i.endFrame();
    pad = fakePad({ axes: [0, -1, 0, 0] });
    i.beginFrame(DT);
    expect(i.sprinting).toBe(true);
    i.endFrame();
    pad = fakePad({ axes: [0, 0, 0, 0] });
    i.beginFrame(DT);
    expect(i.sprinting).toBe(false);
    i.endFrame();
  });

  it('A/B confirm/cancel while a menu is open', () => {
    const pad = fakePad({ pressed: [PAD.A] });
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    const i = createInput();
    i.setEnabled(false);
    i.beginFrame(DT);
    expect(i.pressed('confirm')).toBe(true);
    expect(i.pressed('jump')).toBe(false);
  });

  it('a disconnected pad releases its buttons', () => {
    let list: Gamepad[] = [fakePad({ pressed: [PAD.RT] })];
    vi.stubGlobal('navigator', { getGamepads: () => list });
    const i = createInput();
    i.beginFrame(DT);
    expect(i.down('attack')).toBe(true);
    i.endFrame();
    list = [];
    i.beginFrame(DT);
    expect(i.released('attack')).toBe(true);
  });
});

describe('mappings', () => {
  it('keyboard', () => {
    expect(keyAction('Space', true)).toBe('jump');
    expect(keyAction('AltLeft', true)).toBe('dodge');
    expect(keyAction('KeyC', true)).toBe('dodge');
    expect(keyAction('KeyI', true)).toBe('bags');
    expect(keyAction('Escape', true)).toBe('pause');
    expect(keyAction('Escape', false)).toBe('cancel');
    expect(keyAction('KeyZ', true)).toBeNull();
  });

  it('keyboard move vector', () => {
    expect(keysToMove(['KeyW'])).toEqual({ x: 0, y: 1 });
    const d = keysToMove(['KeyW', 'KeyD']);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
    expect(keysToMove(['KeyW', 'KeyS'])).toEqual({ x: 0, y: 0 });
    expect(keysToMove(['KeyW', 'ArrowUp'])).toEqual({ x: 0, y: 1 });
  });

  it('pad', () => {
    expect(padButtonAction(PAD.A, true)).toBe('jump');
    expect(padButtonAction(PAD.A, false)).toBe('confirm');
    expect(padButtonAction(PAD.B, false)).toBe('cancel');
    expect(padButtonAction(PAD.LEFT, true)).toBe('reload');
    expect(padButtonAction(PAD.START, true)).toBe('pause');
    expect(padButtonAction(PAD.SELECT, true)).toBe('map');
    expect(padButtonAction(PAD.L3, true)).toBeNull();
  });

  it('trigger hysteresis', () => {
    expect(padButtonDown(false, 0.25, false, 0.3, true)).toBe(false);
    expect(padButtonDown(false, 0.35, false, 0.3, true)).toBe(true);
    expect(padButtonDown(true, 0.25, false, 0.3, true)).toBe(true);
    expect(padButtonDown(true, 0.15, false, 0.3, true)).toBe(false);
    expect(padButtonDown(false, 0, true, 0.3, false)).toBe(true);
  });
});
