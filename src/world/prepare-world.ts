import type { Terrain } from './terrain';
import { survey, type Placement } from './placement';

/** Quit before assembling so the worker's temporary builders can be reclaimed.
 * A missing or blocked script leaves the ordinary synchronous path intact. */
export async function prepareWorld(terrain: Terrain, packs: Promise<void>, progress: (f: number) => void): Promise<Placement | null> {
  if (typeof Worker === 'undefined') return null;
  let worker: Worker | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    worker = new Worker(new URL('./place-thread.ts', import.meta.url), { type: 'module' });
    const w = worker;
    return await new Promise<Placement>((resolve, reject) => {
      timeout = setTimeout(() => reject(new Error('world worker timed out')), 30000);
      w.onmessage = ({ data }: MessageEvent<number | Placement>) => {
        if (typeof data === 'number') progress(data);
        else resolve(data);
      };
      w.onmessageerror = w.onerror = reject;
      void packs.then(() => { if (worker) w.postMessage(survey(terrain)); }).catch(reject);
    });
  } catch (error) {
    console.warn('Building the world here instead', error);
    return null;
  } finally {
    clearTimeout(timeout);
    worker?.terminate();
    worker = undefined;
  }
}
