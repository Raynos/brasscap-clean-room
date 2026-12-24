// Fetches the sheet of cuts, takes it apart and hands back two pictures ready to draw (cut-out.ts).
import { cutOut } from './cut-out';

self.onmessage = async ({ data: { url, n } }: MessageEvent<{ url: string; n: number }>) => {
  try {
    const im = await createImageBitmap(await (await fetch(url, { priority: 'low' })).blob());
    const both = cutOut(im, n, (w, h) => new OffscreenCanvas(w, h)).map((c) => c.transferToImageBitmap());
    self.postMessage(both, { transfer: both });
  } catch {
    self.postMessage(null);
  }
};
