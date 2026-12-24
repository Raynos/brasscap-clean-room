// Input hub: merges touch, keyboard+mouse, gamepad, gyro and synthetic
// input into one per-frame snapshot the game reads.
//
//   input.beginFrame(dt);   // poll pad, latch edges, snapshot move/look
//   ...game reads input.moveX / lookX / pressed('jump') ...
//   input.endFrame();       // clear one-frame edges and look deltas
//
// Imports cleanly in node: no DOM access unless `window` exists.

import { ActionState } from './actionState';
import type { Core } from './core';
import { HAS_DOM } from './core';
import { PadInput } from './gamepad';
import { GyroInput, requestGyroPermission } from './gyro';
import { KbmInput } from './kbm';
import { TouchInput } from './touch';
import {
  defaultSettings,
  passes,
  type Action,
  type ButtonOpts,
  type Device,
  type Holder,
  type InputSettings,
} from './types';

export type { Action, ButtonOpts, Device, Holder, InputSettings } from './types';
export { ACTIONS, PANEL_ACTIONS, UI_ACTIONS, defaultSettings, isUiAction } from './types';
export { lookCurve, stickResponse } from './curves';
export { requestGyroPermission } from './gyro';

export interface Input {
  /** Movement, -1..1. y = forward. Already dead-zoned; magnitude <= 1. */
  readonly moveX: number;
  readonly moveY: number;
  /** Look delta accumulated since the last endFrame(), in RADIANS (yaw: + turns right, pitch: + looks up), sensitivity and curves already applied. */
  readonly lookX: number;
  readonly lookY: number;
  /** True while the left stick is pushed to its rim (touch auto-run) or sprint is held. */
  readonly sprinting: boolean;
  readonly device: Device;
  /** Held. A press always reads as down for at least one frame, even a tap shorter than a frame. */
  down(a: Action): boolean;
  /** Went down this frame (or a `repeat` button re-fired). */
  pressed(a: Action): boolean;
  /** Went up this frame. */
  released(a: Action): boolean;
  /** How long the action has been held, seconds (0 if up). */
  heldTime(a: Action): number;

  /** Call once per frame before reading (polls the gamepad, integrates), and once after the game has consumed the frame. */
  beginFrame(dt: number): void;
  endFrame(): void;

  /** Gameplay context changes how raw input maps to look speed. */
  setLookScale(scale: number): void;
  /**
   * Take the input off the player, or give it back, by name (types.ts `Holder`): gameplay is his again
   * when nobody has it, so whoever lets go gives back what was before and never plain "on".
   */
  take(who: Holder, on: boolean): void;
  heldBy(who: Holder): boolean;
  /** Only the scene may read this edge, before returning the controls. */
  readonly sceneStrike: boolean;
  /** The nameless holder (tests, tools): false swallows gameplay actions, UI actions still fire. */
  setEnabled(gameplay: boolean): void;
  readonly enabled: boolean;
  /** Desktop: ask for pointer lock on the canvas (call from a click). */
  attach(canvas: HTMLCanvasElement): void;
  readonly pointerLocked: boolean;
  /** Desktop: in play, and the mouse does not turn the view: the browser has not given it (back) to the game. */
  readonly mouseLoose: boolean;

  /** Touch: the HUD registers its buttons. Returns an unbind function. */
  bindButton(el: HTMLElement, action: Action, opts?: ButtonOpts): () => void;
  /**
   * Touch: where the floating move stick may spawn and how to draw it.
   * Input only writes `transform` (a translate3d prepended to the HUD's own
   * computed transform) and `opacity` ('1' while active, restored on
   * release), plus a `data-active` attribute on the ring. Lay the ring and
   * knob out at their idle spot with CSS (knob centred in the ring, ideally
   * as its child) and hide them with opacity, not display:none, because the
   * rest position is measured when a thumb lands. Buttons get `data-down`
   * while held (or while a toggle is on).
   */
  bindStick(zone: HTMLElement, ring: HTMLElement, knob: HTMLElement): () => void;
  /** Touch: the element whose drags mean "look". */
  bindLookZone(el: HTMLElement): () => void;

  /** Synthetic input for automated play-testing (same paths as real input). */
  inject: {
    move(x: number, y: number): void;
    look(dxRad: number, dyRad: number): void;
    tap(a: Action): void;
    hold(a: Action, down: boolean): void;
  };
  settings: InputSettings;
  /** Ask for motion-sensor access (iOS: call from a tap). Same as the named export. */
  requestGyroPermission(): Promise<boolean>;
}

function guessDevice(): Device {
  if (!HAS_DOM) return 'kbm';
  try {
    if (matchMedia('(pointer: coarse)').matches) return 'touch';
    // ?touch: the phone HUD on a desk, so the words match the buttons on screen
    if (new URLSearchParams(location.search).has('touch')) return 'touch';
  } catch {
    /* ignore */
  }
  return 'kbm';
}

class InputImpl implements Input, Core {
  settings: InputSettings = defaultSettings();
  readonly actions = new ActionState();

  private _device: Device = guessDevice();
  private _enabled = true;
  private readonly holders = new Set<Holder>();
  private _lookScale = 1;
  private pendX = 0;
  private pendY = 0;
  private lx = 0;
  private ly = 0;
  private mx = 0;
  private my = 0;
  private sprint = false;
  private injX = 0;
  private injY = 0;
  private tapSeq = 0;
  private taps: { a: Action; src: string; seen: boolean }[] = [];

  private touch = new TouchInput(this);
  private kbm = new KbmInput(this);
  private pad = new PadInput(this);
  private gyro = new GyroInput(this);

  // --- Core (used by back-ends) --------------------------------------------

  get enabled(): boolean {
    return this._enabled;
  }
  get menu(): boolean {
    return this.holders.has('panel') || this.holders.has('other');
  }
  get lookScale(): number {
    return this._lookScale;
  }
  addLook(yaw: number, pitch: number): void {
    if (!this._enabled) return;
    if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return;
    this.pendX += yaw;
    this.pendY += pitch;
  }
  setDevice(d: Device): void {
    this._device = d;
  }
  tap(a: Action): void {
    const src = `tap:${++this.tapSeq}`;
    this.actions.set(a, src, true);
    this.taps.push({ a, src, seen: false });
  }

  // --- reading -------------------------------------------------------------

  get moveX(): number {
    return this._enabled ? this.mx : 0;
  }
  get moveY(): number {
    return this._enabled ? this.my : 0;
  }
  get lookX(): number {
    return this._enabled ? this.lx : 0;
  }
  get lookY(): number {
    return this._enabled ? this.ly : 0;
  }
  get sprinting(): boolean {
    return this._enabled && this.sprint;
  }
  get device(): Device {
    return this._device;
  }
  get pointerLocked(): boolean {
    return this.kbm.locked;
  }

  get mouseLoose(): boolean {
    return this.kbm.loose;
  }

  private gate(a: Action): boolean {
    return this._enabled || passes(a, this.holders);
  }
  down(a: Action): boolean {
    return this.gate(a) && this.actions.down(a);
  }
  pressed(a: Action): boolean {
    return this.gate(a) && this.actions.pressed(a);
  }
  released(a: Action): boolean {
    // Releases always pass so a held gameplay action can't get "stuck" in
    // game code that waits for its release across a menu.
    return this.actions.released(a);
  }
  heldTime(a: Action): number {
    return this.gate(a) ? this.actions.heldTime(a) : 0;
  }

  // --- frame ---------------------------------------------------------------

  beginFrame(dt: number): void {
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
    this.pad.poll(step);
    this.actions.set('sprint', 'pad:latch', this.pad.sprint);
    this.gyro.sync();
    this.actions.beginFrame(step);
    for (const t of this.taps) t.seen = true;

    this.lx = this.pendX;
    this.ly = this.pendY;
    this.pendX = 0;
    this.pendY = 0;

    let x = this.touch.moveX + this.kbm.moveX + this.pad.moveX + this.injX;
    let y = this.touch.moveY + this.kbm.moveY + this.pad.moveY + this.injY;
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    this.mx = x;
    this.my = y;
    this.sprint = this.touch.sprint || this.actions.down('sprint');
  }

  endFrame(): void {
    this.actions.endFrame();
    this.kbm.endFrame();
    this.lx = 0;
    this.ly = 0;
    // Taps seen by a frame are let go; the game sees `released` next frame.
    const keep: typeof this.taps = [];
    for (const t of this.taps) {
      if (t.seen) this.actions.set(t.a, t.src, false);
      else keep.push(t);
    }
    this.taps = keep;
  }

  // --- context -------------------------------------------------------------

  setLookScale(scale: number): void {
    this._lookScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }

  setEnabled(gameplay: boolean): void {
    this.take('other', !gameplay);
  }

  get sceneStrike(): boolean {
    return this.holders.size === 1 && this.heldBy('scene') && this.actions.pressed('attack');
  }

  heldBy(who: Holder): boolean {
    return this.holders.has(who);
  }

  take(who: Holder, on: boolean): void {
    if (on) this.holders.add(who);
    else this.holders.delete(who);
    const gameplay = this.holders.size === 0;
    if (gameplay === this._enabled) return;
    this._enabled = gameplay;
    if (!gameplay) {
      this.pendX = 0;
      this.pendY = 0;
      this.touch.cancelGameplay();
      this.kbm.exitLock();
    } else {
      this.touch.resume();
      this.kbm.wantLock();
    }
  }

  attach(canvas: HTMLCanvasElement): void {
    this.kbm.attach(canvas);
  }

  bindButton(el: HTMLElement, action: Action, opts?: ButtonOpts): () => void {
    return this.touch.bindButton(el, action, opts);
  }
  bindStick(zone: HTMLElement, ring: HTMLElement, knob: HTMLElement): () => void {
    return this.touch.bindStick(zone, ring, knob);
  }
  bindLookZone(el: HTMLElement): () => void {
    return this.touch.bindLookZone(el);
  }

  requestGyroPermission(): Promise<boolean> {
    return requestGyroPermission();
  }

  inject = {
    move: (x: number, y: number): void => {
      const m = Math.hypot(x, y);
      this.injX = m > 1 ? x / m : x || 0;
      this.injY = m > 1 ? y / m : y || 0;
    },
    /** Radians, added as-is (not scaled by sensitivity or setLookScale). */
    look: (dxRad: number, dyRad: number): void => {
      this.addLook(dxRad, dyRad);
    },
    tap: (a: Action): void => {
      this.tap(a);
    },
    hold: (a: Action, down: boolean): void => {
      this.actions.set(a, 'inject', down);
    },
  };
}

export const input: Input = new InputImpl();

/** Fresh instance (tests, tools). The game uses the `input` singleton. */
export function createInput(): Input {
  return new InputImpl();
}
