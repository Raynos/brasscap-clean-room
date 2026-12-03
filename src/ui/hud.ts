// The in-play HUD: one DOM tree, restyled by CSS for portrait phone,
// landscape phone and desktop. Panels (bags, map, quests ...) live elsewhere.
import * as THREE from 'three';
import { bus } from '../core/events';
import { hudShow, ToastQueue, TOAST_HOLD, type HudShow } from './quiet-logic';
import { input, type Action } from '../input';
import type { Game } from '../game/game';
import { icon } from './icons';

export type HudLayout = 'portrait' | 'landscape' | 'desktop';

interface BtnSpec {
  act: Action;
  cls: string;
  ic: string;
  key: string;
  size?: 'big' | 'small';
  only?: 'tp' | 'fp';
  look?: boolean;
  repeat?: number;
}

/** Order here is the desktop hotbar order. */
const BUTTONS: BtnSpec[] = [
  { act: 'attack', cls: 'b-attack', ic: 'attack', key: 'LMB', size: 'big', only: 'tp' },
  { act: 'attack', cls: 'b-attack b-fire', ic: 'fire', key: 'LMB', size: 'big', only: 'fp', look: true },
  { act: 'aim', cls: 'b-aim', ic: 'aim', key: 'RMB', only: 'fp', look: true },
  { act: 'skill1', cls: 'b-skill1', ic: 'star', key: 'Q' },
  { act: 'skill2', cls: 'b-skill2', ic: 'star', key: 'E' },
  { act: 'reload', cls: 'b-reload', ic: 'reload', key: 'R', size: 'small', only: 'fp' },
  { act: 'dodge', cls: 'b-dodge', ic: 'dodge', key: 'C' },
  { act: 'jump', cls: 'b-jump', ic: 'jump', key: 'Spc' },
  { act: 'holster', cls: 'b-holster', ic: 'holster', key: 'X', size: 'small' },
  { act: 'ranged', cls: 'b-swap', ic: 'swap', key: '2', size: 'small', only: 'fp' },
  { act: 'heal', cls: 'b-heal', ic: 'heal', key: 'H', size: 'small' },
  { act: 'dynamite', cls: 'b-dynamite', ic: 'dynamite', key: 'G', size: 'small' },
  { act: 'lariat', cls: 'b-lariat', ic: 'lariat', key: 'T', size: 'small' },
  { act: 'mount', cls: 'b-mount', ic: 'mount', key: 'V', size: 'small' },
  { act: 'attack', cls: 'b-fire2', ic: 'fire', key: '', only: 'fp', look: true },
];

/** `key` is the desktop key cap. On phones the minimap stands in for the map button. */
const MENU: { act: Action; ic: string; key: string; label: string }[] = [
  { act: 'map', ic: 'map', key: 'M', label: 'Map' },
  { act: 'quests', ic: 'quests', key: 'J', label: 'Journal' },
  { act: 'bags', ic: 'bags', key: 'B', label: 'Saddlebags' },
  { act: 'character', ic: 'character', key: 'K', label: 'Rider' },
  { act: 'chat', ic: 'chat', key: 'L', label: 'Talk' },
  { act: 'pause', ic: 'pause', key: 'Esc', label: 'Pause' },
];

/** The desktop HUD is drawn for a 1600 x 900 window and scales with it. */
export function desktopScale(w: number, h: number): number {
  return Math.round(Math.max(0.85, Math.min(1.6, Math.min(w / 1600, h / 900))) * 100) / 100;
}

interface Num {
  el: HTMLSpanElement;
  t: number;
  life: number;
  pos: THREE.Vector3;
  vx: number;
  vy: number;
  live: boolean;
  big: boolean;
}

const _p = new THREE.Vector3();

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export class Hud {
  layoutKind: HudLayout = 'portrait';
  readonly root: HTMLElement;
  private boot: HTMLElement;
  private bootBar: HTMLElement;
  private bootMsg: HTMLElement;
  private game: Game | null = null;
  private btns = new Map<string, HTMLButtonElement>();
  private lvl!: HTMLElement;
  private hpFill!: HTMLElement;
  private hpGhost!: HTMLElement;
  private hpText!: HTMLElement;
  private pips: HTMLElement[] = [];
  private money!: HTMLElement;
  private xp!: HTMLElement;
  private region!: HTMLElement;
  readonly tracker: HTMLElement;
  private target!: HTMLElement;
  private tName!: HTMLElement;
  private tFill!: HTMLElement;
  private tGhost!: HTMLElement;
  private promptEl!: HTMLElement;
  private promptText!: HTMLElement;
  private promptKey!: HTMLElement;
  private promptIc = 'interact';
  private cross!: HTMLElement;
  private ammo!: HTMLElement;
  private feed!: HTMLElement;
  private banner!: HTMLElement;
  private numsEl!: HTMLElement;
  private nums: Num[] = [];
  private hurt: { el: HTMLElement; t: number; ang: number }[] = [];
  readonly miniCanvas: HTMLCanvasElement;
  /** Parent for full-screen panels. */
  readonly panels: HTMLElement;
  private last = { hp: -1, max: -1, lvl: -1, money: -1, xp: -1, fp: false, region: '' };
  private bannerQueue: { title: string; sub?: string; soft?: boolean }[] = [];
  private bannerSoft = false;
  private bannerNow: { title: string; sub?: string; soft?: boolean } | null = null;
  private bannerBusy = 0;
  private bannerUp = false;
  private bannerH!: HTMLElement;
  private bannerP!: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
    // ---- loading card
    this.boot = el('div', 'boot', `<h1>Brasscap<small>Mesa</small></h1><div class="foot"><div class="bar"><i></i></div><div class="msg"></div></div>`);
    this.bootBar = this.boot.querySelector('.bar i')!;
    this.bootMsg = this.boot.querySelector('.msg')!;
    root.append(this.boot);

    // ---- touch zones (first, so everything else sits above them)
    const lookZone = el('div', 'look-zone');
    const stickZone = el('div', 'stick-zone');
    const ring = el('div', 'stick-ring', '<div class="stick-knob"></div>');
    root.append(lookZone, stickZone, ring);
    input.bindLookZone(lookZone);
    input.bindStick(stickZone, ring, ring.firstElementChild as HTMLElement);

    // ---- floating numbers under the chrome
    this.numsEl = el('div', 'nums');
    root.append(this.numsEl);
    const hd = el('div', 'hurt-dir');
    for (let i = 0; i < 4; i++) {
      const e = el('i', '');
      hd.append(e);
      this.hurt.push({ el: e, t: 0, ang: 0 });
    }
    root.append(hd);

    // ---- player plate
    const plate = el(
      'div',
      'plate',
      `<div class="lvl">1</div><div class="bars"><div class="bar-hp"><b></b><i></i><span></span></div><div class="pips"><i></i><i></i><i></i><div class="money">${icon('coin')}<span>0</span></div></div></div>`,
    );
    this.lvl = plate.querySelector('.lvl')!;
    this.hpFill = plate.querySelector('.bar-hp i')!;
    this.hpGhost = plate.querySelector('.bar-hp b')!;
    this.hpText = plate.querySelector('.bar-hp span')!;
    this.pips = Array.from(plate.querySelectorAll('.pips > i'));
    this.money = plate.querySelector('.money span')!;
    root.append(plate);

    // ---- minimap, region, menu
    const mini = el('div', 'mini', '<canvas width="192" height="192"></canvas>');
    this.miniCanvas = mini.firstElementChild as HTMLCanvasElement;
    input.bindButton(mini, 'map');
    this.region = el('div', 'region');
    const menu = el('div', 'menu');
    for (const m of MENU) {
      const b = el('button', `mb m-${m.act}`, `${icon(m.ic)}<kbd>${m.key}</kbd><i class="dot"></i>`);
      b.setAttribute('aria-label', m.label);
      b.title = `${m.label} (${m.key})`;
      input.bindButton(b, m.act);
      menu.append(b);
    }
    root.append(mini, this.region, menu);

    // ---- quest tracker + target frame
    this.tracker = el('div', 'tracker');
    this.target = el('div', 'target', `<div class="nm"></div><div class="bar-hp"><b></b><i></i></div>`);
    this.tName = this.target.querySelector('.nm')!;
    this.tFill = this.target.querySelector('.bar-hp i')!;
    this.tGhost = this.target.querySelector('.bar-hp b')!;
    root.append(this.tracker, this.target);

    // ---- feed, banner, prompt, crosshair, ammo
    this.feed = el('div', 'feed');
    this.banner = el('div', 'banner', '<div class="bn-in"><h2></h2><p></p></div>');
    this.bannerH = this.banner.querySelector('h2')!;
    this.bannerP = this.banner.querySelector('p')!;
    this.promptEl = el('div', 'prompt', `<span class="k"></span><span class="tx"></span>`);
    this.promptKey = this.promptEl.querySelector('.k')!;
    this.promptText = this.promptEl.querySelector('.tx')!;
    input.bindButton(this.promptEl, 'interact');
    this.cross = el('div', 'cross', '<i></i><i></i><i></i><i></i><i></i>');
    this.ammo = el('div', 'ammo', '<b>6</b><small>/ 24</small>');
    root.append(this.feed, this.banner, this.cross, this.ammo, this.promptEl);

    // ---- action buttons
    const actions = el('div', 'actions');
    for (const b of BUTTONS) {
      const e = el(
        'button',
        `btn ${b.cls} ${b.size ?? ''} ${b.only ? 'only-' + b.only : ''}`,
        `${icon(b.ic)}<i class="cd"></i><span class="cdn"></span><span class="n"></span><span class="key">${b.key}</span>`,
      );
      e.dataset.act = b.act;
      input.bindButton(e, b.act, { lookWhileHeld: !!b.look, repeat: b.repeat });
      actions.append(e);
      this.btns.set(b.cls.split(' ').pop()!.replace('b-', ''), e);
    }
    root.append(actions);

    const xp = el('div', 'xp', '<i></i>');
    this.xp = xp.firstElementChild as HTMLElement;
    root.append(xp);

    this.panels = el('div', 'panels');
    root.append(this.panels);

    // a quest moving opens the tracker out for a while
    for (const ev of ['quest:accepted', 'quest:progress', 'quest:objective', 'quest:completed'] as const) bus.on(ev, () => (this.questT = 0));
    bus.on('toast', (t) => {
      // loot goes to the chat ledger instead, once a log is listening
      if (this.takeToast?.(t)) return;
      this.toast(t.text, t.kind, t.color);
    });
    bus.on('banner', (b) => this.showBanner(b.title, b.sub, b.now, b.soft));
    this.layout();
  }

  // ------------------------------------------------------------ boot
  loading(f: number, msg: string): void {
    this.bootBar.style.width = `${Math.round(f * 100)}%`;
    this.bootMsg.textContent = msg;
  }

  loaded(): void {
    this.boot.classList.add('gone');
    setTimeout(() => this.boot.remove(), 1200);
  }

  bind(game: Game): void {
    this.game = game;
  }

  layout(): void {
    const w = innerWidth;
    const h = innerHeight;
    const coarse = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
    const kind: HudLayout = !coarse ? 'desktop' : w > h ? 'landscape' : 'portrait';
    this.layoutKind = kind;
    this.root.classList.remove('portrait', 'landscape', 'desktop');
    this.root.classList.add(kind);
    this.root.style.setProperty('--k', String(kind === 'desktop' ? desktopScale(w, h) : 1));
    if (this.promptEl?.classList.contains('on')) this.promptKey.innerHTML = kind === 'desktop' ? 'F' : icon(this.promptIc);
  }

  // ------------------------------------------------------------ messages
  /** Queue a toast: the slot shows one at a time (update() puts each up in turn). */
  toast(text: string, kind: string = 'info', color?: string): void {
    this.toasts.push({ text, kind, color });
  }

  private showToast(text: string, kind: string, color?: string): void {
    const t = el('div', `t ${kind}`);
    t.textContent = text;
    if (color) t.style.color = color;
    // one slot: the one before steps out for it
    while (this.feed.firstElementChild) this.feed.firstElementChild.remove();
    this.feed.prepend(t);
    setTimeout(() => t.remove(), (TOAST_HOLD + 0.9) * 1000);
  }

  /** One toast at a time; the rest wait their turn (quiet-logic.ts). */
  private readonly toasts = new ToastQueue();
  /** What the quiet HUD shows now: read by the tracker for its one line at rest. */
  quiet: HudShow = { bars: true, tracker: 'full' };
  private stirT = Infinity;
  private questT = Infinity;
  private lastHp = -1;

  /** A taker for toasts (the chat ledger): true means it took the toast and the feed skips it. */
  takeToast: ((t: { text: string; kind?: string; color?: string }) => boolean) | null = null;

  /**
   * The chat button's badge: lines meant for the drifter not yet read. The
   * existing dot shows when there are any; the count is on the button's title
   * and in data-n for whoever styles a number.
   */
  chatBadge(n: number): void {
    const b = this.root.querySelector<HTMLElement>('.menu .m-chat');
    if (!b) return;
    b.classList.toggle('new', n > 0);
    b.dataset.n = n > 0 ? String(n) : '';
    const label = n > 0 ? `Talk (L): ${n} for you` : 'Talk (L)';
    b.title = label;
    b.setAttribute('aria-label', label);
  }

  showBanner(title: string, sub?: string, now = false, soft = false): void {
    if (now) {
      this.bannerQueue.length = 0;
      this.bannerBusy = 0;
    }
    // a place card for a place already named (its region card and its discovery card) says it once
    if (soft && (this.bannerQueue.some((b) => b.soft && b.title === title) || (this.bannerNow?.soft && this.bannerNow.title === title && this.bannerBusy > 0))) return;
    this.bannerQueue.push({ title, sub, soft });
  }

  /**
   * Take back cards that no longer fit where the drifter stands (a place left
   * behind by a ride or a step over a border): queued ones go, and one on
   * screen is cut short.
   */
  dropBanners(stale: (b: { title: string; sub?: string; soft?: boolean }) => boolean): void {
    for (let i = this.bannerQueue.length - 1; i >= 0; i--) if (stale(this.bannerQueue[i]!)) this.bannerQueue.splice(i, 1);
    if (this.bannerNow && this.bannerBusy > 0.32 && stale(this.bannerNow)) {
      this.banner.classList.add('cut');
      this.bannerBusy = 0.32;
    }
  }

  /** The interact prompt. Pass null to hide. */
  prompt(text: string | null, ic = 'interact'): void {
    if (!text) {
      this.promptEl.classList.remove('on');
      return;
    }
    if (this.promptText.textContent !== text || this.promptIc !== ic) {
      this.promptText.textContent = text;
      this.promptIc = ic;
      this.promptKey.innerHTML = this.layoutKind === 'desktop' ? 'F' : icon(ic);
    }
    this.promptEl.classList.add('on');
  }

  /** The enemy under the gun / blade. */
  setTarget(t: { name: string; level: number; frac: number; kind?: string; color?: string } | null): void {
    if (!t) {
      this.target.classList.remove('on');
      return;
    }
    const html = `<em>${t.level}</em>${t.name}`;
    if (this.tName.innerHTML !== html) this.tName.innerHTML = html;
    this.tName.style.setProperty('--lc', t.color ?? '#f6e8cb');
    this.target.className = `target on ${t.kind ?? ''}`;
    const s = `scaleX(${Math.max(0, Math.min(1, t.frac)).toFixed(3)})`;
    this.tFill.style.transform = s;
    this.tGhost.style.transform = s;
  }

  setAmmo(clip: number, reserve: number, low = false): void {
    this.ammo.innerHTML = `<b>${clip}</b><small>/ ${reserve}</small>`;
    this.ammo.classList.toggle('low', low);
  }

  /** Crosshair gap in px (spread). */
  setSpread(px: number): void {
    this.cross.style.setProperty('--g', `${px.toFixed(1)}px`);
  }

  hitMarker(kill = false): void {
    this.cross.classList.remove('hit', 'kill');
    void this.cross.offsetWidth;
    this.cross.classList.add('hit');
    if (kill) this.cross.classList.add('kill');
  }

  /** Cooldown sweep on a button: frac 0..1 remaining, seconds left for the label. */
  cooldown(name: string, frac: number, secs = 0): void {
    const b = this.btns.get(name);
    if (!b) return;
    b.style.setProperty('--cd', frac.toFixed(3));
    (b.querySelector('.cdn') as HTMLElement).textContent = secs > 0.95 ? String(Math.ceil(secs)) : '';
  }

  /** Small count badge (tonics, dynamite). */
  count(name: string, n: number | null): void {
    const b = this.btns.get(name);
    if (!b) return;
    (b.querySelector('.n') as HTMLElement).textContent = n === null ? '' : String(n);
    b.classList.toggle('off', n === 0);
  }

  setIcon(name: string, ic: string): void {
    const b = this.btns.get(name);
    if (!b) return;
    if (b.dataset.ic === ic) return;
    b.dataset.ic = ic;
    b.querySelector('svg')!.outerHTML = icon(ic);
  }

  show(name: string, on: boolean): void {
    this.btns.get(name)?.classList.toggle('hide', !on);
  }

  setRegion(name: string): void {
    if (this.last.region === name) return;
    this.last.region = name;
    this.region.textContent = name;
  }

  /** A number that pops out of the world at `pos`. */
  number(pos: THREE.Vector3, text: string, kind: '' | 'crit' | 'hurt' | 'heal' | 'xp' | 'miss' = ''): void {
    let n = this.nums.find((x) => !x.live);
    if (!n) {
      if (this.nums.length >= 28) return;
      const e = document.createElement('span');
      this.numsEl.append(e);
      n = { el: e, t: 0, life: 1, pos: new THREE.Vector3(), vx: 0, vy: 0, live: false, big: false };
      this.nums.push(n);
    }
    n.live = true;
    n.t = 0;
    n.life = kind === 'crit' ? 1.15 : 0.85;
    n.pos.copy(pos);
    n.vx = (Math.random() - 0.5) * 70;
    n.vy = -(120 + Math.random() * 50);
    if (kind === 'xp') {
      // the kill's pay rises straight up off the body, slower than a blow's number
      n.life = 1.3;
      n.vx = 0;
      n.vy = -110;
    }
    n.big = kind === 'crit';
    n.el.className = kind;
    n.el.textContent = text;
    n.el.style.display = '';
  }

  /** Flash an arc toward where the hurt came from (angle relative to view, radians, 0 = ahead). */
  hurtFrom(angle: number): void {
    const h = this.hurt.reduce((a, b) => (a.t < b.t ? a : b));
    h.t = 1;
    h.ang = angle;
  }

  // ------------------------------------------------------------ frame
  update(dt: number): void {
    const g = this.game;
    if (!g) return;
    const fp = g.cam.fpTarget > 0.5;
    if (fp !== this.last.fp) {
      this.last.fp = fp;
      this.root.classList.toggle('fp', fp);
    }
    // the quiet HUD: health and dodge pips only when they matter, the tracker one line at rest
    const t = this.toasts.tick(dt);
    if (t) this.showToast(t.text, t.kind, t.color);
    {
      const fight = (g.mobs?.inCombat ?? 0) > 0;
      const s = g.state;
      if (s && Math.ceil(s.hp) !== this.lastHp) {
        this.lastHp = Math.ceil(s.hp);
        this.stirT = 0;
      }
      this.stirT = fight ? 0 : this.stirT + dt;
      this.questT += dt;
      const q = hudShow({ fight, hp: s?.hp ?? 1, hpMax: s?.maxHp ?? 1, stamina: g.player.stamina, staminaMax: 3, sinceStir: this.stirT, sinceQuest: this.questT });
      if (q.bars !== this.quiet.bars) {
        // (the class is for whoever styles a fade; hiding is plain visibility, the look unchanged)
        this.root.classList.toggle('calm', !q.bars);
        const v = q.bars ? '' : 'hidden';
        this.hpFill.parentElement!.style.visibility = v;
        for (const p of this.pips) p.style.visibility = v;
      }
      this.quiet = q;
    }
    // dodge charges
    const st = g.player.stamina;
    for (let i = 0; i < 3; i++) this.pips[i]!.style.setProperty('--f', Math.max(0, Math.min(1, st - i)).toFixed(2));

    const s = g.state;
    if (s) {
      const hp = Math.ceil(s.hp);
      const max = s.maxHp;
      if (hp !== this.last.hp || max !== this.last.max) {
        this.last.hp = hp;
        this.last.max = max;
        const f = `scaleX(${Math.max(0, Math.min(1, hp / max)).toFixed(3)})`;
        this.hpFill.style.transform = f;
        this.hpGhost.style.transform = f;
        this.hpText.textContent = `${hp} / ${max}`;
      }
      if (s.level !== this.last.lvl) {
        this.last.lvl = s.level;
        this.lvl.textContent = String(s.level);
      }
      if (s.money !== this.last.money) {
        this.last.money = s.money;
        this.money.textContent = String(s.money);
      }
      const xf = s.xpNeeded > 0 ? s.xp / s.xpNeeded : 1;
      if (Math.abs(xf - this.last.xp) > 0.001) {
        this.last.xp = xf;
        this.xp.style.transform = `scaleX(${xf.toFixed(4)})`;
      }
    }

    // banners, one at a time; `bn` on the root lets the tracker step aside
    this.bannerBusy -= dt;
    // a place's card is scenery: it steps aside when a fight starts, and does not come up in one
    const fight = (this.game?.mobs.inCombat ?? 0) > 0;
    if (fight) {
      if (this.bannerSoft && this.bannerBusy > 0.9 && this.bannerBusy < 3.4) {
        this.banner.classList.add('cut');
        this.bannerBusy = 0.32;
      }
      while (this.bannerQueue[0]?.soft) this.bannerQueue.shift();
    }
    // nor does any card sit across the face of whoever is talking: it waits for the panel to close
    const talk = !!this.game?.rpg.panels.isOpen;
    if (talk && this.bannerNow && this.bannerBusy > 0.32) {
      if (this.bannerBusy > 3.4) this.banner.classList.remove('on');
      else this.banner.classList.add('cut');
      if (!this.bannerNow.soft) this.bannerQueue.unshift(this.bannerNow);
      this.bannerBusy = 0.32;
    }
    if (this.bannerBusy <= 0) this.bannerNow = null;
    if (this.bannerBusy <= 0 && this.bannerQueue.length && !talk) {
      const b = this.bannerQueue.shift()!;
      this.bannerNow = b;
      this.bannerSoft = !!b.soft;
      this.bannerH.textContent = b.title;
      this.bannerP.textContent = b.sub ?? '';
      // the title's length sets its type size (hud.css: .banner --fit)
      this.banner.style.setProperty('--n', String(Math.max(8, b.title.length)));
      this.banner.classList.remove('on', 'cut');
      void this.banner.offsetWidth;
      this.banner.classList.add('on');
      this.bannerBusy = 3.9;
    }
    // the banner fades over its last 0.75 s: the tracker (and the names and bubbles under it) wait
    // until it is gone, not nearly gone, so the two never cross
    const up = this.bannerBusy > 0.12;
    if (up !== this.bannerUp) {
      this.bannerUp = up;
      this.root.classList.toggle('bn', up);
    }

    // world-anchored numbers
    const cam = g.gfx.camera;
    const w = innerWidth;
    const h = innerHeight;
    for (const n of this.nums) {
      if (!n.live) continue;
      n.t += dt;
      const u = n.t / n.life;
      if (u >= 1) {
        n.live = false;
        n.el.style.display = 'none';
        continue;
      }
      _p.copy(n.pos).project(cam);
      if (_p.z > 1) {
        n.el.style.opacity = '0';
        continue;
      }
      const x = (_p.x * 0.5 + 0.5) * w + n.vx * u;
      const y = (-_p.y * 0.5 + 0.5) * h + n.vy * (1 - (1 - u) * (1 - u)) * 0.5;
      const pop = u < 0.12 ? 0.6 + (u / 0.12) * (n.big ? 0.9 : 0.6) : (n.big ? 1.5 : 1.2) - Math.min(1, (u - 0.12) * 3) * (n.big ? 0.5 : 0.2);
      n.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${pop.toFixed(2)})`;
      n.el.style.opacity = u > 0.7 ? ((1 - u) / 0.3).toFixed(2) : '1';
    }
    for (const hh of this.hurt) {
      if (hh.t <= 0) continue;
      hh.t = Math.max(0, hh.t - dt * 1.3);
      hh.el.style.opacity = hh.t.toFixed(2);
      hh.el.style.transform = `rotate(${hh.ang.toFixed(3)}rad)`;
    }
  }
}
