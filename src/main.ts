// Entry point. `?cam=` / `?show=` open the art-review fly camera; anything
// else is the game.
import './ui/hud.css';
import { prepareSurfaces } from './base/surfaces';
import { entryTitle } from './game/entry';
import { LOAD_STAGES } from './game/front-logic';
import { watchLine } from './title/title-line';
import { fromTab, goesOn } from './game/here-logic';
import { isPlayers } from './game/governor-logic';
import { failedToStart, sayWhenWaiting } from './game/lost-card';
import { slotSnapshot, titleSlot } from './game/rules/slot';

// Reloaded in play, or brought back by the browser: straight back into it, not to the title.
const on = goesOn(location.pathname, location.search, fromTab(), titleSlot(slotSnapshot()).hasSave);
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
let hush = (): void => {};
// The render base (src/base) draws everything, on three's WebGPURenderer.
// (before any other code is sent for: it is small, and three seconds of a slow phone's work are done in it meanwhile)
const surfaces = entry && prepareSurfaces();
const painted = entry ? new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))) : Promise.resolve();
// (what is looked at comes before what is not: the title's picture and the three faces have the line to themselves for the
// second they take on a slow one. The code is asked for a moment before their end, so that the line is never idle)
const seen = entry ? Promise.race([entry.screen.drawn, new Promise<void>((r) => setTimeout(r, 600))]) : undefined;
const base = Promise.all([painted, seen]).then(async () => {
  performance.mark('boot:paint');
  if (entry) hush = watchLine((share) => entry.screen.wait(LOAD_STAGES[0]!.label, share * LOAD_STAGES[0]!.weight));
  // (the game's own code beside the renderer's, not after it: a slow line has nothing to wait for between them)
  if (!q.has('cam') && !q.has('show')) void import('./game/game').catch(() => {});
  const [renderer] = await Promise.all([import('./base/gfx'), surfaces]);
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
    .then(({ Game }) => (hush(), Game.boot(canvas, root, entry)))
    .then(() => document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', type: 'image/png', sizes: '512x512', href: import.meta.env.BASE_URL + 'icon-512.png' })))
    .then(() => (q.has('people') ? import('./debug/people') : undefined))
    .then(() => (q.has('foes') ? import('./debug/foes') : undefined))
    .catch((e) => {
      hush();
      // (a player is told in words and the page loads again by itself; a tool gets the page of code)
      entry?.screen.close();
      if (isPlayers(location.search)) {
        console.error(e);
        failedToStart();
      } else fail(e);
    });
}
