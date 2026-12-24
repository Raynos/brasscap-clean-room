// The one file that is packed a third way, for a line on which its size is what is waited for.

/** Bytes a millisecond under which a quarter off a file is worth unpacking it by hand (6 Mbit/s). */
const SLOW = 750;

/** How fast the files that are here came, bytes a millisecond: the largest tells it best. */
export function lineSpeed(files: readonly { encodedBodySize: number; responseStart: number; responseEnd: number }[]): number {
  const [big] = [...files].filter((f) => f.encodedBodySize > 30_000 && f.responseStart > 0).sort((a, b) => b.encodedBodySize - a.encodedBodySize);
  return big ? big.encodedBodySize / Math.max(1, big.responseEnd - big.responseStart) : Infinity;
}

export const slowLine = (): boolean => typeof performance !== 'undefined' && lineSpeed(performance.getEntriesByType('resource') as PerformanceResourceTiming[]) < SLOW;

/** What is in `url`, or null: then the ordinary file is asked for. */
export function fetchSmall(url: string): Promise<ArrayBuffer | null> {
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((done) => {
    try {
      const w = new Worker(new URL('./unlzma-thread.ts', import.meta.url), { type: 'module' });
      const end = (b: ArrayBuffer | null): void => {
        w.terminate();
        done(b);
      };
      w.onmessage = ({ data }: MessageEvent<ArrayBuffer | null>) => end(data);
      w.onerror = w.onmessageerror = () => end(null);
      w.postMessage(new URL(url, location.href).href);
    } catch {
      done(null);
    }
  });
}
