// Where "Save & Quit to Title" lands. There is no title screen yet: this is a
// stand-in card (the loading card's look) with Continue and New game, behind
// one function the real title screen replaces. The game is saved before the
// card shows and stays paused under it.
import { input } from '../input';
import type { Game } from './game';

let card: HTMLElement | null = null;

/** Save, stop the world and show the front door. Replace this with the title screen. */
export function quitToTitle(game: Game): void {
  if (card) return;
  game.rpg.saveNow();
  game.rpg.panels.close();
  game.paused = true;
  document.exitPointerLock?.();

  const el = document.createElement('div');
  el.className = 'boot front';
  el.style.zIndex = '90';
  el.innerHTML = `<h1>Brasscap<small>Mesa</small></h1>
    <div class="msg">Saved where you stood</div>
    <div style="display:flex;flex-direction:column;gap:12px;width:min(72vw,300px)">
      <button type="button" class="pb pri" data-front="continue">Continue</button>
      <button type="button" class="pb" data-front="new">New game</button>
    </div>`;
  card = el;
  game.hud.root.append(el);

  const close = () => {
    removeEventListener('keydown', key, true);
    el.remove();
    card = null;
  };
  const go = (what: string | undefined) => {
    if (what === 'continue') {
      close();
      game.paused = false;
    } else if (what === 'new') {
      const b = el.querySelector<HTMLButtonElement>('[data-front="new"]')!;
      // one tap to arm, a second to wipe: a stray tap must not lose a save
      if (b.dataset.armed !== '1') {
        b.dataset.armed = '1';
        b.textContent = `${input.device === 'touch' ? 'Tap' : 'Click'} again: the old save is lost`;
        b.classList.add('danger');
        return;
      }
      game.rpg.forgetSave();
      location.replace(location.pathname);
    }
  };
  el.addEventListener('click', (e) => go((e.target as Element).closest<HTMLElement>('[data-front]')?.dataset.front));
  // the game's own keys stay quiet under the card; Enter or Escape carries on
  const key = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      go('continue');
    }
  };
  addEventListener('keydown', key, true);
  el.querySelector<HTMLButtonElement>('[data-front="continue"]')!.focus({ preventScroll: true });
}

/** Is the front door up (for tests and bots). */
export function atTitle(): boolean {
  return card !== null;
}
