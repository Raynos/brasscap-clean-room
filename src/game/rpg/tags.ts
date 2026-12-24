// Floating DOM labels over people and boards: the quest marker (! / ?), a
// name plate when you are close and a speech bubble for idle barks. One
// absolutely positioned element per tag, moved with transforms; nothing is
// read back from the DOM, and styles are only written when they change.

import * as THREE from 'three';
import type { MarkerLook } from './logic';
import { fitTag, nearestFirst, type Box } from './tags-logic';
import { windowHeight, windowWidth } from '../../ui/window-size';

/** Show the quest marker inside this, the name plate inside NAME_RANGE, barks inside BARK_SHOW. */
export const MARKER_RANGE = 60;
export const NAME_RANGE = 12;
export const BARK_SHOW = 25;

const _v = new THREE.Vector3();
/** The screen inside its insets, and the HUD's own pieces on it, in screen pixels (Tags.update measures them). */
const safe: Box = { left: 0, top: 0, right: 0, bottom: 0 };
const blocks: Box[] = [];
/** What a tag keeps clear of: the map and its place name, the tracker, the menu buttons, the bars, cards and tips. */
/** The gap under a bubble (its tail), in its own pixels: rpg.css `.rt-bk` margin-bottom. */
const BK_FOOT = 7;
const BLOCKS = '.mini, .region, .tracker, .menu, :scope > .plate, .target.on, .bossbar.on, .xcard.on, .coach.on, .feed .t';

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
  private nm: HTMLElement;
  /** The name and mark's size and the bubble's, before scaling, measured when what they hold changes. */
  private lw = 0;
  private lh = 0;
  private bw = 0;
  private bh = 0;
  private hid = false;
  /** Where the name and mark stand on the glass this frame; `right` is 0 with nothing to read. */
  readonly on: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  private bkHid = false;
  private tail = 0;
  private bx = 0;
  private by = 0;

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
    this.nm = nm;
    this.el.append(col);
    layer.append(this.el);
  }

  /** It goes to somebody else: their name from now on. */
  call(name: string): void {
    const b = this.nm.firstElementChild!;
    if (b.textContent === name) return;
    b.textContent = name;
    this.lw = this.bw = 0;
  }

  update(cam: THREE.Camera, w: number, h: number, fight = false): void {
    this.on.right = 0;
    const d = this.dist;
    const mk = !!this.marker.glyph && d < MARKER_RANGE;
    // (in a fight the names on the glass are the foes')
    const nm = d < NAME_RANGE && !fight;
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

    let changed = false;
    const cls = `rt${mk ? ' mk-on' : ''}${nm ? ' nm-on' : ''}${bk ? ' bk-on' : ''}${mk ? ` ${this.marker.tone}` : ''}`;
    if (cls !== this.cls) {
      this.cls = cls;
      this.el.className = `${cls}${this.hid ? ' hid' : ''}${this.bkHid ? ' bk-hid' : ''}`;
      changed = true;
    }
    if (mk && this.glyph !== this.marker.glyph) {
      this.glyph = this.marker.glyph;
      this.mk.textContent = this.glyph;
      changed = true;
    }
    if (bk && this.barkText !== this.bark) {
      this.barkText = this.bark;
      this.bk.textContent = this.bark;
      changed = true;
    }
    if (changed || (!this.lw && !this.bw)) {
      this.lw = Math.max(mk ? this.mk.offsetWidth : 0, nm ? this.nm.offsetWidth : 0);
      this.lh = (mk ? this.mk.offsetHeight + 1 : 0) + (nm ? this.nm.offsetHeight : 0);
      this.bw = bk ? this.bk.offsetWidth : 0;
      this.bh = bk ? this.bk.offsetHeight + BK_FOOT : 0;
    }
    const s = Math.max(0.62, Math.min(1.1, 1.18 - d / 55));
    const hx = (_v.x * 0.5 + 0.5) * w;
    const hy = (-_v.y * 0.5 + 0.5) * h;
    // The name and mark slide out from under the HUD's own pieces (the phone's button column, the map,
    // the tracker) and in from the screen's edges while their owner is within reach, and are put out
    // past that or under a banner.
    let x = hx;
    let y = hy;
    let hid = false;
    if (mk || nm) {
      // Whole on the glass while its owner's head is (a name cut by the left edge read "MMETT WICKS"),
      // and out once the head has gone past the edge, rather than left standing there without him.
      const fit = fitTag(hx, hy, this.lw * s, this.lh * s, safe, blocks, true, (this.lw * s) / 2 + 18);
      hid = fit.hide || hx < safe.left || hx > safe.right;
      if (!hid) {
        x = fit.x;
        y = fit.y;
        this.on.left = x - (this.lw * s) / 2;
        this.on.right = x + (this.lw * s) / 2;
        this.on.top = y - this.lh * s;
        this.on.bottom = y;
      }
    }
    if (hid !== this.hid) {
      this.hid = hid;
      this.el.classList.toggle('hid', hid);
    }
    // The bubble is words: it stays whole on the screen, and has a longer reach to find clear glass
    // (its tail still points at the head it slid away from). The name under it stays on its owner.
    if (bk) {
      const top = y - this.lh * s;
      const fit = fitTag(x, top, this.bw * s, this.bh * s, safe, blocks, true, (this.bw * s) / 2 + 70);
      // (and goes with its owner's head past the edge: whole at the edge with nobody under it, it
      // pointed its tail off the glass)
      const out = fit.hide || hx < safe.left || hx > safe.right;
      if (out !== this.bkHid) {
        this.bkHid = out;
        this.el.classList.toggle('bk-hid', out);
      }
      if (!fit.hide) {
        const bx = Math.round((fit.x - x) / s);
        const by = Math.round((fit.y - top) / s);
        if (bx !== this.bx || by !== this.by) {
          this.bx = bx;
          this.by = by;
          this.bk.style.left = `${bx}px`;
          this.bk.style.top = `${by}px`;
        }
        const lim = Math.max(0, this.bw / 2 - 14);
        const tail = Math.round(Math.max(-lim, Math.min(lim, (hx - fit.x) / s)));
        if (tail !== this.tail) {
          this.tail = tail;
          this.bk.style.setProperty('--tail', `${tail}px`);
        }
      }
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

  private readonly probe: HTMLElement;
  private bannerUp = false;

  constructor(root: HTMLElement, before: Element | null) {
    this.layer = document.createElement('div');
    this.layer.className = 'rpg-tags';
    // (a box the size of the screen inside its insets, to read them from)
    this.probe = document.createElement('i');
    this.probe.className = 'rt-safe';
    this.layer.append(this.probe);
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
    // (back on the glass: read where things are at once, not up to half a second later)
    if (!on) this.tick = 0;
  }

  /** Read where the HUD's pieces are: twice a second, and at once when a banner comes up or goes. */
  private measure(ui: HTMLElement, banner: boolean): void {
    const r = this.probe.getBoundingClientRect();
    // (a probe not laid out, as in the frame a hidden layer comes back, reads as a screen of no size,
    // and a bubble then was clamped to nothing and ran off the left edge: the window stands in)
    const ok = r.width > 40 && r.height > 40;
    safe.left = ok ? r.left : 0;
    safe.top = ok ? r.top : 0;
    safe.right = ok ? r.right : windowWidth();
    safe.bottom = ok ? r.bottom : windowHeight();
    blocks.length = 0;
    for (const e of ui.querySelectorAll(BLOCKS)) {
      const b = e.getBoundingClientRect();
      if (b.width > 0 && b.height > 0) blocks.push({ left: b.left, top: b.top, right: b.right, bottom: b.bottom });
    }
    // a banner owns its strip: no name or bubble is drawn through it
    const plate = banner ? ui.querySelector('.banner .bn-in') : null;
    if (plate) {
      const b = plate.getBoundingClientRect();
      if (b.width > 0) blocks.push({ left: b.left, top: b.top, right: b.right, bottom: b.bottom, hard: true });
    }
  }

  update(cam: THREE.Camera, fight = false): void {
    if (this.hidden) return;
    const w = windowWidth();
    const h = windowHeight();
    const ui = this.layer.parentElement;
    const banner = !!ui && ui.classList.contains('bn');
    if (ui && (this.tick++ % 30 === 0 || banner !== this.bannerUp)) {
      this.bannerUp = banner;
      this.measure(ui, banner);
    }
    // The nearest is placed first and the next keeps clear of it: two people side by side had their
    // names printed one over the other. (Half a metre in hand, or two at one distance would trade places.)
    nearestFirst(this.list, 0.5);
    const own = blocks.length;
    for (const t of this.list) {
      t.update(cam, w, h, fight);
      if (t.on.right > 0) blocks.push(t.on);
    }
    blocks.length = own;
  }
}
