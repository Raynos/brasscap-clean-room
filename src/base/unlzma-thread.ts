// Fetches one packed file and hands back what is in it (unlzma.ts), away from the thread that draws.
import { unlzma } from './unlzma';

const me = self as unknown as { onmessage: (e: MessageEvent<string>) => void; postMessage(m: ArrayBuffer | null, give?: Transferable[]): void };
me.onmessage = async ({ data }) => {
  try {
    const r = await fetch(data);
    if (!r.ok) throw new Error(`${data}: ${r.status}`);
    const { buffer } = unlzma(new Uint8Array(await r.arrayBuffer()));
    me.postMessage(buffer, [buffer]);
  } catch {
    me.postMessage(null);
  }
};
