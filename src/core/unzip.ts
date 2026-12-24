// Undoes gzip in a worker. The browser does it itself, but on the thread that asks: on a slowed phone up to 50 ms at a
// stretch, in the middle of the ride. The worker is this small text, so that nothing has to be fetched for it.
const WORK = `onmessage = async ({ data: [n, raw] }) => {
  try {
    const out = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    postMessage([n, out], [out]);
  } catch {
    postMessage([n, null]);
  }
};`;

const here = (raw: ArrayBuffer): Promise<ArrayBuffer> => new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

let worker: Worker | null | undefined;
let asked = 0;
let idle: ReturnType<typeof setTimeout> | undefined;
const waiting = new Map<number, (out: ArrayBuffer | null) => void>();

function hire(): Worker | null {
  if (typeof Worker === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
  try {
    const url = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = ({ data: [n, out] }: MessageEvent<[number, ArrayBuffer | null]>) => {
      waiting.get(n)?.(out);
      waiting.delete(n);
      // (what it has unpacked stays in its memory till it goes)
      if (!waiting.size) idle = setTimeout(() => {
        w.terminate();
        worker = undefined;
      }, 2000);
    };
    w.onerror = w.onmessageerror = () => {
      worker = null;
      for (const give of waiting.values()) give(null);
      waiting.clear();
    };
    return w;
  } catch {
    return null;
  }
}

/** `raw` stays as it was. Rejects if it is no gzip. */
export async function unzip(raw: ArrayBuffer): Promise<ArrayBuffer> {
  clearTimeout(idle);
  if (worker === undefined) worker = hire();
  const w = worker;
  const out = w && (await new Promise<ArrayBuffer | null>((give) => {
    waiting.set(++asked, give);
    w.postMessage([asked, raw]);
  }));
  return out ?? here(raw);
}
