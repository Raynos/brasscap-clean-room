// The hands of the scenes still to come, made before them in a thread of their own: a hand takes a second and more to sculpt
// (props/hand-shape.ts), and made as its scene began that was a second of black before the scene, or a frozen one within it.
import { lookFor } from '../chars/looks';
import { drifterOf, SAM_ABOARD } from './drifters';
import { hasShapes, keepShapes, type HandLook, type Packed } from './props/hand-shape';

const drifter = (flag: unknown) => drifterOf(flag as number | undefined).look;

/** Whose hand each scene shows, by who is playing: the sets put these up. In the order of the story. */
export const HANDS = {
  hand: () => ({ skin: SAM_ABOARD.skin, sleeve: { col: 0x7a2a22, from: 0.135, rolled: true } }),
  ledger: (you) => {
    const d = drifter(you);
    return { skin: d.skin, sleeve: { col: d.coatCol ?? d.shirt, from: 0.1 }, size: 0.96 };
  },
  cord: (you) => {
    const me = drifter(you);
    return { skin: me.skin, sleeve: { col: me.coatCol ?? me.shirt, from: 0.1, to: 0.66 } };
  },
  knock: (you) => {
    const look = drifter(you);
    return { skin: look.skin, sleeve: { col: look.coatCol ?? look.shirt, from: 0.08 }, cell: 0.0032 };
  },
  wakes: () => ({ glove: 0x49332a, skin: 0x49332a, size: 1.22, cell: 0.0037 }),
  count: () => {
    const ada = lookFor('larkin');
    return { skin: ada.skin, sleeve: { col: ada.shirt, from: 0.1 }, size: 0.88 };
  },
} satisfies Record<string, (you: unknown) => HandLook>;

/** Between one and the next, ms: a phone has other work for that core. */
const PAUSE = 1500;

/** Make those of the scenes not `seen`, one after another. */
export function handsAhead(you: unknown, seen: (scene: string) => boolean): void {
  if (typeof Worker === 'undefined') return;
  const todo = Object.entries(HANDS).filter(([id]) => !seen(id)).map(([, of]) => (of as (you: unknown) => HandLook)(you));
  if (!todo.length) return;
  let worker: Worker;
  try {
    worker = new Worker(new URL('./props/hand-thread.ts', import.meta.url), { type: 'module' });
  } catch {
    return; // (each is sculpted on the spot, as before)
  }
  const next = () => {
    let look = todo.shift();
    while (look && hasShapes(look)) look = todo.shift();
    if (look) worker.postMessage(look);
    else worker.terminate();
  };
  worker.onerror = worker.onmessageerror = () => worker.terminate();
  worker.onmessage = ({ data }: MessageEvent<{ look: HandLook; flesh: Packed; cloth: Packed | null }>) => {
    keepShapes(data.look, data.flesh, data.cloth);
    setTimeout(next, PAUSE);
  };
  next();
}
