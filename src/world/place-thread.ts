import { construct, type survey } from './placement';
import { buffersOf } from './geometry-packet';

self.onmessage = ({ data }: MessageEvent<ReturnType<typeof survey>>) => {
  const packet = construct(data, f => self.postMessage(f));
  self.postMessage(packet, { transfer: buffersOf(packet) });
};
