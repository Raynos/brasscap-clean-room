// The in-play HUD: one DOM tree, restyled by CSS for portrait phone,
// landscape phone and desktop. Panels (bags, map, quests ...) live elsewhere.
import * as THREE from 'three';
import { bus } from '../core/events';
import { hudShow, type HudShow } from './quiet-logic';
import { MoveBar } from './moves';
import { getSkill } from '../game/data/skills';
import { Messages, TOAST_HOLD, type Banner } from './messages-logic';
import { clearDamage, fightBand } from './fight-labels';
import { GunGuide, LegTurn, openingTurn, pointing } from './gun-guide';
import { clampLabel, countUp, placeNumber, type Tally } from './spread-logic';
import { input, type Action } from '../input';
import type { Game } from '../game/game';
import { icon } from './icons';
import { RiderPortrait } from './rider-portrait';
import { Thumbs } from './thumbs';
import './phone.css';
import './play.css';
import './journey.css';
import '../title/title-boarding.css';
import { boarding, ticket } from '../title/title-boarding';
import { foeEffects, riderEffects } from './effects';
import { windowHeight, windowWidth } from './window-size';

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
  { act: 'jump', cls: 'b-jump', ic: 'jump', key: 'Space' },
  { act: 'holster', cls: 'b-holster', ic: 'holster', key: 'X', size: 'small' },
  { act: 'ranged', cls: 'b-swap', ic: 'swap', key: '2', size: 'small', only: 'fp' },
  { act: 'heal', cls: 'b-heal', ic: 'heal', key: 'H', size: 'small' },
  { act: 'dynamite', cls: 'b-dynamite', ic: 'dynamite', key: 'G', size: 'small' },
  { act: 'lariat', cls: 'b-lariat', ic: 'lariat', key: 'T', size: 'small' },
  { act: 'mount', cls: 'b-mount', ic: 'mount', key: 'V', size: 'small' },
  // (the phone's own two: the blade's aim button draws the gun, and the wheel of things carried)
  { act: 'holster', cls: 'b-draw', ic: 'ranged', key: '' },
  { act: 'confirm', cls: 'b-wheel', ic: 'wheel', key: '' },
];

/** Each skill's own picture (it was one star for all of them). */
const SKILL_ICON: Record<string, string> = {
  rev_fan: 'fan',
  rev_deadeye: 'eye',
  lever_rapid: 'fan',
  lever_crack: 'crack',
  coach_both: 'shotgun',
  coach_slug: 'bang',
  buffalo_steady: 'eye',
  buffalo_big_fifty: 'bang',
  crank_reap: 'reap',
  crank_dig_in: 'dig_in',
  knife_lunge: 'sprint',
  knife_throw: 'knife',
  sabre_whirl: 'reload',
  sabre_charge: 'sprint',
  pick_sunder: 'pick',
  pick_cave_in: 'peak',
  maul_quake: 'maul',
  maul_spike: 'bang',
  hatchet_throw: 'hatchet',
  hatchet_flurry: 'sprint',
};

/** Buttons whose cooldown keeps the plate and the moves up. */
const STIRS = new Set(['skill1', 'skill2', 'heal', 'dynamite', 'lariat']);

const ACTION_NAMES: Partial<Record<Action, string>> = {
  attack: 'Attack', aim: 'Aim', reload: 'Reload', dodge: 'Dodge', jump: 'Jump',
  holster: 'Switch weapon', ranged: 'Swap guns', heal: 'Drink tonic', dynamite: 'Dynamite',
  lariat: 'Lariat', mount: 'Mount', skill1: 'First skill', skill2: 'Second skill', confirm: 'Wheel',
};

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
  damage: boolean;
  anchor?: THREE.Vector3;
  /** Where it was put to stand clear of the others (screen px from its point), and its size. */
  ox: number;
  oy: number;
  w: number;
  h: number;
  /** A stream's number: what it has counted up to, and on whom. */
  tally?: Tally;
  /** Where it was last drawn (its centre). */
  sx: number;
  sy: number;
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
  private readonly progress: ReturnType<typeof ticket>;
  private portrait?: RiderPortrait;
  private game: Game | null = null;
  private btns = new Map<string, HTMLButtonElement>();
  /** The buttons under the thumbs, on a phone (thumbs.ts). */
  thumbs!: Thumbs;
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
  /** Desktop: the mouse is loose and does not turn the view. */
  private lookLine!: HTMLElement;
  private looseT = 0;
  private promptText!: HTMLElement;
  private promptKey!: HTMLElement;
  private promptIc = 'interact';
  private readonly legTurn = new LegTurn();
  private lastSign = '';
  private readonly openingGuide = new GunGuide();
  private sinceMount = Infinity;
  private quietRide = false;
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
  /** One queue for the banner, the toast line and the coach's hints (messages-logic.ts). */
  readonly messages = new Messages();
  /** What was put up and when (seconds of page time): read by the look tools to count lines a minute. */
  readonly said: { t: number; kind: string; text: string }[] = [];
  private msgRev = -1;
  private bannerUp = false;
  private bannerHeld = false;
  private bannerH!: HTMLElement;
  private bannerP!: HTMLElement;
  private readonly riderFx = el('div', 'rider-fx');
  private readonly foeFx = el('div', 'foe-fx');
  private effectT = 0;
  /** The moves and the sheet buttons: when they show (moves.ts). */
  readonly bar: MoveBar;

  constructor(root: HTMLElement) {
    this.root = root;
    // ---- loading card
    this.boot = el('div', 'boot journey', `<h1>Brasscap<small>Mesa</small></h1><div class="foot boarding">${boarding}</div>`);
    this.progress = ticket(this.boot);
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
      e.append(el('b', ''));
      hd.append(e);
      this.hurt.push({ el: e, t: 0, ang: 0 });
    }
    root.append(hd);

    // ---- player plate
    const plate = el(
      'div',
      'plate',
      `<div class="lvl">1</div><div class="bars"><div class="bar-hp"><b></b><i></i><span></span></div><div class="pips"><i></i><i></i><i></i><div class="money">${icon('cash')}<span>0</span></div></div></div>`,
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
    this.target = el('div', 'target', `<div class="nm"></div><div class="nm state"></div><div class="bar-hp"><b></b><i></i></div>`);
    this.tName = this.target.querySelector('.nm')!;
    this.tFill = this.target.querySelector('.bar-hp i')!;
    this.tGhost = this.target.querySelector('.bar-hp b')!;
    root.append(this.tracker, this.target);
    root.append(this.riderFx, this.foeFx);

    // ---- feed, banner, prompt, crosshair, ammo
    this.feed = el('div', 'feed');
    this.feed.setAttribute('role', 'status');
    this.banner = el('div', 'banner', '<div class="bn-in"><h2></h2><p></p></div>');
    this.bannerH = this.banner.querySelector('h2')!;
    this.bannerP = this.banner.querySelector('p')!;
    this.promptEl = el('div', 'prompt', `<span class="k"></span><span class="tx"></span>`);
    this.promptKey = this.promptEl.querySelector('.k')!;
    this.promptText = this.promptEl.querySelector('.tx')!;
    input.bindButton(this.promptText, 'interact', { tapOrLook: true });
    input.bindButton(this.promptEl, 'interact');
    this.cross = el('div', 'cross', '<i></i><i></i><i></i><i></i><i></i>');
    this.ammo = el('div', 'ammo', '<b>6</b><small>/ 24</small>');
    this.lookLine = el('div', 'look-line', 'Click to look around');
    root.append(this.feed, this.banner, this.cross, this.ammo, this.promptEl, this.lookLine);

    // ---- action buttons
    const actions = el('div', 'actions');
    for (const b of BUTTONS) {
      const e = el(
        'button',
        `btn ${b.cls} ${b.size ?? ''} ${b.only ? 'only-' + b.only : ''}`,
        `${icon(b.ic)}<i class="cd"></i><span class="cdn"></span><span class="n"></span><span class="key">${b.key}</span>`,
      );
      e.dataset.act = b.act;
      const name = b.ic === 'fire' ? 'Fire' : b.cls === 'b-draw' ? 'Draw' : ACTION_NAMES[b.act]!;
      e.setAttribute('aria-label', name);
      if (b.key) e.dataset.title = `${name} (${b.key})`;
      // (the wheel runs its own finger: thumbs.ts)
      if (b.cls !== 'b-wheel') input.bindButton(e, b.act, { lookWhileHeld: !!b.look, repeat: b.repeat, as: b.act === 'dodge' ? () => (this.layoutKind === 'desktop' ? 'dodge' : this.thumbs.dodgeAct()) : undefined });
      actions.append(e);
      this.btns.set(b.cls.split(' ').pop()!.replace('b-', ''), e);
    }
    root.append(actions);
    this.thumbs = new Thumbs(root, actions, this.btns, this.promptEl);
    // (on a phone the plate opens the rider's page, whose tabs lead everywhere: there is no menu column)
    input.bindButton(plate, 'character');

    const xp = el('div', 'xp', '<i></i>');
    this.xp = xp.firstElementChild as HTMLElement;
    root.append(xp);
    this.bar = new MoveBar(actions, menu, xp, this.btns, () => (this.layoutKind === 'desktop' ? desktopScale(windowWidth(), windowHeight()) : 1));

    this.panels = el('div', 'panels');
    root.append(this.panels);

    // a quest moving opens the tracker out for a while
    for (const ev of ['quest:accepted', 'quest:progress', 'quest:objective', 'quest:completed'] as const) bus.on(ev, () => (this.questT = 0));
    bus.on('toast', (t) => {
      // loot goes to the chat ledger instead, once a log is listening
      if (this.takeToast?.(t)) return;
      this.toast(t.text, t.kind, t.color, t.key);
    });
    bus.on('player:died', () => root.classList.add('fallen'));
    bus.on('player:respawned', () => root.classList.remove('fallen'));
    bus.on('banner', (b) => this.showBanner(b.title, b.sub, b.now, b.soft));
    bus.on('mount:changed', ({ mounted }) => { this.sinceMount = mounted ? 0 : Infinity; });
    this.messages.onShow = (kind, text) => {
      this.said.push({ t: Math.round(performance.now()) / 1000, kind, text });
      if (this.said.length > 400) this.said.splice(0, 100);
    };
    this.layout();
  }

  // ------------------------------------------------------------ boot
  loading(f: number, msg: string): void {
    this.progress(f, msg);
  }

  loaded(): void {
    if (!this.game) return;
    if (this.game.frames === 0) {
      requestAnimationFrame(() => this.loaded());
      return;
    }
    // A scene may still be holding black over the first rendered frame.
    // Keep Main Street behind the ticket until the ink has faded away.
    const shade = this.root.querySelector<HTMLElement>('#story .black');
    if (Number(shade?.style.opacity) > 0) this.boot.classList.add('curtain');
    this.progress(1, 'Ride out', this.game.frames);
    this.boot.classList.add('arrived');
    setTimeout(() => this.boot.classList.add('gone'), 480);
    setTimeout(() => this.boot.remove(), 800);
  }

  bind(game: Game): void {
    this.game = game;
  }

  layout(): void {
    const w = windowWidth();
    const h = windowHeight();
    const coarse = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
    const kind: HudLayout = !coarse ? 'desktop' : w > h ? 'landscape' : 'portrait';
    this.layoutKind = kind;
    this.root.classList.remove('portrait', 'landscape', 'desktop');
    this.root.classList.add(kind);
    this.thumbs?.place(kind);
    for (const b of this.btns.values()) b.title = kind === 'desktop' ? b.dataset.title ?? '' : '';
    this.root.style.setProperty('--k', String(kind === 'desktop' ? desktopScale(w, h) : 1));
    if (this.promptEl?.classList.contains('on')) this.promptKey.innerHTML = kind === 'desktop' ? 'F' : icon(this.promptIc);
  }

  // ------------------------------------------------------------ messages
  /** Queue a toast: one thing is said at a time (update() puts each up in turn). */
  toast(text: string, kind: string = 'info', color?: string, key?: string): void {
    this.messages.toast({ text, kind, color, key });
  }

  private showToast(text: string, kind: string, color?: string, same = false): void {
    const t = el('div', `t ${kind}${same ? ' same' : ''}`);
    t.textContent = text;
    if (color) t.style.color = color;
    // one slot: the one before steps out for it
    this.clearFeed();
    this.feed.prepend(t);
    setTimeout(() => t.remove(), (TOAST_HOLD + 0.9) * 1000);
  }

  private clearFeed(): void {
    while (this.feed.firstElementChild) this.feed.firstElementChild.remove();
  }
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
    this.root.classList.toggle('mail', n > 0);
    b.dataset.n = n > 0 ? String(n) : '';
    const label = n > 0 ? `Talk (L): ${n} for you` : 'Talk (L)';
    b.title = label;
    b.setAttribute('aria-label', label);
  }

  /** `level`: a level up ("Level 2"), which rides on a quest's card that comes with it. */
  showBanner(title: string, sub?: string, now = false, soft = false, level = /^Level \d+$/.test(title)): void {
    const card = { title, sub, now, soft, level };
    if (this.game?.player.mode === 'dead' && !level && !soft) this.messages.fall(card);
    else this.messages.banner(card);
  }

  /**
   * Take back cards that no longer fit where the drifter stands (a place left
   * behind by a ride or a step over a border): queued ones go, and one on
   * screen is cut short.
   */
  dropBanners(stale: (b: Banner) => boolean): void {
    this.messages.drop(stale);
  }

  /**
   * A fresh start (waking after a death): the banner and the line go at once,
   * place cards waiting go, and the target bar and every floating number go.
   */
  reset(): void {
    this.messages.clear();
    this.setTarget(null);
    for (const n of this.nums) {
      n.live = false;
      n.el.style.display = 'none';
    }
    for (const h of this.hurt) {
      h.t = 0;
      h.el.style.opacity = '0';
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
      this.promptEl.classList.toggle('climb', ic === 'climb');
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
    const cd = frac.toFixed(3);
    const left = secs > 0.95 ? String(Math.ceil(secs)) : '';
    const was = this.badge(b);
    if (was.cd !== cd) b.style.setProperty('--cd', (was.cd = cd));
    // a skill, a tonic or a stick of dynamite used: the hotbar stays up while it comes back
    if (frac > 0.001 && STIRS.has(name)) {
      this.stirT = 0;
      this.bar.stir();
    }
    if (was.left !== left) (b.querySelector('.cdn') as HTMLElement).textContent = was.left = left;
  }

  /** What a button's badges last said. Written again unchanged, a number is a new piece of text to the browser: it worked out the look of 340 elements for it, every frame. */
  private readonly badges = new WeakMap<HTMLElement, { cd: string; left: string; n: string }>();
  private badge(b: HTMLElement): { cd: string; left: string; n: string } {
    let was = this.badges.get(b);
    if (!was) this.badges.set(b, (was = { cd: '', left: '', n: '' }));
    return was;
  }

  /** Small count badge (tonics, dynamite). */
  count(name: string, n: number | null): void {
    const b = this.btns.get(name);
    if (!b) return;
    const said = n === null ? '' : String(n);
    const was = this.badge(b);
    if (was.n === said) return;
    (b.querySelector('.n') as HTMLElement).textContent = was.n = said;
    b.classList.toggle('off', n === 0);
  }

  setIcon(name: string, ic: string): void {
    const b = this.btns.get(name);
    if (!b) return;
    if (b.dataset.ic === ic) return;
    b.dataset.ic = ic;
    b.querySelector('svg')!.outerHTML = icon(ic);
  }

  /** The picture on a skill's button: by the skill. */
  skill(name: string, id: string | undefined): void {
    this.show(name, !!id);
    const b = this.btns.get(name);
    if (!id || !b || b.dataset.skill === id) return;
    b.dataset.skill = id;
    this.setIcon(name, SKILL_ICON[id] ?? 'star');
    const skill = getSkill(id);
    if (skill) {
      b.setAttribute('aria-label', skill.name);
      b.dataset.title = `${skill.name} (${name === 'skill1' ? 'Q' : 'E'}) · ${skill.desc}`;
      if (this.layoutKind === 'desktop') b.title = b.dataset.title;
    }
  }

  show(name: string, on: boolean): void {
    this.btns.get(name)?.classList.toggle('hide', !on);
  }

  setRegion(name: string): void {
    if (this.last.region === name) return;
    this.last.region = name;
    this.region.textContent = name;
  }

  /** A scene can give the camera back halfway down a lift. Keep the last name. */
  hideRegion(hidden: boolean): void {
    this.region.hidden = hidden;
  }

  /** Put up what the queue holds now, and take down what it no longer does. */
  private drawMessage(): void {
    const m = this.messages;
    const n = m.now;
    if (n?.kind === 'banner') {
      const b = n.banner;
      this.clearFeed();
      this.bannerH.textContent = b.title;
      this.bannerP.textContent = b.sub ?? '';
      // the title's length sets its type size (hud.css: .banner --fit)
      this.banner.style.setProperty('--n', String(Math.max(8, b.title.length)));
      this.banner.classList.remove('on', 'cut');
      void this.banner.offsetWidth;
      this.banner.classList.add('on');
      return;
    }
    // the banner is down: by its own fade, cut short (a fight), or gone at once (a talk, a wake: no ghost)
    if (this.banner.classList.contains('on')) {
      if (m.ended === 'gone') this.banner.classList.remove('on', 'cut');
      else if (m.ended === 'cut') this.banner.classList.add('cut');
    }
    if (n?.kind === 'toast') this.showToast(n.toast.text, n.toast.kind, n.toast.color, n.same);
    else if (m.ended !== 'fade') this.clearFeed();
  }

  /** A number that pops out of the world at `pos`. `of`: the foe a stream of shots is on; his number counts up. */
  number(pos: THREE.Vector3, text: string, kind: '' | 'crit' | 'hurt' | 'heal' | 'xp' | 'miss' = '', follow = false, of?: object): void {
    const on = of && countUp(this.nums, of, Number(text), kind === 'crit');
    if (on) {
      // (it stays where it was put and beats once: started over, it would hop about his head)
      on.big = on.tally!.gold;
      on.life = on.big ? 1.15 : 0.85;
      on.t = 0.08 * on.life;
      on.el.className = on.big ? 'crit' : '';
      on.el.textContent = String(on.tally!.sum);
      on.w = Math.max(on.w, on.el.offsetWidth * (on.big ? 1.5 : 1.2) + 4);
      return;
    }
    let n = this.nums.find((x) => !x.live);
    if (!n) {
      if (this.nums.length >= 28) return;
      const e = document.createElement('span');
      this.numsEl.append(e);
      n = { el: e, t: 0, life: 1, pos: new THREE.Vector3(), vx: 0, vy: 0, live: false, big: false, damage: false, ox: 0, oy: 0, w: 0, h: 0, sx: 0, sy: 0 };
      this.nums.push(n);
    }
    n.live = true;
    n.t = 0;
    n.life = kind === 'crit' ? 1.15 : 0.85;
    n.pos.copy(pos);
    n.anchor = follow ? pos : undefined;
    n.tally = of && { of, sum: Number(text), gold: kind === 'crit' };
    // (a counting number hangs by the foe while the stream is on him)
    n.vy = of ? -36 : -(120 + Math.random() * 50);
    if (kind === 'xp') {
      // the kill's pay rises straight up off the body, slower than a blow's number
      n.life = 1.3;
      n.vy = -110;
    }
    n.big = kind === 'crit';
    n.damage = (kind === '' || n.big || kind === 'hurt') && /^\d+$/.test(text);
    n.el.className = kind;
    n.el.textContent = text;
    n.el.style.display = '';
    n.el.style.opacity = '0';
    // Clear of the others: in a scrum blows land at one point, and the drifter's own hurt lands on
    // his back where the foes' numbers are. His goes out to his left; each takes the first clear place
    // on a fan about its point, and drifts on away from it (spread-logic.ts).
    const cam = this.game?.gfx.camera;
    const maxScale = n.big ? 1.5 : 1.2;
    // (a counting number is given room for the digit it will grow)
    n.w = n.el.offsetWidth * maxScale * (of ? 1.5 : 1) + 4;
    n.h = n.el.offsetHeight * maxScale + 4;
    n.ox = 0;
    n.oy = 0;
    if (cam) {
      _p.copy(pos).project(cam);
      const w = windowWidth();
      const h = windowHeight();
      const k = this.layoutKind === 'desktop' ? 1.5 : 1;
      const side = _p.x < 0 ? -1 : 1;
      const px = (_p.x * 0.5 + 0.5) * w + (kind === 'hurt' ? -70 * k : n.damage ? side * (24 * k + n.w / 2) : 0);
      const py = (-_p.y * 0.5 + 0.5) * h;
      const live: { x: number; y: number; w: number; h: number }[] = [];
      for (const o of this.nums) if (o !== n && o.live && o.t < 0.6) live.push({ x: o.sx, y: o.sy, w: o.w, h: o.h });
      const at = placeNumber(px, py - (n.damage ? n.h / 2 : 0), n.w, n.h, live, w, h, k);
      n.ox = at.x - (_p.x * 0.5 + 0.5) * w;
      n.oy = at.y - py;
      n.sx = at.x;
      n.sy = at.y;
    }
    // (it drifts on the way it was put: out from the point, a little)
    n.vx = kind === 'xp' || of ? 0 : Math.sign(n.ox || Math.random() - 0.5) * (14 + Math.random() * 22);
  }

  /** Flash an arc toward where the hurt came from (angle relative to view, radians, 0 = ahead). */
  hurtFrom(angle: number): void {
    const h = this.hurt.reduce((a, b) => (a.t < b.t ? a : b));
    h.t = 1;
    h.ang = angle;
  }

  private pipsAt = NaN;
  // ------------------------------------------------------------ frame
  update(dt: number): void {
    const g = this.game;
    if (!g) return;
    const fp = g.cam.fpTarget > 0.5;
    this.thumbs.update(dt, g);
    this.sinceMount += dt;
    // The key still works at speed. Only put away the reminder.
    const quietRide = this.layoutKind === 'desktop' && this.promptIc === 'mount' && !!g.horse?.mounted &&
      (g.story?.page.speaking || (this.sinceMount > 3 && g.horse.gait !== 'stand'));
    if (quietRide !== this.quietRide) {
      this.quietRide = quietRide;
      this.promptEl.classList.toggle('ride-quiet', quietRide);
    }
    // a mouse the browser has not given back does not turn the view, and nothing else says so (after half a second:
    // most times it is back at once; and not in a browser that a script drives, which may never be given it)
    this.looseT = input.mouseLoose && !navigator.webdriver ? this.looseT + dt : 0;
    this.lookLine.classList.toggle('on', this.looseT > 0.5);
    const canvas = g.rpg?.panels.riderCanvas;
    if (canvas !== this.portrait?.canvas) {
      this.portrait?.dispose();
      this.portrait = canvas ? new RiderPortrait(g, canvas) : undefined;
    }
    this.portrait?.draw(dt);
    this.bar.update(dt, g, this.layoutKind === 'desktop');
    if ((this.effectT -= dt) <= 0) {
      this.effectT = 0.1;
      const own = riderEffects(g.state.buffs, this.layoutKind === 'desktop');
      const other = foeEffects(g.mobs?.focus ?? g.mobs?.boss);
      const mount = this.btns.get('mount')!;
      const ride = g.horse?.mounted ? 'Dismount' : 'Mount';
      if (mount.getAttribute('aria-label') !== ride) {
        mount.setAttribute('aria-label', ride);
        mount.dataset.title = ride + ' (V)';
        if (this.layoutKind === 'desktop') mount.title = mount.dataset.title;
      }
      if (own !== this.riderFx.textContent) this.riderFx.textContent = own;
      if (other !== this.foeFx.textContent) {
        this.foeFx.textContent = other;
        this.target.querySelector('.state')!.textContent = other;
      }
    }
    if (this.layoutKind !== 'desktop' && (input.moveX || input.moveY)) this.root.classList.add('moved');
    if (fp !== this.last.fp) {
      this.last.fp = fp;
      this.root.classList.toggle('fp', fp);
    }
    // the quiet HUD: health and dodge pips only when they matter, the tracker one line at rest
    {
      const fight = (g.mobs?.inCombat ?? 0) > 0;
      // Every lookout on the train has aggro from the start, even four
      // cars away. Keep the compass on the roofs as the camera turns.
      const turn = (fight && !g.story?.opening.on) || g.story?.director.scene ? undefined : openingTurn(g.cam.yaw,
        g.story?.opening.on ? g.train?.riding?.yaw : undefined,
        g.state?.save.quests.mq01?.objective, g.rpg?.panels.walkingAim, g.player.pos.x, g.player.pos.z);
      const roof = g.story?.opening.on ? g.train?.riding : null;
      const aim = g.rpg?.panels.walkingAim;
      const leg = roof ? -roof.off : turn !== undefined ? aim?.leg : undefined;
      const blocked = roof ? g.story.opening.guarding || !!g.mobs.focus : fight;
      const looking = !!(input.lookX || input.lookY) || g.cam.director.idle < .8;
      const clear = !g.story?.director.scene && !g.rpg?.panels.isOpen && !g.state.dead;
      if (this.legTurn.follow(clear ? leg : undefined, turn ?? 0, blocked, looking, dt) && turn !== undefined) {
        g.cam.director.follow('play', g.cam.yaw - turn, 4, dt, {pitch:-.15});
      }
      const metres = roof ? roof.off - g.train.loco.off -
        ((g.player.pos.x-roof.pos.x)*Math.sin(roof.yaw) + (g.player.pos.z-roof.pos.z)*Math.cos(roof.yaw)) : aim?.remaining;
      this.openingGuide.opening(this.root, clear && !blocked && leg !== undefined ? turn : undefined, metres ?? 0);
      // The sign by the task points in every quest, however near it is: a diamond said "here" with the sheriff behind the back.
      // (in a scene one walks about in too, such as the shot-off hat; a filmed one has no display at all)
      // (and with something after him: outside town something nearly always is, and running from it is when one asks the way)
      const mine = this.tracker.querySelector<HTMLElement>('.q')?.dataset.q;
      const point = turn ?? (!mine || mine !== g.rpg?.panels.walkingFor ? undefined : pointing(g.cam.yaw, aim, g.player.pos.x, g.player.pos.z));
      const sign = point === undefined ? '' : (Math.round(point * 20) / 20).toFixed(2) + 'rad';
      if (sign !== this.lastSign) {
        this.lastSign = sign;
        if (sign) this.tracker.style.setProperty('--turn', sign);
        else this.tracker.style.removeProperty('--turn');
      }
      const s = g.state;
      if (s && Math.ceil(s.hp) !== this.lastHp) {
        this.lastHp = Math.ceil(s.hp);
        this.stirT = 0;
      }
      this.stirT = fight ? 0 : this.stirT + dt;
      this.questT += dt;
      const armed = g.combat?.stance === 'gun' || fp;
      const q = hudShow({ fight, hp: s?.hp ?? 1, hpMax: s?.maxHp ?? 1, stamina: g.player.stamina, staminaMax: 3, sinceStir: this.stirT, sinceQuest: this.questT, armed });
      if (q.bars !== this.quiet.bars) {
        // (hud.css decides what the class puts away: a phone's bar and pips, with the purse drawn in
        // beside the badge; on a desktop the plate and the hotbar both, as the street's painting has it)
        this.root.classList.toggle('calm', !q.bars);
      }
      this.quiet = q;
    }
    // dodge charges
    const st = g.player.stamina;
    if (st !== this.pipsAt) {
      this.pipsAt = st;
      for (let i = 0; i < 3; i++) this.pips[i]!.style.setProperty('--f', Math.max(0, Math.min(1, st - i)).toFixed(2));
    }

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
        // (a new level or a coin earned brings the plate up a moment to show it)
        if (this.last.lvl >= 0) this.stirT = 0;
        this.last.lvl = s.level;
        this.lvl.textContent = String(s.level);
      }
      if (s.money !== this.last.money) {
        if (this.last.money >= 0) this.stirT = 0;
        this.last.money = s.money;
        this.money.textContent = String(s.money);
      }
      const xf = s.xpNeeded > 0 ? s.xp / s.xpNeeded : 1;
      if (Math.abs(xf - this.last.xp) > 0.001) {
        this.last.xp = xf;
        this.xp.style.transform = `scaleX(${xf.toFixed(4)})`;
      }
    }

    // what the HUD says: one thing at a time (messages-logic.ts). A talk, a fight and a full panel
    // are what it needs to know.
    const msg = this.messages;
    msg.tick(dt, {
      // (and nothing is said over a boss's own shot: it waits, as for a talk)
      talk: !!g.rpg?.panels.isOpen || !!g.bossStage?.quiet, fight: (g.mobs?.inCombat ?? 0) > 0,
      // CSS animations run even while the GPU is preparing its first frame.
      holdBanners: g.player.mode !== 'dead' && (this.boot.isConnected || g.story?.page.coversBanner ||
        (!!g.story?.opening.on && (g.story.opening.waitingForCue || !!g.mobs?.focus))),
    });
    if (msg.rev !== this.msgRev) {
      this.msgRev = msg.rev;
      this.drawMessage();
    }
    // the banner fades over its last 0.75 s: the tracker (and the names and bubbles under it) wait
    // until it is gone, not nearly gone, so the two never cross
    if (msg.bannersHeld !== this.bannerHeld) {
      this.bannerHeld = msg.bannersHeld;
      this.banner.classList.toggle('held', this.bannerHeld);
    }
    const up = msg.now?.kind === 'banner' && !this.bannerHeld;
    if (up !== this.bannerUp) {
      this.bannerUp = up;
      this.root.classList.toggle('bn', up);
    }

    // world-anchored numbers
    const cam = g.gfx.camera;
    const w = windowWidth();
    const h = windowHeight();
    for (const n of this.nums) {
      if (!n.live) continue;
      n.t += dt;
      const u = n.t / n.life;
      if (u >= 1) {
        n.live = false;
        n.el.style.display = 'none';
        continue;
      }
      _p.copy(n.anchor ?? n.pos).project(cam);
      // (a blow landed off the glass shows nothing: kept whole, it stood at the edge with no one there)
      if (_p.z > 1 || Math.abs(_p.x) > 1.08) {
        n.el.style.opacity = '0';
        continue;
      }
      // (kept whole on the glass: a "+20 XP" at the left edge lost its plus)
      let x = clampLabel((_p.x * 0.5 + 0.5) * w + n.ox + n.vx * u, n.w, w);
      let y = (-_p.y * 0.5 + 0.5) * h + n.oy + n.vy * (1 - (1 - u) * (1 - u)) * 0.5;
      if (n.damage) {
        const spot = clearDamage(x, y, n.w, n.h, w, h, this.layoutKind === 'desktop', g.mobs.plateRects);
        if (!spot) {
          n.el.style.opacity = '0';
          continue;
        }
        x = spot.x;
        y = spot.y;
      } else if (n.el.className === 'xp') {
        // (the pay for a tall beast rose behind the quest card)
        const band = fightBand(w, h, this.layoutKind === 'desktop');
        y = Math.max(band.top + n.h / 2, y);
      }
      n.sx = x;
      n.sy = y;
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
