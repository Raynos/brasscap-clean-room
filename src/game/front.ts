// The front door. A bare address opens on the title (Continue / New game);
// a new game asks which drifter, reloads, and begins on the roof of the train
// (src/story/opening.ts); "Save & Quit to Title" comes back here. Test and tool
// URLs (any query) go straight to play. The states are in front-logic.ts.
//
// The title is a glass card over the live town: showTitle() puts the name in
// the sky and the buttons at the foot, and hands the game a slow camera.
import * as THREE from 'three';
import { defaultStorage, readSave } from './rules/save';
import { input } from '../input';
import { showSiding } from '../story/siding';
import { bootState, frontNext, type FrontEvent, type FrontState } from './front-logic';
import type { Game } from './game';

let card: HTMLElement | null = null;
let state: FrontState = 'loading';

/** What the title shows: the words under the name, and whether there is a save to continue. */
export interface TitleView {
  msg: string;
  hasSave: boolean;
}

/** Where the front door is (for tests and bots). */
export function frontState(): FrontState {
  return state;
}

/** Is a game being played on this page: not loading, not at the title? Only then may it write the save. */
export function inPlay(): boolean {
  return state === 'play' && card === null;
}

function move(game: Game, e: FrontEvent, hasSave: boolean): FrontState {
  state = frontNext(state, e, { hasSave, direct: false });
  game.paused = state === 'title';
  return state;
}

/**
 * Show the title over the paused world. This is the one function the real
 * title screen replaces: it gets the view and must end in onChoice('continue')
 * or onChoice('new').
 */
/**
 * The title's camera: the Main Street hero frame, pushed slowly in and back over a minute and a half
 * with a slight sway, so the sunset sits behind the name and nothing on screen is ever quite still.
 */
function titleDrift(): (real: number, cam: THREE.PerspectiveCamera) => THREE.Vector3 {
  let t = 0;
  const focus = new THREE.Vector3();
  return (real, cam) => {
    t += real;
    const u = 0.5 - 0.5 * Math.cos((t / 90) * Math.PI * 2);
    const sway = Math.sin(t * 0.07);
    cam.position.set(228 + sway * 2.2, 257.5 - u * 2.2, 26 + u * 26);
    cam.lookAt(228 - sway * 1.5, 251 + u * 0.6, 100 + u * 16);
    if (cam.fov !== 55) {
      cam.fov = 55;
      cam.updateProjectionMatrix();
    }
    return focus.set(228, 251, cam.position.z + 26);
  };
}

export function showTitle(game: Game, view: TitleView, onChoice: (c: 'continue' | 'new') => void): void {
  if (card) return;
  document.exitPointerLock?.();
  const el = document.createElement('div');
  el.className = 'boot front';
  el.style.zIndex = '90';
  el.innerHTML = `<h1>Brasscap<small>Mesa</small></h1>
    <div style="display:flex;flex-direction:column;align-items:stretch;gap:12px;width:min(72vw,300px)">
      <div class="msg" style="text-align:center;margin-bottom:6px"></div>
      <button type="button" class="pb pri" data-front="continue">Continue</button>
      <button type="button" class="pb" data-front="new">New game</button>
    </div>`;
  el.querySelector('.msg')!.textContent = view.msg;
  const cont = el.querySelector<HTMLButtonElement>('[data-front="continue"]')!;
  const fresh = el.querySelector<HTMLButtonElement>('[data-front="new"]')!;
  if (!view.hasSave) {
    cont.remove();
    fresh.classList.add('pri');
  }
  card = el;
  game.hud.root.append(el);
  // the card is glass: behind it the town, from a camera that drifts slowly up Main Street
  game.hud.root.classList.add('at-title');
  input.take('title', true);
  game.titleCam = titleDrift();

  const close = () => {
    removeEventListener('keydown', key, true);
    el.remove();
    card = null;
    game.hud.root.classList.remove('at-title');
    input.take('title', false);
    game.titleCam = null;
  };
  const go = (what: string | undefined) => {
    if (what === 'continue' && view.hasSave) {
      close();
      onChoice('continue');
    } else if (what === 'new') {
      // with a save to lose: one tap to arm, a second to wipe; a stray tap must not lose it
      if (view.hasSave && fresh.dataset.armed !== '1') {
        fresh.dataset.armed = '1';
        fresh.textContent = `${input.device === 'touch' ? 'Tap' : 'Click'} again: the old save is lost`;
        fresh.classList.add('danger');
        return;
      }
      close();
      onChoice('new');
    }
  };
  el.addEventListener('click', (e) => go((e.target as Element).closest<HTMLElement>('[data-front]')?.dataset.front));
  // the game's own keys stay quiet under the card; Enter or Escape carries on
  const key = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      go(view.hasSave ? 'continue' : 'new');
    }
  };
  addEventListener('keydown', key, true);
  (view.hasSave ? cont : fresh).focus({ preventScroll: true });
}

/** The title's choices: continue where the world stands, or wipe and ride in fresh. */
function choose(game: Game, c: 'continue' | 'new', hasSave: boolean): void {
  // (played on in another tab since this title went up: show that game, not this page's old one)
  if (c === 'continue' && game.rpg.reloadIfStale()) return;
  if (c === 'continue') {
    move(game, 'continue', hasSave);
    return;
  }
  // who is it? then a clean world, and the roof of the train (src/story/opening.ts)
  showSiding(game, (id) => {
    move(game, 'new', hasSave);
    game.rpg.forgetSave();
    location.replace(`${location.pathname}?ride&drifter=${id}${keep()}`);
  });
}

/** What the address keeps across the reload: a forced touch layout, and the opening's switch. */
function keep(): string {
  const q = new URLSearchParams(location.search);
  return `${q.has('touch') ? '&touch' : ''}${q.has('oldbody') ? '&oldbody' : ''}${q.get('opening') ? `&opening=${encodeURIComponent(q.get('opening')!)}` : ''}`;
}

/** Save, stop the world and show the front door ("Save & Quit to Title"). */
export function quitToTitle(game: Game): string | void {
  if (card) return;
  const warning = game.rpg.saveNow();
  if (warning) return warning;
  game.rpg.panels.close();
  state = 'play';
  move(game, 'quit', true);
  showTitle(game, { msg: 'Progress saved', hasSave: true }, (c) => choose(game, c, true));
}

/** Once the game has loaded: the title, a new game's first minute, or straight to play. */
export function openFrontDoor(game: Game): void {
  state = bootState(location.search);
  if (state === 'play') return;
  if (state === 'ridein') {
    // (the address loses `ride`: a reload comes to the title. story.ts has the opening from here)
    history.replaceState(null, '', `${location.pathname}${new URLSearchParams(location.search).has('touch') ? '?touch' : ''}`);
    move(game, 'arrived', false);
    return;
  }
  const hasSave = readSave(defaultStorage()).source !== 'none';
  game.paused = true;
  showTitle(game, { msg: hasSave ? 'Your horse is saddled' : 'A long way from Fort Mercy', hasSave }, (c) => choose(game, c, hasSave));
}

/** Is the title up (for tests and bots). */
export function atTitle(): boolean {
  return card !== null;
}
