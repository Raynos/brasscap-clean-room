// The extras' own HUD: a small card for a running happening or activity
// (title, objective, clock or score), the 3-2-1 countdown, and the result
// card (tap to close). Its own DOM under hud.root, styled by extras.css.
// Every setter writes the DOM only when the text actually changed.
import './extras.css';
import type { Medal } from './logic';

function el(tag: string, cls: string, parent?: HTMLElement): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  parent?.appendChild(e);
  return e;
}

/** Writes textContent only on change. */
class Text {
  private v = '';
  constructor(readonly e: HTMLElement) {}
  set(s: string): void {
    if (s === this.v) return;
    this.v = s;
    this.e.textContent = s;
  }
}

export interface ResultCard {
  title: string;
  score: string;
  medal: Medal;
  /** "New best!" or "Best 12.3 s". */
  best: string;
  isNew: boolean;
  /** Pay-out or a reason it was called off. */
  sub: string;
}

export class ExtrasHud {
  readonly root: HTMLElement;
  private readonly card: HTMLElement;
  private readonly title: Text;
  private readonly line: Text;
  private readonly value: Text;
  private readonly count: HTMLElement;
  private readonly result: HTMLElement;
  private cardOn = false;
  private urgent = false;
  private resultT = 0;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'xtra', parent);
    this.card = el('div', 'xcard', this.root);
    this.title = new Text(el('div', 'xt', this.card));
    this.line = new Text(el('div', 'xl', this.card));
    this.value = new Text(el('div', 'xv', this.card));
    this.count = el('div', 'xcount', this.root);
    this.result = el('div', 'xresult', this.root);
    this.result.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.hideResult();
    });
  }

  showCard(title: string, line: string, value = ''): void {
    this.title.set(title);
    this.line.set(line);
    this.value.set(value);
    this.setUrgent(false);
    if (!this.cardOn) {
      this.cardOn = true;
      this.card.classList.add('on');
    }
  }

  setLine(s: string): void {
    this.line.set(s);
  }

  setValue(s: string): void {
    this.value.set(s);
  }

  /** The clock is running out. */
  setUrgent(on: boolean): void {
    if (on === this.urgent) return;
    this.urgent = on;
    this.card.classList.toggle('urgent', on);
  }

  /** One line at the side: it is going on, and the drifter is not. */
  fold(on: boolean): void {
    if (on === this.folded) return;
    this.folded = on;
    this.card.classList.toggle('fold', on);
  }
  private folded = false;

  hideCard(): void {
    this.fold(false);
    if (!this.cardOn) return;
    this.cardOn = false;
    this.card.classList.remove('on');
  }

  /** Big centred "3", "2", "1", "Go!" (pulses each time it is called). */
  countdown(s: string): void {
    this.count.textContent = s;
    this.count.classList.remove('on');
    // restart the pulse
    void this.count.offsetWidth;
    this.count.classList.add('on');
  }

  showResult(r: ResultCard): void {
    this.result.replaceChildren();
    el('div', 'xt', this.result).textContent = r.title;
    el('div', `xs ${r.medal}`, this.result).textContent = r.score;
    if (r.medal) el('div', `xm ${r.medal}`, this.result).textContent = r.medal;
    el('div', r.isNew ? 'xb new' : 'xb', this.result).textContent = r.best;
    if (r.sub) el('div', 'xsub', this.result).textContent = r.sub;
    el('div', 'xtap', this.result).textContent = 'tap to close';
    this.result.classList.add('on');
    this.resultT = 7;
  }

  hideResult(): void {
    this.resultT = 0;
    this.result.classList.remove('on');
  }

  /** A fight, or a scene: the card is read in two seconds, and out of the picture. */
  hurry(): void {
    this.resultT = Math.min(this.resultT, 2);
  }

  update(dt: number): void {
    if (this.resultT > 0) {
      this.resultT -= dt;
      if (this.resultT <= 0) this.hideResult();
    }
  }
}
