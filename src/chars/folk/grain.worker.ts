import { grainPixels } from './grain-pixels';

const pixels = grainPixels();
self.postMessage(pixels, { transfer: [pixels.buffer] });
