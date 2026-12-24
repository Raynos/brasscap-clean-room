// Keeps where he is in the tab (here-logic.ts), and puts him back there.
import * as THREE from 'three';
import { bus } from '../core/events';
import { checkSpot } from '../physics/open-ground';
import type { Game } from './game';
import { inPlay } from './front';
import { fromTab, goesWith, toSaveSide, toTab, type At, type Here } from './here-logic';

/** Written this often in play, s. (And when the page is left, hidden or lost, and with every save.) */
const EVERY = 5;
/** Nothing can hurt him this long after he is back, s: he has to find his feet first. */
const GRACE = 3;

const r = (x: number): number => +x.toFixed(3);
const three = (v: THREE.Vector3): At => [r(v.x), r(v.y), r(v.z)];
const _v = new THREE.Vector3();

/** Not in play any more (the title): a reload comes to the title. */
export const forgetHere = (): void => toTab(null);

/** Keep where he is now. `kept`: the progress goes along too, since the browser would not store it. */
export function keepHere(g: Game, kept = g.rpg?.unsaved, beside = false): void {
  if (!inPlay() || !g.rpg) return;
  const p = g.player;
  const mark = g.loaded.mark ?? { run: '', rev: 0 };
  const was = fromTab();
  // (dead, he is nowhere: he wakes at a post. And a spot that is no number is no spot)
  if (g.state.dead || ![p.pos.x, p.pos.y, p.pos.z, p.yaw, g.cam.yaw, g.cam.pitch].every(Number.isFinite)) {
    if (beside) toSaveSide({ run: '', rev: -1, when: 0, drifter: 0, at: [0, -1000, 0], yaw: 0, look: 0, pitch: 0 });
    return was ? toTab({ ...was, at: [0, -1000, 0], car: undefined, mounted: undefined, run: mark.run, rev: mark.rev, when: Date.now() }) : undefined;
  }
  const here: Here = {
    run: mark.run, rev: mark.rev, when: Date.now(), drifter: Number(g.state.getFlag('drifter') ?? 0) || 0,
    // (in the saddle he sits a metre over the ground she stands on)
    at: three(g.horse.mounted ? g.horse.pos : p.pos), yaw: r(p.yaw), look: r(g.cam.yaw), pitch: r(g.cam.pitch),
  };
  const v = g.train.riding;
  // (where a set piece has the train, the story puts him where he belongs; on the opening's roofs he goes on from there)
  const roofs = g.story.opening.on && !g.story.opening.busy;
  if (roofs) here.opening = true;
  // (Bess in her cab only borrows the train: he stands on it before and after)
  if (v && (roofs || !g.train.scripted || g.story.director.scene?.id === 'bess')) here.car = { i: g.train.vehicles.indexOf(v), at: three(g.train.toLocal(v, p.pos, _v)), s: r(g.train.s), speed: r(g.train.speed) };
  if (g.horse.mounted) here.mounted = true;
  if (kept) here.kept = { world: g.worldStamp, save: JSON.parse(JSON.stringify({ ...g.state.save, pos: g.unstuck.spotToSave() })) };
  toTab(here);
  if (beside) toSaveSide(here);
}

/** From here on it is kept by itself. */
export function watchHere(g: Game): void {
  let t = 0;
  g.uiSystems.push({
    update: (dt) => {
      if ((t += dt) < EVERY) return;
      t = 0;
      keepHere(g);
    },
  });
  const now = (): void => keepHere(g, undefined, true);
  bus.on('save:written', now);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && now());
  addEventListener('pagehide', now);
}

/**
 * Back to where he was, once everything with a solid is built and the save has
 * set him down (Rpg.placeSaved): that stays if this says nothing, or says a
 * spot nobody can stand on (he was in the air, on a rope, in a lift).
 */
export function backHere(g: Game, here: Here | null): string {
  if (!here || !goesWith(here, g.loaded.mark ?? { run: '', rev: 0 })) return 'save';
  const p = g.player;
  const face = (): void => {
    p.yaw = here.yaw;
    g.cam.director.cutTo(here.look, here.pitch);
    p.iframes = Math.max(p.iframes, GRACE);
  };
  const v = here.car && g.train.vehicles[here.car.i];
  if (here.opening) {
    // (its first frame, story.ts `boot`, has the train and him)
    if (here.car && v) g.story.opening.from = { car: v, at: new THREE.Vector3(...here.car.at), s: here.car.s };
    return 'opening';
  }
  if (here.car && v) {
    g.train.seat(v, _v.set(...here.car.at), here.car.s, here.car.speed);
    face();
    return 'train';
  }
  const [x, y, z] = here.at;
  const c = checkSpot(g.unstuck.probe, x, y, z);
  if (!c.ok || Math.abs(c.y - y) > 0.4) return 'save';
  g.unstuck.placeLoaded([x, c.y, z], null);
  face();
  if (here.mounted) g.horse.under();
  return here.mounted ? 'horse' : 'spot';
}
