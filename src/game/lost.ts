// The page has to begin again: the graphics card was taken away, or something
// in the game keeps failing (nets.ts), or no picture comes any more. Whatever
// it was, the same thing is done (rules in lost-logic.ts): save, say so on a
// card (lost-card.ts), and come back to the same spot on a fresh page.

import { inPlay } from './front';
import type { Game } from './game';
import { keepHere } from './here';
import { countLoss, goWhenSeen, losses, showCard } from './lost-card';
import { backTo, comesBack, LOST } from './lost-logic';

interface LossInfo {
  message: string;
  reason: string | null;
}

/**
 * How badly a fresh page is needed. `may`: something that can be done without
 * keeps failing. `must`: there is no playing on as it is. `card`: the graphics
 * card is gone.
 */
export type Need = 'may' | 'must' | 'card';

let going = false;

/** (Not `replace`: what the tab keeps of the game, here-logic.ts, goes with the entry, and a new address by itself has none.) */
function back(): void {
  history.replaceState(history.state, '', backTo(location.pathname, location.search));
  location.reload();
}

/**
 * Begin again on a fresh page. False: it only `may`, and that has been tried
 * too often just now, so what still works goes on. The other two come back
 * every time, after a longer wait once it was a few times running.
 */
export function comeBack(game: Game, why: string, need: Need): boolean {
  if (going) return true;
  if (need === 'may' && !comesBack([...losses(), 0])) return false;
  going = true;
  console.warn(`A fresh page: ${why}`);
  const playing = inPlay() && !!game.rpg;
  game.stop('lost', true);
  let saved = '';
  if (playing) {
    try {
      keepHere(game, game.rpg.saveNow() !== null);
      saved = 'Saved where you stood. ';
    } catch (e) {
      console.error('Not everything could be saved', e);
    }
  }
  const soon = comesBack(countLoss(need === 'card'));
  // (at the title it comes to the title; while loading, the same address loads again)
  const go = playing ? back : game.frames ? () => location.replace(location.pathname) : () => location.reload();
  const again = need === 'card' ? 'The picture was taken away again.' : 'That has not mended it yet.';
  showCard(soon ? `${saved}Riding back in.` : `${again} ${saved}Trying once more in a moment.`, soon ? null : go);
  goWhenSeen(go, soon ? 600 : LOST.wait);
  return true;
}

/** From the first moment there is a renderer, the loading too. */
export function guardDevice(game: Game): void {
  const renderer = game.gfx.renderer as unknown as { onDeviceLost: (i: LossInfo) => void; _isDeviceLost: boolean };
  const gone = (info: LossInfo): void => {
    renderer._isDeviceLost = true; // (what three's own handler does: it stops drawing)
    comeBack(game, `the graphics device was lost (${info.reason ?? 'no reason'}): ${info.message}`, 'card');
  };
  if (renderer._isDeviceLost) return gone({ reason: null, message: 'before the game was there' });
  renderer.onDeviceLost = gone;
}

/** Back from a loss: the address is made clean, and what the tab keeps stays with it. */
export function cleanAddress(): void {
  const q = new URLSearchParams(location.search);
  if (!q.has('back')) return;
  q.delete('back');
  history.replaceState(history.state, '', location.pathname + (q.size ? `?${q}` : ''));
}
