// The graphics chip was taken away (rules in lost-logic.ts): save, put up a
// card, and come back to the same spot on a fresh page.

import '../ui/lost.css';
import type { Game } from './game';
import { backTo, comesBack, LOST_KEY, lossesFrom, scaleAfter } from './lost-logic';

interface LossInfo {
  api: string;
  message: string;
  reason: string | null;
}

const stored = (): string | null => {
  try {
    return sessionStorage.getItem(LOST_KEY);
  } catch {
    return null;
  }
};

/** The sharpness to start at: less after a loss a minute ago. */
export const startScale = (): number => scaleAfter(lossesFrom(stored(), Date.now()));

const back = (): void => location.replace(backTo(location.pathname, location.search));

/** What happened, and a button if the page will not come back of itself. */
function showCard(text: string, button: boolean): void {
  document.querySelector('.lost-card')?.remove();
  const card = document.createElement('div');
  card.className = 'lost-card';
  card.innerHTML = `<h2>The dust came up</h2><p>${text}</p>${button ? '<button type="button">Ride on</button>' : ''}`;
  card.querySelector('button')?.addEventListener('click', back);
  document.body.append(card);
}

/**
 * The game could not start. Soon after a loss that is most likely the browser
 * still refusing the chip: true, and the card is up, with a button to try
 * again. False: some other fault, for main.ts to show.
 */
export function lostAtBoot(): boolean {
  if (!lossesFrom(stored(), Date.now()).length) return false;
  showCard('The browser is not giving the picture back yet. You are saved where you stood. Wait a moment, or close the page and open it again.', true);
  return true;
}

export function guardDevice(game: Game): void {
  // (back from a loss: the address is made clean, so a reload by hand comes to the title as ever)
  const q = new URLSearchParams(location.search);
  if (q.has('back')) {
    q.delete('back');
    history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : ''));
  }
  const renderer = game.gfx.renderer as unknown as { onDeviceLost: (i: LossInfo) => void; _isDeviceLost: boolean };
  let gone = false;
  renderer.onDeviceLost = (info) => {
    if (gone) return;
    gone = true;
    renderer._isDeviceLost = true; // (what three's own handler does: it stops drawing)
    console.warn(`the graphics device was lost (${info.reason ?? 'no reason'}): ${info.message}`);
    game.paused = true;
    game.rpg?.saveNow();
    const losses = [...lossesFrom(stored(), Date.now()), Date.now()];
    try {
      sessionStorage.setItem(LOST_KEY, JSON.stringify(losses));
    } catch {
      /* private windows: every loss is then the first */
    }
    const again = comesBack(losses);
    showCard(again ? 'Saved where you stood. Riding back in.' : 'The picture was taken away again. You are saved where you stood.', !again);
    if (!again) return;
    // a page nobody is looking at waits until it is looked at: it would only be taken again
    if (document.visibilityState === 'visible') setTimeout(back, 600);
    else
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') back();
      });
  };
}
