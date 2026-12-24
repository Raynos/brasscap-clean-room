import { grainPixels } from '../chars/folk/grain-pixels';
import { cloudPixels, detailPixels, noisePixels } from './detail-pixels';

// (each as soon as it is ready; the grain of skin and cloth, the longest, last: surfaces.ts takes it as the end)
for (const [name, make] of [['noise', noisePixels], ['cloud', cloudPixels], ['detail', detailPixels], ['grain', grainPixels]] as const) {
  const px = make();
  self.postMessage({ [name]: px }, { transfer: [px.buffer] });
}
