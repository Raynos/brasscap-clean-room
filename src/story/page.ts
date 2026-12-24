// The story's page: subtitles, black, a hold to skip, the one tap, the book
// Amos writes in, the page of the ledger, and the roll. Drawing only: the
// director and story.ts say what is on it. Ticked on the clock, not the game's.
import { bookOf, BY, MADE_WITH, TITLE } from './credits';
import './story.css';
import { input } from '../input';
import { icon } from '../ui/icons';
import { hintDevice } from '../ui/hint-device';
import { npcName } from './names';
import { below } from './clear';
import { callAt, COUNT } from './roll';
import { COAT_NAME, cleanName, ROSTER } from './roster';
import { scriptLine } from './script';

/** Held, they skip. (Not Escape: that is the pause menu, in a scene as everywhere.) */
const KEYS = new Set(['Space', 'Enter', 'KeyE', 'KeyF']);

export class StoryPage {
  readonly root = document.createElement('div');
  /** Wants the reins off the player: bars, no HUD, a skip. */
  private isHeld = false;
  private down = new Set<string>();
  private pressed = false;
  private line: string | null = null;
  private blackTo = 0;
  private blackNow = 0;
  private blackRate = 3;
  private hintLeft = 0;
  private readonly el: Record<'black' | 'sub' | 'hint' | 'skip' | 'tap' | 'sheet' | 'roll', HTMLElement>;
  private sheetKey: ((e: KeyboardEvent) => void) | null = null;

  constructor(private readonly hud: HTMLElement) {
    this.root.id = 'story';
    this.root.innerHTML = `<div class="bars"></div><div class="black"></div><div class="roll"><div class="up"></div><div class="trade"></div><div class="n"></div></div>
      <div class="hint"></div><div class="sub" aria-live="polite"></div><button type="button" class="tap"></button>
      <div class="sheet"></div><button type="button" class="skip"><i></i><span></span></button>`;
    const q = (s: string) => this.root.querySelector<HTMLElement>(s)!;
    this.el = { black: q('.black'), sub: q('.sub'), hint: q('.hint'), skip: q('.skip'), tap: q('.tap'), sheet: q('.sheet'), roll: q('.roll') };
    const strike = document.createElement('button');
    strike.className = 'strike';
    strike.type = 'button';
    strike.setAttribute('aria-label', 'Attack');
    strike.innerHTML = icon('attack');
    input.bindButton(strike, 'attack');
    this.root.append(strike);
    hud.append(this.root);
    const hold = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      this.down.add('skip');
    };
    this.el.skip.addEventListener('pointerdown', hold);
    for (const ev of ['pointerup', 'pointercancel', 'blur'] as const) addEventListener(ev, () => this.down.delete('skip'));
    addEventListener('blur', () => this.down.clear());
    this.el.tap.addEventListener('click', () => (this.pressed = true));
    addEventListener('keydown', (e) => {
      if (!this.isHeld || this.isAway || this.sheetKey || !KEYS.has(e.code)) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) {
        this.down.add(e.code);
        this.pressed = true;
      }
    }, true);
    addEventListener('keyup', (e) => this.down.delete(e.code), true);
  }

  /** A scene has the screen, or gives it back. */
  held(on: boolean, yields = false): void {
    this.root.classList.toggle('yields', on && yields);
    if (!on) this.uncard();
    if (!on) this.clear(false);
    if (on === this.isHeld) return;
    this.isHeld = on;
    this.root.classList.toggle('held', on);
    this.hud.classList.toggle('story-on', on);
    this.down.clear();
    this.pressed = false;
    if (on) this.el.skip.querySelector('span')!.textContent = hintDevice(input.device, this.hud) === 'kbm' ? 'Hold Space to skip' : 'Hold to skip';
  }

  /** Not even the skip over a picture that is held (it still answers). */
  clear(on: boolean): void {
    if (on === this.isClear) return;
    this.isClear = on;
    this.root.classList.toggle('clear', on);
  }
  private isClear = false;

  /** A free scene has the lens: the HUD is out of the picture, but every button still answers. */
  soft(on: boolean): void {
    this.hud.classList.toggle('story-soft', on);
    // (asked every frame, and a class taken off that was not there still sets the browser to work)
    if (!on && this.hud.classList.contains('story-card')) this.hud.classList.remove('story-card');
  }

  /** Something is up over the scene (the pause menu): its keys are not ours, and none is held through it. */
  set away(on: boolean) {
    if (on && !this.isAway) {
      this.down.clear();
      this.pressed = false;
    }
    this.isAway = on;
  }
  private isAway = false;

  /** Is a skip held this frame (the button, a key, the pad)? */
  get skipping(): boolean {
    return this.isHeld && (this.down.size > 0 || input.down('confirm'));
  }

  /** The one tap, once. */
  takeTap(): boolean {
    const p = this.pressed || input.pressed('confirm');
    this.pressed = false;
    return p;
  }

  subtitle(id: string | null): void {
    if (id === this.line) return;
    this.line = id;
    const l = id ? scriptLine(id) : null;
    this.el.sub.classList.toggle('on', !!l);
    if (!l) return;
    this.el.sub.replaceChildren();
    const who = document.createElement('b');
    who.textContent = npcName(l.who);
    this.el.sub.append(who, l.text);
    this.lineUnder(true);
  }

  /** The HUD lets a spoken line finish before showing a quest card. */
  get speaking(): boolean {
    return this.line !== null;
  }

  /** A card hidden by the fade, the scene or the current instruction
   * has had none of its reading time yet. */
  get coversBanner(): boolean {
    return this.blackNow > 0 || this.blackTo > 0 || this.isHeld || this.hintLeft > 0 || this.speaking;
  }

  /** What the words up now tell the player to press: the phone's one jump and dodge button is that while they stand. */
  get names(): 'jump' | 'dodge' | null {
    return this.hintLeft > 0 ? this.hintNames : null;
  }
  private hintKind?: 'mount' | 'move';
  private hintNames: 'jump' | 'dodge' | null = null;

  /** Words up the middle for a moment ("Get down!"); `names`, the action they tell the player to press. */
  hint(text: string, sub = '', secs = 2.5, names: 'jump' | 'dodge' | null = null, kind?: 'mount' | 'move'): void {
    this.hintKind = kind;
    this.hintNames = names;
    this.el.hint.dataset.action = sub ? names ?? kind ?? '' : '';
    this.el.hint.replaceChildren(text);
    if (sub) {
      const s = document.createElement('small');
      s.textContent = sub;
      if (kind === 'mount') s.insertAdjacentHTML('afterbegin', icon('mount'));
      else if (names && hintDevice(input.device,this.hud) === 'touch')
        s.insertAdjacentHTML('afterbegin', icon(names === 'dodge' ? 'roll' : 'jump'));
      this.el.hint.append(s);
    }
    this.el.hint.classList.add('on');
    this.hintLeft = secs;
    this.clearOf();
    if (this.line) this.lineUnder();
  }

  /** Are big words up? */
  get hinting(): boolean {
    return this.hintLeft > 0;
  }

  /** Whatever was being said to the player before a scene began is gone when it does. */
  hush(only?: 'mount' | 'move'): void {
    if (only && only !== this.hintKind) return;
    this.el.hint.classList.remove('on');
    this.hintLeft = 0;
  }

  /**
   * The big words go under whatever the HUD has up in the middle of the picture (the tracker, a foe's
   * card, a lesson), wherever this layout keeps it: measured, so no width can print one on another.
   */
  private clearOf(): void {
    const h = this.el.hint;
    const ui = h.closest('#ui');
    if (!ui) return;
    h.style.top = '';
    const mine = h.getBoundingClientRect();
    const all = ui.getBoundingClientRect();
    let y = mine.top;
    for (const sel of ['.tracker .q', '.coach.on', '.target.on', '.vitals']) {
      for (const el of ui.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.height && r.right > mine.left - 6 && r.left < mine.right + 6 && r.bottom + 10 > y && r.top < y + mine.height + 10) y = r.bottom + 10;
      }
    }
    if (y !== mine.top) h.style.top = `${y - all.top}px`;
  }

  /**
   * A spoken line goes under every card that is up, however many lines each has. `anew`: words just put there; a line being
   * read only ever gives way, it does not climb back when the card is gone.
   */
  private lineUnder(anew = false): void {
    const s = this.el.sub;
    const ui = s.closest('#ui');
    this.lookIn = 0.5;
    if (!ui) return;
    if (anew) s.style.translate = '';
    // (in a scene the words are at the foot, and there are no cards)
    if (this.isHeld) return;
    const cards = [...ui.querySelectorAll('#story .hint.on, .target.on, .bossbar.on, .coach.on, .tracker .q')].filter((c) => getComputedStyle(c).visibility !== 'hidden');
    const down = below(s.getBoundingClientRect(), cards.map((c) => c.getBoundingClientRect()), 8);
    if (down) s.style.translate = `0 ${(parseFloat(s.style.translate.split(' ')[1] ?? '') || 0) + down}px`;
  }
  private lookIn = 0;

  /** The name of the thing, over black. */
  title(text: string, sub: string, secs: number): void {
    const el = document.createElement('div');
    el.className = 'title';
    const s = document.createElement('small');
    s.textContent = sub;
    el.append(text, s);
    this.root.append(el);
    setTimeout(() => el.remove(), secs * 1000);
  }

  /** Whose fight this is: a name under the picture, until the scene is over. */
  card(name: string): void {
    this.uncard();
    const el = (this.carded = document.createElement('div'));
    el.className = 'name';
    el.textContent = name;
    this.root.append(el);
  }
  uncard(): void {
    this.carded?.remove();
    this.carded = null;
  }
  private carded: HTMLElement | null = null;

  /** Nothing of the world can be seen. */
  get dark(): boolean {
    return this.blackNow === 1;
  }

  /** Fade to black (1) or out of it (0) over `secs`. */
  black(to: number, secs = 0.4): void {
    this.blackTo = to;
    this.blackRate = secs > 0 ? 1 / secs : Infinity;
    if (secs <= 0) {
      this.blackNow = to;
      this.el.black.style.opacity = String(to);
    }
  }

  tick(dt: number, s: { held: number; waiting: string | null }): void {
    if (this.blackNow !== this.blackTo) {
      const d = this.blackRate * dt;
      this.blackNow = this.blackTo > this.blackNow ? Math.min(this.blackTo, this.blackNow + d) : Math.max(this.blackTo, this.blackNow - d);
      this.el.black.style.opacity = String(this.blackNow);
    }
    if (this.hintLeft > 0 && (this.hintLeft -= dt) <= 0) this.el.hint.classList.remove('on');
    if (this.line && (this.lookIn -= dt) <= 0) this.lineUnder();
    if (this.isHeld) (this.el.skip.firstElementChild as HTMLElement).style.transform = `scaleX(${s.held})`;
    const on = !!s.waiting;
    if (this.el.tap.classList.contains('on') !== on) {
      this.el.tap.classList.toggle('on', on);
      if (on) {
        this.el.tap.textContent = s.waiting;
        this.pressed = false;
      }
    }
  }

  // ---------------------------------------------------------------- sheets

  get sheetUp(): boolean {
    return this.el.sheet.classList.contains('on');
  }

  private sheet(html: string): HTMLElement {
    this.el.sheet.innerHTML = `<div class="paper">${html}</div>`;
    this.el.sheet.classList.add('on');
    return this.el.sheet.firstElementChild as HTMLElement;
  }

  closeSheet(): void {
    this.el.sheet.classList.remove('on');
    this.el.sheet.replaceChildren();
    if (this.sheetKey) removeEventListener('keydown', this.sheetKey, true);
    this.sheetKey = null;
  }

  /** The Deacon's page: Sam's line among the others, and who sold them. */
  ledger(name: string): void {
    const i = ROSTER.findIndex((r) => r.lamp === 212);
    const rows = ROSTER.slice(i - 3, i + 3);
    const p = this.sheet('<h3>Received at the Mission for C. Crowe</h3><table><tbody></tbody></table>');
    const body = p.querySelector('tbody')!;
    for (const r of rows) {
      const tr = document.createElement('tr');
      if (r.lamp === 212) tr.className = 'sam';
      const [first, ...rest] = r.name.split(' ');
      for (const t of [rest.length ? `${rest.join(' ')}, ${first === 'Samuel' ? 'Sam' : first}` : r.name, `Lamp ${r.lamp}`, `$${r.owed}`]) {
        const td = document.createElement('td');
        td.textContent = t;
        tr.append(td);
      }
      body.append(tr);
      if (r.lamp !== 212) continue;
      // under his name and no other: this is who sold Sam, not who sold them all
      const by = document.createElement('tr');
      by.className = 'sam sold';
      by.innerHTML = '<td colspan="3"><span>Sold by</span> <em></em></td>';
      by.querySelector('em')!.textContent = name;
      body.append(by);
    }
    setTimeout(() => p.querySelector('.sold')?.classList.add('on'), 3200);
  }

  /** Amos's book: the name is in it already. Resolves with what is left there. */
  book(current: string): Promise<string> {
    return new Promise((done) => {
      const p = this.sheet('<h3>A. Clay, Deputy. Persons met.</h3><p>Out of the river, on the paid lift, no hat to speak of:</p><input maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="Your name"><button type="button">That\'s it</button>');
      const inp = p.querySelector('input')!;
      inp.value = current || COAT_NAME;
      const end = () => {
        if (!this.sheetUp) return;
        const name = cleanName(inp.value);
        this.closeSheet();
        done(name);
      };
      p.querySelector('button')!.addEventListener('click', end);
      this.keys((e) => e.code === 'Enter' || e.code === 'Escape' ? end() : undefined);
    });
  }

  /** One page for somebody who was here before the story was. */
  recap(paras: readonly string[]): Promise<void> {
    return new Promise((done) => {
      const p = this.sheet('<h3>Since you were last here</h3><div></div><button type="button">Go on</button>');
      for (const t of paras) {
        const el = document.createElement('p');
        el.textContent = t;
        p.querySelector('div')!.append(el);
      }
      const end = () => {
        if (!this.sheetUp) return;
        this.closeSheet();
        done();
      };
      p.querySelector('button')!.addEventListener('click', end);
      this.keys((e) => e.code === 'Enter' || e.code === 'Escape' ? end() : undefined);
    });
  }

  /** While a sheet is up the game hears no keys. */
  private keys(fn: (e: KeyboardEvent) => void): void {
    this.sheetKey = (e) => {
      e.stopPropagation();
      if (e.code === 'Enter' || e.code === 'Escape') e.preventDefault();
      fn(e);
    };
    addEventListener('keydown', this.sheetKey, true);
  }

  // ---------------------------------------------------------------- the roll

  /** The credits, `u` of the way by (0 to 1), over whatever is in the picture; null puts them away. */
  credits(u: number | null, you = ''): void {
    if (u === null) {
      this.bill?.remove();
      this.bill = null;
      return;
    }
    if (!this.bill) {
      const add = (to: HTMLElement, tag: string, cls: string, text = ''): HTMLElement => {
        const e = document.createElement(tag);
        e.className = cls;
        e.textContent = text;
        to.append(e);
        return e;
      };
      const box = document.createElement('div');
      box.className = 'credits';
      const col = add(box, 'div', 'col');
      const { home, crew } = bookOf(you);
      add(col, 'p', 'title', TITLE);
      if (BY) add(col, 'p', 'by', BY);
      add(col, 'p', 'head', 'Home');
      const h = add(col, 'div', 'home');
      for (const n of home) add(h, 'p', '', n);
      add(col, 'p', 'head', 'And on the hill');
      const c = add(col, 'div', 'crew');
      for (const n of crew) add(c, 'p', '', n);
      const m = add(col, 'div', 'made');
      for (const l of MADE_WITH) add(m, 'p', '', l);
      this.root.prepend(box);
      this.bill = box;
    }
    const col = this.bill.firstElementChild as HTMLElement;
    const all = this.bill.clientHeight + col.offsetHeight;
    col.style.transform = `translate3d(0,${(this.bill.clientHeight - all * u).toFixed(1)}px,0)`;
    this.bill.style.opacity = String(Math.min(1, u * 25, (1 - u) * 25));
  }
  private bill: HTMLElement | null = null;

  /** The count, `t` seconds in; null puts it away. */
  roll(t: number | null, name = ''): void {
    const r = this.el.roll;
    const { n: k, call } = callAt(t ?? 0);
    // (nothing over the book's own page, nor a shade with no name in it)
    r.classList.toggle('on', t !== null && (!!call || t >= COUNT.you));
    if (t === null) return;
    const [up, trade, n] = [...r.children] as HTMLElement[];
    if (t >= COUNT.you) {
      up!.className = 'up';
      up!.textContent = name;
      trade!.textContent = '';
      n!.textContent = `${COUNT.names} and one`;
      return;
    }
    up!.className = `up${call?.by ? '' : ' soft'}${call?.who.dead ? ' quiet' : ''}`;
    up!.textContent = call ? call.who.name : '';
    // (the dead get their own line from Sato, under the name, when the name has been said)
    const here = !!call?.answer && t > call.t + call.answer.at;
    trade!.textContent = !call ? '' : here ? 'Here.' : call.who.dead ? (t > call.t + 0.7 ? call.who.line : '') : call.who.trade;
    n!.textContent = k ? `${k} of ${COUNT.names}` : '';
  }
}
