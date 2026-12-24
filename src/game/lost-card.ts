// The card that says why the picture is gone, and when to try again. Part of
// the first few files of the page, since it is needed most when the rest did
// not come: it knows nothing of the game.

import '../ui/lost.css';
import { waitingForNet } from '../core/steady';
import { comesBack, LOST, LOST_KEY, lossesFrom, scaleAfter } from './lost-logic';

/** Fresh pages for any other reason than a lost card: those say nothing about how much the card can take. */
const OTHER_KEY = `${LOST_KEY}.other`;

const kept = (key: string): number[] => {
  try {
    return lossesFrom(sessionStorage.getItem(key), Date.now());
  } catch {
    return [];
  }
};

/** The fresh pages begun in the last minutes, whatever for. */
export const losses = (): number[] => [...kept(LOST_KEY), ...kept(OTHER_KEY)];

/** One more. `card`: the graphics card was taken away. */
export function countLoss(card: boolean): number[] {
  const key = card ? LOST_KEY : OTHER_KEY;
  try {
    sessionStorage.setItem(key, JSON.stringify([...kept(key), Date.now()]));
  } catch {
    /* private windows: every loss is then the first */
    return [Date.now()];
  }
  return losses();
}

/** The sharpness to start at: less after the card was lost a minute ago. */
export const startScale = (): number => scaleAfter(kept(LOST_KEY));

/** What happened, and a button if it takes a while. */
export function showCard(text: string, go: (() => void) | null): void {
  document.querySelector('.lost-card')?.remove();
  const card = document.createElement('div');
  card.className = 'lost-card';
  const h = document.createElement('h2');
  h.textContent = 'The dust came up';
  const p = document.createElement('p');
  p.textContent = text;
  card.append(h, p);
  if (go) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Ride on';
    b.addEventListener('click', go);
    card.append(b);
  }
  document.body.append(card);
}

/** While it loads: say so when it only waits for the connection (core/steady.ts). In play the game has its own words for it. */
export function sayWhenWaiting(): void {
  let note: HTMLElement | null = null;
  const look = setInterval(() => {
    const wait = waitingForNet() > 0;
    const playing = !!(window as unknown as { __bc?: unknown }).__bc;
    if (wait && !playing && !note) {
      note = document.createElement('p');
      note.className = 'lost-note';
      note.textContent = 'No connection. The game goes on as soon as it is back.';
      document.body.append(note);
    } else if ((!wait || playing) && note) {
      note.remove();
      note = null;
    }
    if (playing) clearInterval(look);
  }, 1000);
}

/** Go after `ms`, but never while nobody is looking: a page in the background would only lose the card again. */
export function goWhenSeen(go: () => void, ms: number): void {
  setTimeout(() => {
    if (document.visibilityState === 'visible') return go();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') go();
    });
  }, ms);
}

/** Neither of the two ways to draw (WebGPU, WebGL 2) is to be had: no number of tries will help. */
function canDraw(): boolean {
  if ((navigator as unknown as { gpu?: unknown }).gpu) return true;
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * The game did not start: a file did not come (the net is gone, or the page is
 * older than the files), or the browser still refuses the graphics card. Say
 * so, and load again by itself: at once the first times, then after a wait, and
 * when the net is back. What the tab keeps of the game stays with it.
 */
export function failedToStart(): void {
  const lostCard = kept(LOST_KEY).length > 0;
  if (!lostCard && !canDraw()) {
    showCard('This browser gives the game no way to draw. Turn on hardware acceleration in its settings, or open the game in a newer browser. Your game is saved.', () => location.reload());
    return;
  }
  const soon = comesBack(countLoss(false));
  const again = (): void => location.reload();
  const net = navigator.onLine === false;
  showCard(net ? 'There is no connection. The game goes on as soon as it is back.'
    : lostCard ? 'The browser is not giving the picture back yet. Your game is saved. Trying again in a moment.'
      : 'Something on the way did not arrive. Your game is saved. Trying again in a moment.', again);
  if (net) addEventListener('online', again, { once: true });
  else goWhenSeen(again, soon ? 2500 : LOST.wait);
}
