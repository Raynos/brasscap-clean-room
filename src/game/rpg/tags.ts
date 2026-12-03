// Floating DOM labels over people and boards: the quest marker (! / ?), a
// name plate when you are close and a speech bubble for idle barks. One
// absolutely positioned element per tag, moved with transforms; nothing is
// read back from the DOM, and styles are only written when they change.

import * as THREE from 'three';
import type { MarkerLook } from './logic';

/** Show the quest marker inside this, the name plate inside NAME_RANGE, barks inside BARK_SHOW. */
export const MARKER_RANGE = 60;
export const NAME_RANGE = 12;
export const BARK_SHOW = 25;

const _v = new THREE.Vector3();
/** The phone's column of menu buttons, in screen pixels: a bark's bubble keeps clear of it. */
const column = { left: Infinity, top: 0, bottom: 0 };

export class Tag {
  /** Feet position (held by reference: the owner moves it). */
  pos: THREE.Vector3;
  /** Metres above the feet. */
  height: number;
  marker: MarkerLook = { glyph: '', tone: 'grey' };
  /** Distance to the player (set by the owner every frame). */
  dist = Infinity;
  bark = '';
  /** Hide regardless (not built yet, in a dialogue with you...). */
  off = false;
  readonly el: HTMLElement;
  private mk: HTMLElement;
  private bk: HTMLElement;
  private shown = false;
  private sx = -1e4;
  private sy = -1e4;
  private ss = 0;
  private cls = '';
  private glyph = '';
  private barkText = '';
  private barkW = 0;

  constructor(layer: HTMLElement, pos: THREE.Vector3, height: number, name: string, role: string) {
    this.pos = pos;
    this.height = height;
    this.el = document.createElement('div');
    this.el.className = 'rt';
    this.el.style.display = 'none';
    this.bk = document.createElement('div');
    this.bk.className = 'rt-bk';
    this.mk = document.createElement('div');
    this.mk.className = 'rt-mk';
    const nm = document.createElement('div');
    nm.className = 'rt-nm';
    const b = document.createElement('b');
    b.textContent = name;
    nm.append(b);
    if (role) {
      const s = document.createElement('small');
      s.textContent = role;
      nm.append(s);
    }
    // the element is a zero-size anchor at the head; the column hangs above it
    const col = document.createElement('div');
    col.className = 'rt-in';
    col.append(this.bk, this.mk, nm);
    this.el.append(col);
    layer.append(this.el);
  }

  update(cam: THREE.Camera, w: number, h: number): void {
    const d = this.dist;
    const mk = !!this.marker.glyph && d < MARKER_RANGE;
    const nm = d < NAME_RANGE;
    const bk = !!this.bark && d < BARK_SHOW;
    let show = !this.off && (mk || nm || bk);
    if (show) {
      _v.set(this.pos.x, this.pos.y + this.height, this.pos.z).project(cam);
      if (_v.z > 1 || _v.x < -1.15 || _v.x > 1.15 || _v.y < -1.15 || _v.y > 1.2) show = false;
    }
    if (show !== this.shown) {
      this.shown = show;
      this.el.style.display = show ? '' : 'none';
    }
    if (!show) return;

    const cls = `rt${mk ? ' mk-on' : ''}${nm ? ' nm-on' : ''}${bk ? ' bk-on' : ''}${mk ? ` ${this.marker.tone}` : ''}`;
    if (cls !== this.cls) {
      this.cls = cls;
      this.el.className = cls;
    }
    if (mk && this.glyph !== this.marker.glyph) {
      this.glyph = this.marker.glyph;
      this.mk.textContent = this.glyph;
    }
    if (bk && this.barkText !== this.bark) {
      this.barkText = this.bark;
      this.bk.textContent = this.bark;
      this.barkW = 0;
    }
    let x = (_v.x * 0.5 + 0.5) * w;
    const y = (-_v.y * 0.5 + 0.5) * h;
    const s = Math.max(0.62, Math.min(1.1, 1.18 - d / 55));
    if (bk) {
      // a bubble stays whole on the screen and out from under the phone's button column: the speaker
      // is still plainly whose it is with the bubble a little to one side of the head
      if (!this.barkW) this.barkW = this.bk.offsetWidth;
      const half = (this.barkW * s) / 2 + 6;
      const beside = y > column.top - 4 && y - 96 * s < column.bottom + 4;
      const right = beside ? Math.min(w, column.left) : w;
      if (right - half > half) x = Math.max(half, Math.min(right - half, x));
    }
    if (Math.abs(x - this.sx) > 0.4 || Math.abs(y - this.sy) > 0.4 || Math.abs(s - this.ss) > 0.01) {
      this.sx = x;
      this.sy = y;
      this.ss = s;
      this.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(2)})`;
    }
  }
}

export class Tags {
  readonly layer: HTMLElement;
  private readonly list: Tag[] = [];
  private hidden = false;
  private tick = 0;

  constructor(root: HTMLElement, before: Element | null) {
    this.layer = document.createElement('div');
    this.layer.className = 'rpg-tags';
    // under the HUD chrome when the anchor really is a child of root, else first
    if (before && before.parentNode === root) root.insertBefore(this.layer, before);
    else root.prepend(this.layer);
  }

  add(pos: THREE.Vector3, height: number, name: string, role = ''): Tag {
    const t = new Tag(this.layer, pos, height, name, role);
    this.list.push(t);
    return t;
  }

  /** Hide the whole layer (full-screen panels). */
  setHidden(on: boolean): void {
    if (on === this.hidden) return;
    this.hidden = on;
    this.layer.style.display = on ? 'none' : '';
  }

  update(cam: THREE.Camera): void {
    if (this.hidden) return;
    const w = innerWidth;
    const h = innerHeight;
    if (this.tick++ % 30 === 0) {
      const ui = this.layer.parentElement;
      const m = ui && ui.classList.contains('portrait') ? ui.querySelector('.menu') : null;
      const r = m ? m.getBoundingClientRect() : null;
      column.left = r && r.width > 0 ? r.left : Infinity;
      column.top = r ? r.top : 0;
      column.bottom = r ? r.bottom : 0;
    }
    for (const t of this.list) t.update(cam, w, h);
  }
}
