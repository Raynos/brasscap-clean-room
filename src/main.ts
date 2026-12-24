// Entry point. `?cam=` / `?show=` open the art-review fly camera; anything
// else is the game.
import './ui/hud.css';
import { prepareSurfaces } from './base/surfaces';
import { entryTitle } from './game/entry';
import { goesOn, readHere } from './game/here-logic';
import { isPlayers } from './game/governor-logic';
import { failedToStart, sayWhenWaiting } from './game/lost-card';
import { slotSnapshot, titleSlot } from './game/rules/slot';

// Reloaded in play, or brought back by the browser: straight back into it, not to the title.
const on = goesOn(location.pathname, location.search, readHere(history.state), titleSlot(slotSnapshot()).hasSave);
if (on) history.replaceState(history.state, '', on);

const q = new URLSearchParams(location.search);

function fail(e: unknown): void {
  console.error(e);
  const msg = e instanceof Error ? (e.stack ?? e.message) : String(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:0;left:0;z-index:99;white-space:pre-wrap;font:11px monospace">${msg}</pre>`);
}

sayWhenWaiting();
const canvas = document.getElementById('game') as HTMLCanvasElement;
const root = document.getElementById('ui') as HTMLElement;
const entry = !q.has('cam') && !q.has('show') ? entryTitle(root) : undefined;
// The render base (src/base) draws everything, on three's WebGPURenderer.
const painted = entry ? new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))) : Promise.resolve();
const base = painted.then(async () => {
  performance.mark('boot:paint');
  const [renderer] = await Promise.all([import('./base/gfx'), entry && prepareSurfaces()]);
  return renderer;
}).then((b) => {
  performance.mark('boot:base code');
  return b.installBase(canvas);
});

if (q.has('cam') || q.has('show')) {
  base.then(() => import('./debug/flycam')).catch(fail);
} else {
  base
    .then(() => {
      performance.mark('boot:device');
      return import('./game/game');
    })
    .then(({ Game }) => Game.boot(canvas, root, entry))
    .then(() => (q.has('people') ? import('./debug/people') : undefined))
    .then(() => (q.has('foes') ? import('./debug/foes') : undefined))
    .catch((e) => {
      // (a player is told in words and the page loads again by itself; a tool gets the page of code)
      entry?.screen.close();
      if (isPlayers(location.search)) {
        console.error(e);
        failedToStart();
      } else fail(e);
    });
}
