// The thread that sculpts hands ahead of their scenes (hands-ahead.ts).
import { pack, sculpt, sleeve, type HandLook } from './hand-shape';

self.onmessage = ({ data }: MessageEvent<HandLook>) => {
  const flesh = pack(sculpt(data).geo);
  const cloth = data.sleeve ? pack(sleeve(data.sleeve, !!data.left)) : null;
  const all = [flesh, cloth].flatMap((p) => (p ? [p.index.buffer, ...Object.values(p.attributes).map((a) => a.array.buffer)] : []));
  self.postMessage({ look: data, flesh, cloth }, { transfer: all as ArrayBuffer[] });
};
