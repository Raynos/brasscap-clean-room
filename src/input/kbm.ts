// Keyboard + mouse. Mouse look only under pointer lock (raw movementX/Y).

import type { Core } from './core';
import { HAS_DOM, nowMs } from './core';
import { isMouseSpike } from './curves';
import type { Action } from './types';

/** Fixed key -> action bindings (KeyboardEvent.code). */
export const KEY_ACTIONS: Readonly<Record<string, Action>> = {
  Space: 'jump',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyC: 'dodge',
  AltLeft: 'dodge',
  KeyQ: 'skill1',
  KeyE: 'skill2',
  KeyR: 'reload',
  KeyF: 'interact',
  KeyX: 'holster',
  Digit1: 'melee',
  Digit2: 'ranged',
  KeyG: 'dynamite',
  KeyT: 'lariat',
  KeyH: 'heal',
  KeyV: 'mount',
  KeyM: 'map',
  KeyB: 'bags',
  KeyI: 'bags',
  KeyJ: 'quests',
  KeyK: 'character',
  KeyL: 'chat',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
};

const MOVE_KEYS: Readonly<Record<string, [number, number]>> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/**
 * Action for a key press given the gameplay/menu state. Escape pauses during
 * gameplay and cancels while a menu is open.
 */
export function keyAction(code: string, gameplay: boolean): Action | null {
  if (code === 'Escape') return gameplay ? 'pause' : 'cancel';
  return KEY_ACTIONS[code] ?? null;
}

/** Keyboard move vector from a set of held codes; diagonals normalised. */
export function keysToMove(held: Iterable<string>): { x: number; y: number } {
  let x = 0;
  let y = 0;
  const seen = new Set<string>();
  for (const c of held) {
    const v = MOVE_KEYS[c];
    if (!v) continue;
    // W and ArrowUp together still mean "forward", not "double forward".
    const key = `${v[0]},${v[1]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    x += v[0];
    y += v[1];
  }
  const m = Math.hypot(x, y);
  return m > 1 ? { x: x / m, y: y / m } : { x, y };
}

function isTyping(t: EventTarget | null): boolean {
  if (!t || typeof HTMLElement === 'undefined' || !(t instanceof HTMLElement)) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
}

/** Something with a click of its own: a button, a link, a field. */
function onControl(t: EventTarget | null): boolean {
  const e = t as Element | null;
  return typeof e?.closest === 'function' && !!e.closest('button, a, input, textarea, select, [role="button"]');
}

export class KbmInput {
  moveX = 0;
  moveY = 0;

  private keys = new Map<string, Action | null>();
  private canvas: HTMLCanvasElement | null = null;
  private lockedFlag = false;
  private skipNextMove = false;
  private lastMoveMag = 0;
  private wheelAcc = 0;
  private wheelAt = 0;
  private wheelLastEvt = 0;
  private releasingLock = false;
  /** The hands are free again, or a key was pressed with the mouse loose: ask for it at the end of this frame. */
  private askLock = false;
  private lastPauseAt = -1e9;

  constructor(private core: Core) {
    if (!HAS_DOM) return;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.releaseAll);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') this.releaseAll();
    });
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('wheel', this.onWheel, { passive: false });
    document.addEventListener('pointerlockchange', this.onLockChange);
    document.addEventListener('pointerlockerror', () => {
      this.lockedFlag = false;
    });
  }

  get locked(): boolean {
    return HAS_DOM && this.canvas !== null && document.pointerLockElement === this.canvas;
  }

  /** In play at a desk with the mouse loose: it does not turn the view until a click or a key gets it back. */
  get loose(): boolean {
    const c = this.canvas;
    return HAS_DOM && !!c && !this.locked && this.core.enabled && this.core.device === 'kbm' && typeof c.requestPointerLock === 'function';
  }

  attach(canvas: HTMLCanvasElement): void {
    if (!HAS_DOM) return;
    if (this.canvas !== canvas) {
      this.canvas = canvas;
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('mousedown', (e) => {
        if (e.button === 1) e.preventDefault();
      });
    }
    this.requestLock();
  }

  /** The last who held the hands let go: the mouse turns the view again. */
  wantLock(): void {
    this.askLock = true;
  }

  /**
   * After the game has had its frame, so a key that shut one page and opened the next asks for nothing. The press
   * that shut it still counts as the player's own for the browser; where it refuses all the same (for about a
   * second after Escape took the mouse from the game), the next key or click asks again. Not while Escape is
   * down: given the mouse then, Chrome took the rest of the same press for "let go", and the pause menu came up.
   */
  endFrame(): void {
    if (!this.askLock || this.keys.has('Escape')) return;
    this.askLock = false;
    if (this.loose) this.requestLock();
  }

  private requestLock(): void {
    const c = this.canvas;
    if (!c || this.locked || !this.core.enabled) return;
    if (typeof c.requestPointerLock !== 'function') return;
    // Phones: only lock if a real mouse is around.
    if (this.core.device === 'touch' && !matchMedia('(any-pointer: fine)').matches) return;
    const fallback = () => {
      try {
        const p2 = c.requestPointerLock() as unknown as Promise<void> | undefined;
        if (p2 && typeof p2.catch === 'function') p2.catch(() => {});
      } catch {
        /* ignore */
      }
    };
    try {
      // Raw, un-accelerated movement where the browser supports it.
      const p = (c.requestPointerLock as (o?: object) => Promise<void> | undefined)({ unadjustedMovement: true });
      if (p && typeof p.catch === 'function') {
        p.catch((err: unknown) => {
          if ((err as { name?: string })?.name === 'NotSupportedError') fallback();
        });
      }
    } catch {
      fallback();
    }
  }

  /** Let go of the mouse (menu opened). */
  exitLock(): void {
    if (!HAS_DOM || !this.locked) return;
    this.releasingLock = true;
    document.exitPointerLock?.();
  }

  private onLockChange = () => {
    const now = this.locked;
    if (now && !this.lockedFlag) {
      this.skipNextMove = true; // Chromium: first delta after lock is junk.
      this.lastMoveMag = 0;
    }
    if (!now && this.lockedFlag) {
      this.core.actions.releaseSources('mouse:');
      // The browser eats the Escape that leaves pointer lock; treat an
      // unrequested unlock during gameplay as a pause request.
      if (!this.releasingLock && this.core.enabled) this.pause();
    }
    // Granted after a page had opened: the page needs the pointer. Let go for a page that is shut by now: ask again.
    if (now && !this.core.enabled) this.exitLock();
    else {
      if (!now && this.releasingLock) this.askLock = true;
      this.releasingLock = false;
    }
    this.lockedFlag = now;
  };

  private pause(): void {
    const t = nowMs();
    if (t - this.lastPauseAt < 300) return;
    this.lastPauseAt = t;
    this.core.tap('pause');
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (isTyping(e.target)) return;
    if (e.metaKey || e.ctrlKey) return; // browser / OS shortcuts
    const code = e.code;
    const mapped = code in MOVE_KEYS || code === 'Escape' || code in KEY_ACTIONS;
    if (!mapped) return;
    if (code !== 'Escape' || this.core.enabled) e.preventDefault();
    if (e.repeat || this.keys.has(code)) return;
    this.core.setDevice('kbm');
    let a = keyAction(code, !this.core.menu);
    if (a === 'pause') {
      // Some browsers deliver the Escape that also released pointer lock,
      // which already produced a pause.
      const t = nowMs();
      if (t - this.lastPauseAt < 300) a = null;
      else this.lastPauseAt = t;
    }
    if (code !== 'Escape' && this.loose) this.askLock = true;
    this.keys.set(code, a);
    if (a) this.core.actions.set(a, `key:${code}`, true);
    this.updateMove();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    if (!this.keys.has(code)) return;
    const a = this.keys.get(code) ?? null;
    this.keys.delete(code);
    if (a) this.core.actions.set(a, `key:${code}`, false);
    this.updateMove();
  };

  private updateMove(): void {
    const m = keysToMove(this.keys.keys());
    this.moveX = m.x;
    this.moveY = m.y;
  }

  releaseAll = () => {
    this.keys.clear();
    this.core.actions.releaseSources('key:');
    this.core.actions.releaseSources('mouse:');
    this.moveX = 0;
    this.moveY = 0;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.locked) return;
    const dx = e.movementX || 0;
    const dy = e.movementY || 0;
    if (this.skipNextMove) {
      this.skipNextMove = false;
      return;
    }
    const s = this.core.settings;
    if (isMouseSpike(dx, dy, this.lastMoveMag, s.mouseSpikePx)) return;
    const mag = Math.hypot(dx, dy);
    this.lastMoveMag = mag;
    if (mag === 0) return;
    if (mag > 1) this.core.setDevice('kbm');
    const k = s.mouseSens * this.core.lookScale;
    const inv = s.invertY ? -1 : 1;
    this.core.addLook(dx * k, -dy * k * s.mouseSensV * inv);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.locked) {
      // A click anywhere but on a button gets the mouse back (the click itself is not an attack).
      // (a finger makes mouse events too, and has no use for it)
      if (this.core.enabled && this.core.device !== 'touch' && !onControl(e.target)) this.requestLock();
      return;
    }
    const a: Action | null = e.button === 0 ? 'attack' : e.button === 2 ? 'aim' : null;
    if (!a) return;
    e.preventDefault();
    this.core.setDevice('kbm');
    this.core.actions.set(a, `mouse:${e.button}`, true);
  };

  private onMouseUp = (e: MouseEvent) => {
    const a: Action | null = e.button === 0 ? 'attack' : e.button === 2 ? 'aim' : null;
    if (a) this.core.actions.set(a, `mouse:${e.button}`, false);
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.locked || !this.core.enabled) return;
    e.preventDefault();
    const t = nowMs();
    // Trackpads stream many small deltas (plus inertia): accumulate, then
    // cycle once per gesture step with a cooldown.
    if (t - this.wheelLastEvt > 250) this.wheelAcc = 0;
    this.wheelLastEvt = t;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    this.wheelAcc += e.deltaY * unit;
    if (Math.abs(this.wheelAcc) >= 40 && t - this.wheelAt > 180) {
      this.wheelAcc = 0;
      this.wheelAt = t;
      this.core.setDevice('kbm');
      this.core.tap('ranged');
    }
  };
}
