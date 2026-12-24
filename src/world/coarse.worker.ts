// Works out the far blocks' coarser bodies, a lot at a time (coarse.ts).
import { coarser, type Lot } from './coarse';

self.onmessage = ({ data }: MessageEvent<Lot>) => {
  coarser(data).then(
    (out) => self.postMessage(out, { transfer: out.map((a) => a.buffer) }),
    () => self.postMessage(null),
  );
};
