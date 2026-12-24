// Touch (and any pointer) input: HUD buttons, the floating move stick and the
// look zone. Built on Pointer Events with pointer capture; every finger is
// owned by exactly one thing (a button, the stick or a look drag) from
// pointerdown to pointerup/cancel, so a finger that lands on a button can
// never turn into a look drag unless the button asked for it.

import type { Core } from './core';
import { HAS_DOM } from './core';
import {
  clampSpawn,
  lookCurve,
  speedEma,
  sprintLatch,
  stickFollow,
  stickResponse,
} from './curves';
import type { Action, ButtonOpts } from './types';

interface LookTrack {
  lastX: number;
  lastY: number;
  lastT: number;
  /** EMA finger speed, CSS px/s (drives acceleration only). */
  speed: number;
  startX: number;
  startY: number;
  /** Movement needed before deltas count (fire-button slop). */
  slop: number;
  live: boolean;
}

interface ButtonBinding {
  id: number;
  el: HTMLElement;
  action: Action;
  opts: ButtonOpts;
  pointers: number;
}

interface StickBinding {
  zone: HTMLElement;
  ring: HTMLElement;
  knob: HTMLElement;
  ringT0: string;
  knobT0: string;
  ringO0: string;
  knobO0: string;
}

interface StickState {
  bind: StickBinding;
  baseX: number;
  baseY: number;
  lastX: number;
  lastY: number;
  restRingX: number;
  restRingY: number;
  restKnobX: number;
  restKnobY: number;
  ringBaseT: string;
  knobBaseT: string;
  knobInRing: boolean;
}

type Owner =
  | { kind: 'button'; el: HTMLElement; b: ButtonBinding; act: Action; src: string | null; look: LookTrack | null; touch: boolean }
  | { kind: 'stick'; el: HTMLElement; st: StickState; touch: boolean }
  | { kind: 'look'; el: HTMLElement; look: LookTrack; touch: boolean };

/** The thumb left the stick less than `within` ms ago: its way is held `hold` ms more for a dodge. */
export const STICK_CARRY = { within: 600, hold: 180 } as const;

let bindingSeq = 0;

function newLook(e: PointerEvent, slop: number): LookTrack {
  return {
    lastX: e.clientX,
    lastY: e.clientY,
    lastT: e.timeStamp,
    speed: 0,
    startX: e.clientX,
    startY: e.clientY,
    slop,
    live: slop <= 0,
  };
}

function isTouchLike(e: PointerEvent): boolean {
  return e.pointerType === 'touch' || e.pointerType === 'pen';
}

function samples(e: PointerEvent): PointerEvent[] {
  // Coalesced events give every hardware sample since the last dispatch:
  // better speed estimates and exact sub-pixel paths.
  const fn = (e as PointerEvent & { getCoalescedEvents?: () => PointerEvent[] }).getCoalescedEvents;
  if (typeof fn === 'function') {
    try {
      const list = fn.call(e);
      if (list && list.length) return list;
    } catch {
      /* some browsers throw for untrusted events */
    }
  }
  return [e];
}

/** Make an element safe for game touches on iOS Safari. */
function hardenElement(el: HTMLElement): () => void {
  const s = el.style as CSSStyleDeclaration & Record<string, string>;
  const prev = {
    touchAction: s.touchAction,
    userSelect: s.userSelect,
    webkitUserSelect: s['webkitUserSelect'] ?? '',
    webkitTouchCallout: s['webkitTouchCallout'] ?? '',
    webkitTapHighlightColor: s['webkitTapHighlightColor'] ?? '',
  };
  s.touchAction = 'none';
  s.userSelect = 'none';
  s['webkitUserSelect'] = 'none';
  s['webkitTouchCallout'] = 'none';
  s['webkitTapHighlightColor'] = 'transparent';
  return () => {
    s.touchAction = prev.touchAction;
    s.userSelect = prev.userSelect;
    s['webkitUserSelect'] = prev.webkitUserSelect;
    s['webkitTouchCallout'] = prev.webkitTouchCallout;
    s['webkitTapHighlightColor'] = prev.webkitTapHighlightColor;
  };
}

const prevent = (e: Event) => {
  if (e.cancelable) e.preventDefault();
};

export class TouchInput {
  /** Stick output, already dead-zoned and curved; y = forward. */
  moveX = 0;
  moveY = 0;
  sprint = false;

  private owners = new Map<number, Owner>();
  private globalsInstalled = false;
  private short = 402;
  private landscape = false;

  constructor(private core: Core) {
    if (HAS_DOM) this.measure();
  }

  /** Short side of the layout viewport in CSS px (normalises look speed). */
  shortSide(): number {
    return this.short;
  }

  private measure(): void {
    const w = window.innerWidth || 402;
    const h = window.innerHeight || 874;
    this.short = Math.max(200, Math.min(w, h));
    this.landscape = w > h;
  }

  private installGlobals(): void {
    if (this.globalsInstalled || !HAS_DOM) return;
    this.globalsInstalled = true;
    // Moves/ups bubble to window whether or not capture succeeded, and still
    // reach us if the capturing element was removed from the DOM.
    window.addEventListener('pointermove', this.onMove, { passive: true });
    window.addEventListener('pointerup', this.onUp, { passive: true });
    window.addEventListener('pointercancel', this.onUp, { passive: true });
    // Belt and braces for iOS: if the OS swallowed a pointerup (system
    // gesture, element removed mid-touch), the touch list tells the truth.
    document.addEventListener('touchend', this.onTouchEnd, { passive: true, capture: true });
    document.addEventListener('touchcancel', this.onTouchEnd, { passive: true, capture: true });
    // Pinch zoom (iOS ignores user-scalable=no since iOS 10).
    document.addEventListener('gesturestart', prevent, { passive: false });
    document.addEventListener('gesturechange', prevent, { passive: false });
    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('orientationchange', this.onOrientation, { passive: true });
    window.addEventListener('blur', this.onLost);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') this.cancelAll();
    });
  }

  /** Per-element listeners shared by all bindings: block iOS defaults. */
  private guardElement(el: HTMLElement): () => void {
    const unharden = hardenElement(el);
    // preventDefault on touchstart kills the long-press callout, the text
    // magnifier, double-tap zoom, scrolling and the synthetic click.
    el.addEventListener('touchstart', prevent, { passive: false });
    el.addEventListener('touchmove', prevent, { passive: false });
    el.addEventListener('touchend', this.onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', this.onTouchEnd, { passive: true });
    el.addEventListener('contextmenu', prevent);
    el.addEventListener('selectstart', prevent);
    el.addEventListener('dblclick', prevent);
    el.addEventListener('dragstart', prevent);
    return () => {
      unharden();
      el.removeEventListener('touchstart', prevent);
      el.removeEventListener('touchmove', prevent);
      el.removeEventListener('touchend', this.onTouchEnd);
      el.removeEventListener('touchcancel', this.onTouchEnd);
      el.removeEventListener('contextmenu', prevent);
      el.removeEventListener('selectstart', prevent);
      el.removeEventListener('dblclick', prevent);
      el.removeEventListener('dragstart', prevent);
    };
  }

  private claim(e: PointerEvent, el: HTMLElement, owner: Owner): void {
    this.owners.set(e.pointerId, owner);
    if (e.cancelable) e.preventDefault();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone; window listeners still see it */
    }
    this.core.setDevice(isTouchLike(e) ? 'touch' : 'kbm');
  }

  // --- buttons -----------------------------------------------------------

  bindButton(el: HTMLElement, action: Action, opts: ButtonOpts = {}): () => void {
    if (!HAS_DOM) return () => {};
    this.installGlobals();
    const b: ButtonBinding = { id: ++bindingSeq, el, action, opts, pointers: 0 };
    const unguard = this.guardElement(el);
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.owners.has(e.pointerId)) return; // a deeper element owns it
      const repeat = opts.repeat && opts.repeat > 0 ? opts.repeat : 0;
      const act = opts.as ? opts.as() : action;
      if (act === 'dodge' || act === 'jump') this.carryStick();
      let src: string | null = null;
      if (opts.toggle) {
        const on = this.core.actions.toggle(action, `tog:${b.id}`, repeat);
        this.setAttr(el, on);
      } else {
        src = `btn:${b.id}:${e.pointerId}`;
        if (!opts.tapOrLook) this.core.actions.set(act, src, true, repeat);
        b.pointers++;
        this.setAttr(el, true);
      }
      const look = opts.tapOrLook ? newLook(e, 8) : opts.lookWhileHeld ? newLook(e, this.core.settings.fireLookSlopPx) : null;
      this.claim(e, el, { kind: 'button', el, b, act, src, look, touch: isTouchLike(e) });
    };
    el.addEventListener('pointerdown', onDown, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      for (const [id, o] of this.owners) {
        if (o.kind === 'button' && o.b === b) this.end(id);
      }
      if (opts.toggle) this.core.actions.set(action, `tog:${b.id}`, false);
      el.removeAttribute('data-down');
      unguard();
    };
  }

  private setAttr(el: HTMLElement, on: boolean): void {
    if (on) el.setAttribute('data-down', '');
    else el.removeAttribute('data-down');
  }

  // --- move stick ----------------------------------------------------------

  bindStick(zone: HTMLElement, ring: HTMLElement, knob: HTMLElement): () => void {
    if (!HAS_DOM) return () => {};
    this.installGlobals();
    const bind: StickBinding = {
      zone,
      ring,
      knob,
      ringT0: ring.style.transform,
      knobT0: knob.style.transform,
      ringO0: ring.style.opacity,
      knobO0: knob.style.opacity,
    };
    ring.style.willChange = 'transform, opacity';
    knob.style.willChange = 'transform, opacity';
    const unguard = this.guardElement(zone);
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.owners.has(e.pointerId)) return;
      if (!this.core.enabled) {
        this.waits ??= { id: e.pointerId, bind, fromX: e.clientX, fromY: e.clientY, x: e.clientX, y: e.clientY, touch: isTouchLike(e) };
        return;
      }
      for (const o of this.owners.values()) {
        if (o.kind === 'stick') {
          // Stick already has a thumb: an extra finger here looks instead.
          this.claim(e, zone, { kind: 'look', el: zone, look: newLook(e, 0), touch: isTouchLike(e) });
          return;
        }
      }
      const st = this.startStick(bind, e.clientX, e.clientY);
      this.claim(e, zone, { kind: 'stick', el: zone, st, touch: isTouchLike(e) });
      this.updateStick(st, e.clientX, e.clientY);
    };
    zone.addEventListener('pointerdown', onDown, { passive: false });
    return () => {
      zone.removeEventListener('pointerdown', onDown);
      if (this.waits?.bind === bind) this.waits = null;
      for (const [id, o] of this.owners) {
        if (o.kind === 'stick' && o.st.bind === bind) this.end(id);
        else if (o.el === zone) this.end(id);
      }
      unguard();
    };
  }

  /** The thumb on the stick's side while a talk, a card or a scene has the input: it walks as soon as that is over, without a second press. */
  private waits: { id: number; bind: StickBinding; fromX: number; fromY: number; x: number; y: number; touch: boolean } | null = null;

  /** The game has the input again. */
  resume(): void {
    const w = this.waits;
    this.waits = null;
    if (!w || this.owners.has(w.id)) return;
    for (const o of this.owners.values()) if (o.kind === 'stick') return;
    const st = this.startStick(w.bind, w.fromX, w.fromY);
    this.owners.set(w.id, { kind: 'stick', el: w.bind.zone, st, touch: w.touch });
    try {
      w.bind.zone.setPointerCapture(w.id);
    } catch {
      /* window listeners still see it */
    }
    this.updateStick(st, w.x, w.y);
  }

  private startStick(bind: StickBinding, x: number, y: number): StickState {
    const { ring, knob } = bind;
    // Measure the HUD's rest layout with our transforms cleared.
    ring.style.transform = bind.ringT0;
    knob.style.transform = bind.knobT0;
    const rr = ring.getBoundingClientRect();
    const kr = knob.getBoundingClientRect();
    const ringBaseT = getComputedStyle(ring).transform;
    const knobBaseT = getComputedStyle(knob).transform;
    const s = this.core.settings;
    const R = s.stickRadius;
    const inset = R * s.stickEdgeInset;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const st: StickState = {
      bind,
      baseX: clampSpawn(x, 0, vw, inset),
      baseY: clampSpawn(y, 0, vh, inset),
      lastX: x,
      lastY: y,
      restRingX: rr.left + rr.width / 2,
      restRingY: rr.top + rr.height / 2,
      restKnobX: kr.left + kr.width / 2,
      restKnobY: kr.top + kr.height / 2,
      ringBaseT: ringBaseT && ringBaseT !== 'none' ? ' ' + ringBaseT : '',
      knobBaseT: knobBaseT && knobBaseT !== 'none' ? ' ' + knobBaseT : '',
      knobInRing: ring !== knob && ring.contains(knob),
    };
    ring.style.opacity = '1';
    knob.style.opacity = '1';
    ring.setAttribute('data-active', '');
    return st;
  }

  private updateStick(st: StickState, x: number, y: number): void {
    const s = this.core.settings;
    const R = Math.max(1, s.stickRadius);
    const f = stickFollow(st.baseX, st.baseY, x, y, R);
    st.baseX = f.baseX;
    st.baseY = f.baseY;
    st.lastX = x;
    st.lastY = y;
    // Screen y grows downwards; stick y = forward.
    const out = stickResponse(f.dx / R, -f.dy / R, s.stickDeadZone, s.stickCurve);
    this.moveX = out.x;
    this.moveY = out.y;
    this.sprint = sprintLatch(this.sprint, out.raw, s.stickSprintAt, s.stickSprintExit);

    const rdx = st.baseX - st.restRingX;
    const rdy = st.baseY - st.restRingY;
    st.bind.ring.style.transform = `translate3d(${rdx}px,${rdy}px,0)${st.ringBaseT}`;
    let kdx = st.baseX + f.dx - st.restKnobX;
    let kdy = st.baseY + f.dy - st.restKnobY;
    if (st.knobInRing) {
      kdx -= rdx;
      kdy -= rdy;
    }
    st.bind.knob.style.transform = `translate3d(${kdx}px,${kdy}px,0)${st.knobBaseT}`;
  }

  private endStick(st: StickState): void {
    const b = st.bind;
    b.ring.style.transform = b.ringT0;
    b.knob.style.transform = b.knobT0;
    b.ring.style.opacity = b.ringO0;
    b.knob.style.opacity = b.knobO0;
    b.ring.removeAttribute('data-active');
    this.left = { x: this.moveX, y: this.moveY, t: performance.now() };
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
  }

  /** Which way the stick was held when the thumb last left it. */
  private left = { x: 0, y: 0, t: -1e9 };

  /**
   * The dodge button is under the thumb that walks: it leaves the stick to
   * press it. For a moment after, he still goes the way it was held, so a roll
   * to the left is a roll to the left.
   */
  private carryStick(): void {
    for (const o of this.owners.values()) if (o.kind === 'stick') return;
    if (performance.now() - this.left.t > STICK_CARRY.within || Math.hypot(this.left.x, this.left.y) < 0.2) return;
    this.moveX = this.left.x;
    this.moveY = this.left.y;
    setTimeout(() => {
      for (const o of this.owners.values()) if (o.kind === 'stick') return;
      this.moveX = this.moveY = 0;
    }, STICK_CARRY.hold);
  }

  // --- look zone -----------------------------------------------------------

  bindLookZone(el: HTMLElement): () => void {
    if (!HAS_DOM) return () => {};
    this.installGlobals();
    const unguard = this.guardElement(el);
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.owners.has(e.pointerId)) return;
      if (!this.core.enabled) return;
      this.claim(e, el, { kind: 'look', el, look: newLook(e, 0), touch: isTouchLike(e) });
    };
    el.addEventListener('pointerdown', onDown, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      for (const [id, o] of this.owners) {
        if (o.kind === 'look' && o.el === el) this.end(id);
      }
      unguard();
    };
  }

  private applyLook(t: LookTrack, x: number, y: number, ts: number): void {
    const dx = x - t.lastX;
    const dy = y - t.lastY;
    const dtMs = ts - t.lastT;
    const s = this.core.settings;
    if (dtMs > 0) {
      const inst = (Math.hypot(dx, dy) / dtMs) * 1000;
      t.speed = speedEma(t.speed, inst, dtMs / 1000, s.touchSpeedTau);
      t.lastT = ts;
    }
    t.lastX = x;
    t.lastY = y;
    if (!t.live) {
      if (Math.hypot(x - t.startX, y - t.startY) < t.slop) return;
      t.live = true;
      return; // start looking from here: no jump by the slop distance
    }
    if (dx === 0 && dy === 0) return;
    const scale = this.core.lookScale / this.short;
    const inv = s.invertY ? -1 : 1;
    const yaw = lookCurve(dx, t.speed, s.touchLookH * scale, s.touchAccel, s.touchAccelRef, s.touchAccelPow);
    const pitch = lookCurve(-dy, t.speed, s.touchLookV * scale, s.touchAccel, s.touchAccelRef, s.touchAccelPow);
    this.core.addLook(yaw, pitch * inv);
  }

  // --- global pointer routing ----------------------------------------------

  private onMove = (e: PointerEvent) => {
    if (this.waits?.id === e.pointerId) {
      this.waits.x = e.clientX;
      this.waits.y = e.clientY;
    }
    const o = this.owners.get(e.pointerId);
    if (!o) return;
    if (o.kind === 'stick') {
      this.updateStick(o.st, e.clientX, e.clientY);
      return;
    }
    const t = o.look;
    if (!t) return;
    for (const c of samples(e)) this.applyLook(t, c.clientX, c.clientY, c.timeStamp);
  };

  private onUp = (e: PointerEvent) => {
    if (this.waits?.id === e.pointerId) this.waits = null;
    if (!this.owners.has(e.pointerId)) return;
    const o = this.owners.get(e.pointerId)!;
    if (o.kind === 'stick') this.updateStick(o.st, e.clientX, e.clientY);
    if (o.kind === 'button' && o.b.opts.tapOrLook && o.look && !o.look.live &&
        e.type === 'pointerup' && Math.hypot(e.clientX - o.look.startX, e.clientY - o.look.startY) < o.look.slop) {
      this.core.tap(o.act);
    }
    this.end(e.pointerId);
  };

  private onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length > 0) return;
    // No fingers left on the glass: anything touch-owned is stale.
    if (this.waits?.touch) this.waits = null;
    for (const [id, o] of this.owners) if (o.touch) this.end(id);
  };

  private onResize = () => {
    const was = this.landscape;
    this.measure();
    if (was !== this.landscape) this.cancelAll();
  };

  private onOrientation = () => {
    this.measure();
    this.cancelAll();
  };

  private onLost = () => this.cancelAll();

  /** Finish one pointer: release whatever it held. */
  private end(id: number): void {
    const o = this.owners.get(id);
    if (!o) return;
    this.owners.delete(id);
    try {
      if (o.el.hasPointerCapture(id)) o.el.releasePointerCapture(id);
    } catch {
      /* already released */
    }
    if (o.kind === 'button') {
      if (o.src) {
        this.core.actions.set(o.act, o.src, false);
        o.b.pointers = Math.max(0, o.b.pointers - 1);
        if (o.b.pointers === 0) this.setAttr(o.el, false);
      }
    } else if (o.kind === 'stick') {
      this.endStick(o.st);
    }
  }

  /** Drop every tracked finger (orientation change, app hidden, ...). */
  cancelAll(): void {
    this.waits = null;
    for (const id of [...this.owners.keys()]) this.end(id);
  }

  /** Drop stick and look fingers but keep buttons (menu opened). */
  cancelGameplay(): void {
    for (const [id, o] of [...this.owners]) {
      if (o.kind === 'stick') this.waits = { id, bind: o.st.bind, fromX: o.st.baseX, fromY: o.st.baseY, x: o.st.lastX, y: o.st.lastY, touch: o.touch };
      if (o.kind === 'stick' || o.kind === 'look') this.end(id);
      else if (o.kind === 'button' && o.look) o.look = null;
    }
  }

  /** Number of fingers currently tracked (debug / tests). */
  get activePointers(): number {
    return this.owners.size;
  }
}
