// Gamepad (W3C "standard" mapping), polled once per frame.

import type { Core } from './core';
import { padLookStep, stickResponse } from './curves';
import type { Action } from './types';

/** Standard-mapping button indices. */
export const PAD = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7,
  SELECT: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15, HOME: 16,
} as const;

/**
 * Action for a pad button given gameplay/menu state. In menus A confirms and
 * B cancels; in gameplay they jump and dodge. L3 (sprint) is handled as a
 * latch by PadInput and is not listed here.
 */
export function padButtonAction(index: number, gameplay: boolean): Action | null {
  switch (index) {
    case PAD.A: return gameplay ? 'jump' : 'confirm';
    case PAD.B: return gameplay ? 'dodge' : 'cancel';
    case PAD.X: return 'interact';
    case PAD.Y: return 'holster';
    case PAD.LB: return 'skill1';
    case PAD.RB: return 'skill2';
    case PAD.LT: return 'aim';
    case PAD.RT: return 'attack';
    case PAD.SELECT: return 'map';
    case PAD.START: return 'pause';
    case PAD.R3: return 'mount';
    case PAD.UP: return 'heal';
    case PAD.DOWN: return 'lariat';
    case PAD.LEFT: return 'reload';
    case PAD.RIGHT: return 'dynamite';
    default: return null;
  }
}

/** Trigger/button hysteresis: analog buttons press above `t`, release below 0.7t. */
export function padButtonDown(was: boolean, value: number, pressedFlag: boolean, t: number, analog: boolean): boolean {
  if (!analog) return pressedFlag;
  return was ? value > t * 0.7 : value > t;
}

const NONE: readonly (Gamepad | null)[] = [];
/** Whether there may be a pad: once at the start (one held before the page was there), and from when the browser says so till none is left. */
let maybe = true;
let told = false;
/** The pads there are. The browser is not asked while it has told of none: it makes a fresh list at every asking. */
export function pads(): readonly (Gamepad | null)[] {
  if (!told && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    told = true;
    window.addEventListener('gamepadconnected', () => (maybe = true));
  }
  if (!maybe) return NONE;
  let list = NONE;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') list = navigator.getGamepads();
  } catch {
    // (blocked by permissions policy)
  }
  // (where nothing will tell, it is asked every time)
  if (told) maybe = Array.prototype.some.call(list, (p: Gamepad | null) => !!p?.connected);
  return list;
}

interface PadState {
  /** button index -> action held (null = none) */
  held: Map<number, Action | null>;
  sprint: boolean;
  fullTime: number;
}

export class PadInput {
  moveX = 0;
  moveY = 0;
  /** L3 sprint latch on any pad. */
  sprint = false;
  connected = false;

  private pads = new Map<number, PadState>();

  constructor(private core: Core) {}

  poll(dt: number): void {
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
    const list = pads();
    if (!list.length && !this.pads.size) {
      this.connected = false;
      return;
    }
    const seen = new Set<number>();
    for (const gp of list) {
      if (!gp || !gp.connected) continue;
      seen.add(gp.index);
      this.pollPad(gp, dt);
    }
    for (const idx of [...this.pads.keys()]) {
      if (!seen.has(idx)) {
        this.core.actions.releaseSources(`pad${idx}:`);
        this.pads.delete(idx);
      }
    }
    this.connected = seen.size > 0;
    const m = Math.hypot(this.moveX, this.moveY);
    if (m > 1) {
      this.moveX /= m;
      this.moveY /= m;
    }
  }

  private pollPad(gp: Gamepad, dt: number): void {
    let st = this.pads.get(gp.index);
    if (!st) {
      st = { held: new Map(), sprint: false, fullTime: 0 };
      this.pads.set(gp.index, st);
    }
    const s = this.core.settings;
    const gameplay = this.core.enabled;
    let active = false;

    const ax = (i: number) => {
      const v = gp.axes[i];
      return typeof v === 'number' && Number.isFinite(v) ? v : 0;
    };

    // Left stick: move.
    const mv = stickResponse(ax(0), -ax(1), s.padMoveDeadZone, 1);
    if (mv.raw > 0.5) active = true;
    this.moveX += mv.x;
    this.moveY += mv.y;

    // Right stick: look.
    const lx = ax(2);
    const ly = ax(3);
    if (Math.hypot(lx, ly) > 0.5) active = true;
    const look = padLookStep(lx, ly, dt, st.fullTime, {
      deadZone: s.padLookDeadZone,
      curve: s.padLookCurve,
      rateH: s.padLookH,
      rateV: s.padLookV,
      accel: s.padAccel,
      accelDelay: s.padAccelDelay,
      accelRamp: s.padAccelRamp,
    });
    st.fullTime = look.fullTime;

    // Buttons.
    for (let i = 0; i < gp.buttons.length; i++) {
      const b = gp.buttons[i]!;
      const analog = i === PAD.LT || i === PAD.RT;
      const was = st.held.has(i);
      const now = padButtonDown(was, b.value, b.pressed, s.padTrigger, analog);
      if (now === was) continue;
      if (now) {
        active = true;
        if (i === PAD.L3) {
          st.sprint = !st.sprint;
          st.held.set(i, null);
          continue;
        }
        const a = padButtonAction(i, gameplay);
        st.held.set(i, a);
        if (a) this.core.actions.set(a, `pad${gp.index}:${i}`, true);
      } else {
        const a = st.held.get(i) ?? null;
        st.held.delete(i);
        if (a) this.core.actions.set(a, `pad${gp.index}:${i}`, false);
      }
    }

    // Sprint latch ends when the stick comes back to centre.
    if (mv.raw < 0.3) st.sprint = false;
    if (st.sprint) this.sprint = true;

    if (active) this.core.setDevice('pad');
    if (look.dx !== 0 || look.dy !== 0) {
      const k = this.core.lookScale;
      this.core.addLook(look.dx * k, look.dy * k * (s.invertY ? -1 : 1));
    }
  }
}
