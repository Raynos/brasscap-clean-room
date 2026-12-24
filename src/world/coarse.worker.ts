// Works out the far blocks' coarser bodies, a lot at a time (coarse.ts). Each answer has the number of its lot.
import { coarser, type Lot } from './coarse';

self.onmessage = ({ data: [n, lot] }: MessageEvent<[number, Lot]>) => {
  coarser(lot).then(
    (out) => self.postMessage([n, out], { transfer: out.map((a) => a.buffer) }),
    () => self.postMessage([n, null]),
  );
};
