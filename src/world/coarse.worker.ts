// Works out the far blocks' coarser bodies, lot by lot, in the order they were sent (coarse.ts).
import { coarser, type Lot } from './coarse';

let line: Promise<void> = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<Lot>) => {
  line = line.then(() => coarser(data)).then(
    (out) => self.postMessage(out, { transfer: out.map((a) => a.buffer) }),
    () => self.postMessage(null),
  );
};
