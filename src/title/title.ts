// The title screen, and the choice of drifter. It stands on its own: no
// three.js, no physics, nothing of the game or the story, so it can be in the
// first small file with everything else still on its way.
//
// Its ground is a still picture. When the live world is drawing on the canvas
// behind it, live(true) fades the still away and the same words stay up.
//
//   const title = openTitle({ root, hasSave, touch, onAnswer: (a) => … });
//   title.wait('Laying track', 0.4);   // after the answer, while the game loads
//   title.live(true);                  // the world is behind it now
//   title.close();                     // the player has the reins
import './title.css';
import './title-boarding.css';
import { boarding, ticket } from './title-boarding';
import { PRINTS, TitleLogic, WHO, type TitleAnswer, type TitlePage } from './title-logic';

export type { TitleAnswer, TitlePage };

/** A still for an upright screen and one for a wide one. */
export interface Still {
  p: string;
  d: string;
}

export interface TitleOpts {
  root: HTMLElement;
  /** There is a save to continue. */
  hasSave: boolean;
  /** Fingers, not a mouse (the words only). */
  touch: boolean;
  /** One line over the buttons. */
  msg?: string;
  /** The ground until the world is there: pictures of the game's own world. */
  still?: Still;
  /** Given once. The title stays up, taking nothing more, until close(). */
  onAnswer(a: TitleAnswer): void;
  /** The credits, sent for when they are asked for: a line each, and what sort of line it is. Without it there is no word for them. */
  credits?(): Promise<readonly { cls: string; words: string }[]>;
  /** The page has turned (a live world may move its camera). */
  onPage?(p: TitlePage): void;
}

export interface Title {
  readonly el: HTMLElement;
  readonly page: TitlePage;
  /** The live world is drawing behind this (or has stopped). */
  live(on: boolean): void;
  /** What is being waited for, and how much of it is done (0..1). */
  wait(words: string, done: number): void;
  close(): void;
}

const STILL: Still = { p: import.meta.env.BASE_URL + 'loading-p.jpg', d: import.meta.env.BASE_URL + 'loading-d.jpg' };

export function openTitle(o: TitleOpts): Title {
  const logic = new TitleLogic(o.hasSave);
  const still = o.still ?? STILL;
  const el = document.createElement('div');
  el.className = 'title-screen';
  el.dataset.page = 'title';
  el.innerHTML = `
    <picture class="ts-still"><source media="(orientation: portrait)"><img alt=""></picture>
    <div class="ts-shade"></div>
    <header><h1><span>Brasscap</span><b>Mesa</b></h1><div class="ts-notes" aria-hidden="true"><i></i><i class="s"></i><i class="s"></i><i></i></div></header>
    <h2>Who is it?</h2>
    <div class="ts-who"></div>
    <button type="button" class="ts-back" data-front="back">Back</button>
    <nav><div class="msg"></div><button type="button" data-front="continue">Continue</button><button type="button" data-front="new">New game</button></nav>
    <button type="button" class="ts-credits" data-front="credits">Credits</button>
    <div class="ts-wait boarding">${boarding}</div>`;
  const $ = <T extends HTMLElement>(q: string): T => el.querySelector<T>(q)!;
  const progress = ticket($('.ts-wait'));
  el.querySelector('source')!.srcset = still.p;
  $<HTMLImageElement>('img').src = still.d;
  $('.msg').textContent = o.msg ?? '';
  const cont = $<HTMLButtonElement>('[data-front="continue"]');
  const fresh = $<HTMLButtonElement>('[data-front="new"]');
  const cards = new URLSearchParams(location.search).get('cards');
  const who = $('.ts-who');
  who.dataset.cards = cards === 'tintype' || cards === 'cameo' ? cards : 'cabinet';
  if (!o.hasSave) cont.remove();
  if (!o.credits) $('.ts-credits').hidden = true;
  for (const w of WHO) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.drifter = String(w.id);
    const n = document.createElement('b');
    n.textContent = w.name;
    const s = document.createElement('span');
    s.textContent = w.sub;
    const caption = document.createElement('span');
    caption.className = 'ts-caption';
    caption.append(n, s);
    b.append(caption);
    who.append(b);
  }

  // A hidden <img> would still send for the portraits on Continue.
  // Keep each button usable before decoding and on a failed request.
  const hangPrints = (): void => {
    for (const b of who.querySelectorAll<HTMLButtonElement>('[data-drifter]')) {
      if (b.firstElementChild?.tagName === 'IMG') continue;
      const photo = new Image(480, 600);
      photo.alt = '';
      photo.draggable = false;
      photo.decoding = 'async';
      photo.onerror = () => b.classList.add('missing');
      photo.src = import.meta.env.BASE_URL + 'title/' + PRINTS[Number(b.dataset.drifter)] + '.webp';
      b.prepend(photo);
    }
  };

  /** Put on the page what the logic now says. */
  const show = (): void => {
    const turned = el.dataset.page !== logic.page;
    // (once answered, the page that was up stays up)
    if (logic.page === 'gone') el.classList.add('answered');
    else el.dataset.page = logic.page;
    fresh.textContent = logic.armed ? `${o.touch ? 'Tap' : 'Click'} again: the old save is lost` : 'New game';
    fresh.classList.toggle('ts-confirm', logic.armed);
    if (!turned) return;
    if (logic.page === 'title') (o.hasSave ? cont : fresh).focus({ preventScroll: true });
    if (logic.page === 'who') {
      hangPrints();
      $('[data-drifter]').focus({ preventScroll: true });
    }
    o.onPage?.(logic.page);
  };
  const answer = (a: TitleAnswer | null): void => {
    if (!a) return;
    if (a.what === 'new') $(`[data-drifter="${a.drifter}"]`).classList.add('picked');
    show();
    o.onAnswer(a);
  };
  // The names, and what it is made with: a page of its own over this one, sent for when it is asked for.
  let page: HTMLElement | null = null;
  const credits = (on: boolean): void => {
    if (!on) {
      page?.remove();
      page = null;
      $('.ts-credits').focus({ preventScroll: true });
      return;
    }
    void o.credits?.().then((lines) => {
      if (page || !el.isConnected || logic.page !== 'title') return;
      page = document.createElement('div');
      page.className = 'ts-page';
      for (const { cls, words } of lines) {
        const p = document.createElement('p');
        p.className = cls;
        p.textContent = words;
        page.append(p);
      }
      const back = document.createElement('button');
      back.type = 'button';
      back.dataset.front = 'close';
      back.textContent = 'Back';
      page.append(back);
      el.append(page);
      back.focus({ preventScroll: true });
    }, () => {});
  };
  // Count from the frame with the warning. A press begun earlier cannot
  // confirm on release, even if the pointer or Space was held down.
  let confirmAfter = Infinity;
  let pressedAt: number | undefined;
  fresh.addEventListener('pointerdown', (e) => { pressedAt = e.timeStamp; });
  el.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.drifter) return answer(logic.pick(Number(b.dataset.drifter)));
    if (b.dataset.front === 'credits' || b.dataset.front === 'close') return credits(b.dataset.front === 'credits');
    if (b.dataset.front === 'continue') return answer(logic.carryOn());
    if (b === fresh) {
      const began = pressedAt ?? e.timeStamp; // assistive clicks may have no down event
      pressedAt = undefined;
      if (logic.armed && began < confirmAfter) return;
      logic.fresh();
      if (logic.page === 'title' && logic.armed) {
        confirmAfter = Infinity;
        requestAnimationFrame(() => { confirmAfter = performance.now() + 400; });
      }
    } else logic.back();
    show();
  });
  // the game's own keys stay quiet under the title
  const key = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.code === 'Space' || e.key === ' ') {
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      if (e.target === fresh) pressedAt = e.timeStamp;
    }
    if (page) {
      if (e.key === 'Escape') credits(false);
    } else if (logic.page === 'who') {
      const n = /^Digit([123])$/.exec(e.code);
      if (n) answer(logic.pick(Number(n[1]) - 1));
      else if (e.key === 'Escape') {
        logic.back();
        show();
      }
    } else if (e.key === 'Escape') answer(logic.carryOn());
  };
  addEventListener('keydown', key, true);

  o.root.append(el);
  (o.hasSave ? cont : fresh).focus({ preventScroll: true });

  return {
    el,
    get page() {
      return logic.page;
    },
    live(on) {
      el.classList.toggle('live', on);
    },
    wait(words, done) {
      el.classList.add('waiting');
      progress(done, words);
    },
    close() {
      removeEventListener('keydown', key, true);
      el.remove();
    },
  };
}
