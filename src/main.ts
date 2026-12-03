// Entry point. `?cam=` / `?show=` open the art-review fly camera; anything
// else is the game.
import './ui/hud.css';

const q = new URLSearchParams(location.search);

function fail(e: unknown): void {
  console.error(e);
  const msg = e instanceof Error ? (e.stack ?? e.message) : String(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:0;left:0;z-index:99;white-space:pre-wrap;font:11px monospace">${msg}</pre>`);
}

const canvas = document.getElementById('game') as HTMLCanvasElement;
// The render base (src/base) draws everything, on three's WebGPURenderer. ?old
// opens the game on the renderer it replaced, until that is deleted.
const base = q.has('old') ? Promise.resolve() : import('./base/gfx').then((b) => b.installBase(canvas));

if (q.has('cam') || q.has('show')) {
  base.then(() => import('./debug/flycam')).catch(fail);
} else {
  base
    .then(() => import('./game/game'))
    .then(({ Game }) => Game.boot(canvas, document.getElementById('ui') as HTMLElement))
    .catch(fail);
}
