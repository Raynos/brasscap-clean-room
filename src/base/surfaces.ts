/** Pictures the materials are made of, worked out beside the page while its code is on the line. What is not here in time is made where it is asked for. */
export const surface: Partial<Record<'noise' | 'cloud' | 'detail' | 'grain', Uint8Array<ArrayBuffer>>> = {};

/** The first thing a page asks for: on a slow line its few KB would stand behind a megabyte of code. */
export function prepareSurfaces(patience = 5000): Promise<void> {
  return new Promise<void>((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./surface-thread.ts', import.meta.url), { type: 'module' });
    } catch {
      return resolve();
    }
    // (nobody waits longer than this; but what comes after it is still taken, if it has not been asked for yet)
    const timeout = setTimeout(resolve, patience);
    const end = (): void => {
      clearTimeout(timeout);
      worker.terminate();
      resolve();
    };
    worker.onerror = worker.onmessageerror = end;
    worker.onmessage = ({ data }) => {
      Object.assign(surface, data);
      if (surface.grain) end();
    };
  });
}
