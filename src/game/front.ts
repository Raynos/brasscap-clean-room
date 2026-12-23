// The front door. A bare address opens on the title (Continue / New game);
// a new game reloads and rides in, a few seconds down the stage road that any
// tap or key skips; "Save & Quit to Title" comes back here. Test and tool
// URLs (any query) go straight to play. The states are in front-logic.ts.
//
// The title is a glass card over the live town: showTitle() puts the name in
// the sky and the buttons at the foot, and hands the game a slow camera.
import * as THREE from 'three';
import { defaultStorage, readSave } from './rules/save';
import { input } from '../input';
import { ROADS } from '../world/roads';
import { bootState, frontNext, RIDE_IN, rideHeading, type FrontEvent, type FrontState } from './front-logic';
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
  game.titleCam = titleDrift();

  const close = () => {
    removeEventListener('keydown', key, true);
    el.remove();
    card = null;
    game.hud.root.classList.remove('at-title');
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
  if (c === 'continue') {
    move(game, 'continue', hasSave);
    return;
  }
  move(game, 'new', hasSave);
  game.rpg.forgetSave();
  // a clean world, then the ride in (a forced touch layout stays forced)
  location.replace(`${location.pathname}?ride${keepTouch()}`);
}

/** `&touch` if the address forces the touch layout. */
function keepTouch(): string {
  return new URLSearchParams(location.search).has('touch') ? '&touch' : '';
}

/** Save, stop the world and show the front door ("Save & Quit to Title"). */
export function quitToTitle(game: Game): void {
  if (card) return;
  game.rpg.saveNow();
  game.rpg.panels.close();
  state = 'play';
  move(game, 'quit', true);
  showTitle(game, { msg: 'Saved where you stood', hasSave: true }, (c) => choose(game, c, true));
}

/** Once the game has loaded: the title, the ride in, or straight to play. */
export function openFrontDoor(game: Game): void {
  state = bootState(location.search);
  if (state === 'play') return;
  if (state === 'ridein') {
    // (the address loses `ride`, so a reload does not ride in again)
    history.replaceState(null, '', `${location.pathname}${keepTouch() ? '?touch' : ''}`);
    rideIn(game);
    return;
  }
  const hasSave = readSave(defaultStorage()).source !== 'none';
  game.paused = true;
  showTitle(game, { msg: hasSave ? 'Your horse is saddled' : 'A long way from Fort Mercy', hasSave }, (c) => choose(game, c, hasSave));
}

/**
 * The ride in: a few seconds of the drifter walking in down the stage road
 * toward Brasscap, the game's own body and camera, any tap or key ending it.
 */
const STAGE_ROAD = ROADS.find((r) => r.id === 'stage_north')!.pts;
/** How fast the ride in's camera turns with the road (radians a second). */
const RIDE_TURN = 0.9;

function rideIn(game: Game): void {
  state = 'ridein';
  game.paused = false;
  game.hud.showBanner('Brasscap Mesa', input.device === 'touch' ? 'Tap to take the reins' : 'Press any key to take the reins', true);
  let t = 0;
  let last = performance.now();
  const end = (e: FrontEvent) => {
    if (state !== 'ridein') return;
    move(game, e, false);
    input.inject.move(0, 0);
    removeEventListener('keydown', skip, true);
    removeEventListener('pointerdown', skip, true);
  };
  const skip = () => end('skip');
  addEventListener('keydown', skip, true);
  addEventListener('pointerdown', skip, true);
  const tick = () => {
    if (state !== 'ridein') return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    t += dt;
    last = now;
    // walk on down the stage road the way the camera looks, the camera turning with the road
    const p = game.player.pos;
    const want = rideHeading(p.x, p.z, STAGE_ROAD);
    const d = Math.atan2(Math.sin(want - game.cam.yaw), Math.cos(want - game.cam.yaw));
    game.cam.director.carry(Math.max(-RIDE_TURN * dt, Math.min(RIDE_TURN * dt, d)));
    input.inject.move(0, 1);
    if (t >= RIDE_IN) end('arrived');
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Is the title up (for tests and bots). */
export function atTitle(): boolean {
  return card !== null;
}
