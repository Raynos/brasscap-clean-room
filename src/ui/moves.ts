// The moves and the sheet buttons on the glass: when they show, and what
// counts as tried. The rules are quiet-logic.ts (when) and moves-logic.ts
// (tried); this half listens and writes classes, on the bar and the menu
// themselves and never on the whole HUD, so that a bar coming or going costs
// the page those few squares and no layout.
import type { Game } from '../game/game';
import { input, type Action } from '../input';
import { learning, markUse, type Flags } from './moves-logic';
import { barShown, LINGER, mouseBy, sheetsShown, type BarFacts } from './quiet-logic';
import { windowHeight, windowWidth } from './window-size';

/** The keys that are a move's: any of them brings the bar. */
const MOVES: readonly Action[] = ['attack', 'aim', 'skill1', 'skill2', 'reload', 'dodge', 'jump', 'holster', 'melee', 'ranged', 'heal', 'dynamite', 'lariat', 'mount'];
const SHEETS: readonly Action[] = ['map', 'quests', 'bags', 'character', 'chat', 'pause'];

export class MoveBar {
  /** Settings: the bar never leaves. */
  always = false;
  /** What shows now (the checks read it). */
  readonly shown = { bar: true, sheets: true };
  private readonly facts: BarFacts = { always: false, learning: true, fight: false, sinceMove: 0, sinceSheet: 0 };
  private readonly on: string[] = [];
  private lastHp = -1;
  private lastXp = -1;
  private sinceXp = Infinity;
  private xpOn = true;
  private armed = false;
  private slowT = 0;

  constructor(
    private readonly actions: HTMLElement,
    private readonly menu: HTMLElement,
    private readonly xp: HTMLElement,
    private readonly btns: ReadonlyMap<string, HTMLElement>,
    private readonly scale: () => number,
  ) {
    // (a mouse that turns the view says nothing: only one let loose can be on its way to a button)
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || input.pointerLocked) return;
      const by = mouseBy(e.clientX, e.clientY, windowWidth(), windowHeight(), this.scale());
      if (by === 'sheets') this.facts.sinceSheet = 0;
      else if (by === 'bar') this.facts.sinceMove = 0;
    }, { passive: true });
    // (whoever goes from button to button by the keyboard has to find them there)
    addEventListener('keydown', (e) => {
      if (e.key === 'Tab') this.facts.sinceMove = this.facts.sinceSheet = 0;
    }, { passive: true });
    // (the wheel runs its own finger: thumbs.ts)
    btns.get('wheel')?.addEventListener('pointerdown', () => (this.wheeled = true));
  }
  private wheeled = false;

  /** Something on the bar is on its way back. */
  stir(): void {
    this.facts.sinceMove = 0;
  }

  /** The move or skill a button stands for now, or null when it is not on the glass. */
  private id(name: string, b: HTMLElement, g: Game, desk: boolean): string | null {
    const c = b.classList;
    if (c.contains('hide') || c.contains('off-glass') || (desk ? name === 'draw' || name === 'wheel' || name === 'swap' : c.contains('wi') || name === 'jump')) return null;
    if (c.contains(g.cam.fpTarget > 0.5 ? 'only-tp' : 'only-fp')) return null;
    if (name === 'skill1' || name === 'skill2') return b.dataset.skill ?? null;
    if (name === 'draw') return 'holster';
    return name === 'dodge' ? b.dataset.does ?? 'dodge' : name;
  }

  private pressed(g: Game, desk: boolean, flags: Flags): void {
    let any = false;
    for (const a of MOVES) {
      if (!input.pressed(a)) continue;
      any = true;
      const id = a === 'skill1' || a === 'skill2' ? this.btns.get(a)?.dataset.skill
        : a === 'attack' && g.cam.fpTarget > 0.5 ? 'fire' : a === 'ranged' || a === 'melee' ? 'holster' : a;
      // (E with a blade that has no second skill is nobody's move; a phone has some of its moves on the wheel)
      if (id && (!desk || this.on.includes(id))) markUse(flags, id);
    }
    if (this.wheeled) {
      this.wheeled = false;
      any = true;
      markUse(flags, 'wheel');
    }
    if (any) this.facts.sinceMove = 0;
    for (const a of SHEETS) if (input.pressed(a)) this.facts.sinceSheet = 0;
  }

  update(dt: number, g: Game, desk: boolean): void {
    const s = g.state, flags = s.save.flags, f = this.facts;
    f.sinceMove += dt;
    f.sinceSheet += dt;
    this.sinceXp += dt;
    this.pressed(g, desk, flags);

    f.fight = g.mobs.inCombat > 0 || g.mobs.noticing > 0;
    const armed = g.combat.stance === 'gun';
    if (s.hp < this.lastHp || f.fight || (armed && !this.armed)) f.sinceMove = 0;
    this.lastHp = s.hp;
    this.armed = armed;
    if (s.xp !== this.lastXp) {
      if (this.lastXp >= 0) this.sinceXp = 0;
      this.lastXp = s.xp;
    }

    f.always = this.always;
    this.slowT -= dt;
    if (this.slowT <= 0) {
      this.slowT = 0.1;
      this.on.length = 0;
      for (const [name, b] of this.btns) {
        const id = this.id(name, b, g, desk);
        if (id) this.on.push(id);
      }
      f.learning = learning(flags, s.save.quests.mq01?.state === 'done', this.on);
    }
    const bar = barShown(f), sheets = sheetsShown(f);
    if (bar !== this.shown.bar) this.actions.classList.toggle('away', !(this.shown.bar = bar));
    if (sheets !== this.shown.sheets) this.menu.classList.toggle('away', !(this.shown.sheets = sheets));
    const xp = bar || this.sinceXp < LINGER;
    if (xp !== this.xpOn) this.xp.classList.toggle('away', !(this.xpOn = xp));
  }
}
