// The buttons under the thumbs on a phone, on the page: puts each where its
// layout says (thumbs-logic.ts), shows those the moment calls for, and runs
// the wheel. The buttons themselves are hud.ts's, shared with the desktop bar.
import type { Game } from '../game/game';
import { gapAhead, lowAhead } from '../game/gap';
import { input } from '../input';
import { bus } from '../core/events';
import { icon } from './icons';
import { aimDoes, dodgeDoes, LAYOUTS, pickLayout, placeOf, THUMBS, thumbsShown, WHEEL, WHEEL_AT, wheelPick, type Place, type Ride, type ThumbFacts, type ThumbId, type WheelId, type WheelTarget } from './thumbs-logic';

/** Which elements stand at a place (two where the blade's and the gun's differ). */
const ELS: Record<Exclude<ThumbId, 'prompt'>, readonly string[]> = {
  attack: ['attack', 'fire'],
  aim: ['aim', 'draw'],
  dodge: ['dodge'],
  skill1: ['skill1'],
  skill2: ['skill2'],
  heal: ['heal'],
  wheel: ['wheel'],
};
const WHEEL_EL: Record<WheelId, string> = { lariat: 'lariat', dynamite: 'dynamite', mount: 'mount', holster: 'holster', reload: 'reload', swap: 'swap' };

export class Thumbs {
  readonly layout = LAYOUTS[pickLayout(typeof location === 'undefined' ? '' : location.search)];
  /** What is on the glass now (the checks read it). */
  shown = new Set<ThumbId>();
  private on = false;
  private open = false;
  private openT = 0;
  private dodge: 'dodge' | 'jump' = 'dodge';
  private gap = false;
  private gapT = 0;
  private gapHold = 0;
  private lowHold = 0;
  private catcher: HTMLElement;
  private word: HTMLElement;
  private readonly targets: WheelTarget[] = [];
  private drag: { id: number; x: number; y: number; was: boolean } | null = null;
  private key = -1;
  private readonly facts: ThumbFacts = {
    gun: false, fight: false, prompt: false, gap: false, hurt: false, tonics: 0,
    hasGun: false, skill1: false, skill2: false, ride: 'none',
  };

  constructor(
    private root: HTMLElement,
    actions: HTMLElement,
    private btns: ReadonlyMap<string, HTMLElement>,
    private prompt: HTMLElement,
  ) {
    this.catcher = document.createElement('div');
    this.catcher.className = 'wheel-catch';
    this.word = document.createElement('div');
    this.word.className = 'wheel-word';
    actions.prepend(this.catcher);
    actions.append(this.word);
    this.catcher.addEventListener('pointerdown', () => this.shut());
    for (const w of WHEEL) this.btns.get(WHEEL_EL[w.id])?.classList.add('wi');
    // (a tap on one of the wheel's things is a button like any other; the wheel shuts after it)
    for (const w of WHEEL) this.btns.get(WHEEL_EL[w.id])?.addEventListener('pointerup', () => this.open && this.shut());
    const b = this.btns.get('wheel');
    if (b) {
      b.addEventListener('pointerdown', (e) => {
        if (!this.on || !input.enabled) return;
        e.preventDefault();
        this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, was: this.open };
        try {
          b.setPointerCapture(e.pointerId);
        } catch {
          /* the finger is gone already */
        }
        if (!this.open) this.show();
        // One layout read per gesture. This includes safe insets, handedness
        // and a press off the centre of the wheel button.
        this.targets.length = 0;
        for (const { id } of WHEEL) {
          const r = this.btns.get(WHEEL_EL[id])!.getBoundingClientRect();
          if (r.width) this.targets.push({ id, x: r.left + r.width / 2 - e.clientX, y: r.top + r.height / 2 - e.clientY });
        }
      });
      b.addEventListener('pointermove', (e) => {
        if (this.drag?.id === e.pointerId) this.point(wheelPick(e.clientX - this.drag.x, e.clientY - this.drag.y, this.usable, this.targets));
      });
      b.addEventListener('pointerup', (e) => {
        const d = this.drag;
        if (d?.id !== e.pointerId) return;
        this.drag = null;
        const id = wheelPick(e.clientX - d.x, e.clientY - d.y, this.usable, this.targets);
        if (id) {
          input.inject.tap(WHEEL.find((w) => w.id === id)!.act);
          this.shut();
        } else if (d.was) this.shut();
        else this.point(null);
      });
      b.addEventListener('pointercancel', () => {
        this.drag = null;
        this.shut();
      });
    }
  }

  /** The dodge button's action now (hud.ts binds it to this). */
  readonly dodgeAct = () => this.dodge;

  get wheelOpen(): boolean {
    return this.open;
  }

  private usable = (id: WheelId): boolean => {
    const e = this.btns.get(WHEEL_EL[id]);
    return !!e && !e.classList.contains('hide') && !e.classList.contains('off') && !(id === 'reload' && !this.root.classList.contains('fp'));
  };

  private show(): void {
    this.open = true;
    this.openT = 0;
    this.root.classList.add('wheel-on');
    for (const w of WHEEL) {
      const e = this.btns.get(WHEEL_EL[w.id])!;
      e.classList.toggle('dim', !this.usable(w.id));
      // (a second gun has a place only for whoever carries one)
      e.classList.toggle('wx', w.id === 'swap' && e.classList.contains('hide'));
    }
    this.point(null);
    bus.emit('sfx', { name: 'ui_click' });
  }

  shut(): void {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('wheel-on');
  }

  private point(id: WheelId | null): void {
    for (const w of WHEEL) this.btns.get(WHEEL_EL[w.id])!.classList.toggle('at', w.id === id);
    this.word.textContent = id === 'mount' && this.facts.ride === 'horse' ? 'Dismount' : id ? WHEEL.find((w) => w.id === id)!.label : '';
  }

  /** Put every button where the layout has it; on a desktop, take our marks off. */
  place(kind: 'portrait' | 'landscape' | 'desktop'): void {
    this.on = kind !== 'desktop';
    this.root.classList.toggle('ph', this.on);
    this.root.classList.remove('lk-disc', 'lk-square', 'lk-plate');
    this.key = -1;
    this.shut();
    if (!this.on) {
      for (const e of this.btns.values()) {
        for (const k of ['left', 'right', 'bottom', 'width', 'height'] as const) e.style[k] = '';
        e.classList.remove('off-glass');
        if (e.dataset.does === 'jump') {
          delete e.dataset.does;
          e.querySelector('svg')!.outerHTML = icon('dodge');
          e.setAttribute('aria-label', 'Dodge');
        }
      }
      return;
    }
    this.root.classList.add(`lk-${this.layout.look}`);
    const side = kind === 'portrait' ? this.layout.tall : this.layout.wide;
    const put = (e: HTMLElement | null | undefined, p: Place, size = p.w, h = p.h ?? size, ox = 0, oy = 0) => {
      if (!e) return;
      const s = e.style;
      s.width = `${size}px`;
      s.height = `${h}px`;
      s.left = p.l !== undefined ? `calc(${p.l + ox - size / 2}px + var(--sl))` : 'auto';
      s.right = p.l !== undefined ? 'auto' : `calc(${(p.r ?? 0) - ox - size / 2}px + var(--sr))`;
      s.bottom = `calc(${p.b + oy - h / 2}px + var(--sb2))`;
    };
    for (const id of THUMBS) {
      if (id === 'prompt') put(this.prompt.querySelector<HTMLElement>('.k'), placeOf(side, id));
      else for (const n of ELS[id]) put(this.btns.get(n), placeOf(side, id));
    }
    const words = this.prompt.querySelector<HTMLElement>('.tx');
    if (words) {
      this.prompt.style.setProperty('--word-right', `calc(${side.words.r}px + var(--sr))`);
      this.prompt.style.setProperty('--word-bottom', `calc(${side.words.b}px + var(--sb2))`);
      const jump = side.at.dodge;
      const above = Math.max(side.words.b, jump.b + (jump.h ?? jump.w) / 2 + 48);
      this.prompt.style.setProperty('--grip-bottom', `calc(${above}px + var(--sb2))`);
      words.style.maxWidth = `${side.words.w}px`;
    }
    for (const w of WHEEL) put(this.btns.get(WHEEL_EL[w.id]), side.ring, WHEEL_AT.item, WHEEL_AT.item, Math.sin(w.at) * side.ring.w, Math.cos(w.at) * side.ring.w);
    put(this.word, side.ring, 96, 20);
  }

  private ride(g: Game): Ride {
    if (g.horse?.mounted) return 'horse';
    if (g.train?.driving) return 'cab';
    if (g.handcar?.riding) return Math.abs(g.handcar.v) < 0.3 ? 'cab' : 'line';
    if (g.carts?.riding) return 'line';
    if (g.zipline?.on) return 'wire';
    if (g.ladders?.on) return 'ladder';
    return 'none';
  }

  update(dt: number, g: Game): void {
    if (!this.on) return;
    if (this.open) {
      this.openT += dt;
      if (this.openT > WHEEL_AT.shut || !input.enabled || g.state.dead) this.shut();
      else g.slow(WHEEL_AT.slow, 0.05);
    }
    const st = g.state;
    const p = g.player;
    const ride = this.ride(g);
    // the edge or the crate ahead, felt for ten times a second and held a moment, so the button does not flicker
    this.gapT -= dt;
    this.gapHold -= dt;
    this.lowHold -= dt;
    if (this.gapT <= 0) {
      this.gapT = 0.1;
      if (ride === 'none' && p.mode === 'move' && p.grounded) {
        if (gapAhead(g.physics, p.pos.x, p.pos.y, p.pos.z, Math.sin(p.yaw), Math.cos(p.yaw))) this.gapHold = 0.3;
        // (ahead of the stick: in a fight he may face the foe and walk another way)
        const at = Math.hypot(input.moveX, input.moveY) > 0.2 ? g.cam.yaw - Math.atan2(input.moveX, input.moveY) : p.yaw;
        if (lowAhead(g.physics, p.pos.x, p.pos.y, p.pos.z, Math.sin(at), Math.cos(at))) this.lowHold = 0.3;
      }
    }
    this.gap = this.gapHold > 0;
    const gun = g.cam.fpTarget > 0.5 || g.combat?.stance === 'gun';
    const f = this.facts;
    f.gun = gun;
    f.ride = ride;
    // (a shooting gallery too: "shoot the tins", it said, and there was a sword to press)
    f.fight = (g.mobs?.inCombat ?? 0) > 0 || g.extras?.activities.run?.def.weapon === 'ranged';
    f.prompt = this.prompt.classList.contains('on');
    f.gap = this.gap;
    // (or one of Bess's barrels, rolling at them)
    f.low = this.lowHold > 0 || !!g.trainFight?.barrels.coming(p.pos) || !!g.trainFight?.cut?.leapNow;
    f.hint = g.story?.page.names ?? null;
    // Keep a roll available in a fight on a moving train (at an edge; a crate in the way is still jumped).
    f.marked = !!g.mobs?.underBlow || ((f.fight || !!g.queen?.mob) && !!g.train?.riding && g.train.speed > 3);
    // (a drink is in reach as soon as there is something to mend)
    f.hurt = !gun && !f.fight && st.hp < st.maxHp * 0.95;
    f.tonics = f.hurt && st.bestTonic() ? 1 : 0;
    f.hasGun = !this.btns.get('holster')?.classList.contains('hide');
    f.skill1 = !this.btns.get('skill1')?.classList.contains('hide');
    f.skill2 = !this.btns.get('skill2')?.classList.contains('hide');
    this.dodge = dodgeDoes(f) as 'dodge' | 'jump';
    const key = +gun | (+f.fight << 1) | (+f.prompt << 2) | (f.tonics << 3) | (+f.hasGun << 4) |
      (+f.skill1 << 5) | (+f.skill2 << 6) | (this.dodge === 'jump' ? 128 : 0);
    if (key === this.key) return;
    this.key = key;
    this.shown = thumbsShown(f);
    for (const id of THUMBS) if (id !== 'prompt') for (const n of ELS[id]) this.btns.get(n)?.classList.toggle('off-glass', !this.shown.has(id) || (n === 'draw' && aimDoes(gun) !== 'holster') || (n === 'aim' && aimDoes(gun) !== 'aim'));
    const d = this.btns.get('dodge');
    if (d && d.dataset.does !== this.dodge) {
      d.dataset.does = this.dodge;
      d.setAttribute('aria-label', this.dodge === 'jump' ? 'Jump' : 'Dodge');
      d.querySelector('svg')!.outerHTML = icon(this.dodge === 'jump' ? 'jump' : 'roll');
    }
  }
}
