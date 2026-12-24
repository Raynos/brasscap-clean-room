import type { Terrain } from './terrain';
import { survey } from './fields';
import { gathering, type Part } from './handover';
import type { Placement } from './placement';

/** Quit before assembling so the worker's temporary builders can be reclaimed.
 * A missing or blocked script leaves the ordinary synchronous path intact. */
export async function prepareWorld(terrain: Terrain, inputs: Promise<unknown>, progress: (f: number) => void): Promise<Placement | null> {
  if (typeof Worker === 'undefined') return null;
  let worker: Worker | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    worker = new Worker(new URL('./place-thread.ts', import.meta.url), { type: 'module' });
    const w = worker;
    return await new Promise<Placement>((resolve, reject) => {
      performance.mark('boot:worker started');
      const take = gathering();
      w.onmessage = ({ data }: MessageEvent<number | Part>) => {
        if (typeof data === 'number') return progress(data);
        const all = take(data);
        if (all) resolve(all);
      };
      w.onmessageerror = w.onerror = reject;
      void inputs.then(() => {
        if (!worker) return;
        // The network can take longer than the placement deadline.
        timeout = setTimeout(() => reject(new Error('world worker timed out')), 30000);
        performance.mark('boot:survey');
        w.postMessage(survey(terrain));
      }).catch(reject);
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
