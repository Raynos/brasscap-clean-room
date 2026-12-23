import { cloudPixels, detailPixels, noisePixels } from './detail-pixels';
const detail = detailPixels(), cloud = cloudPixels(), noise = noisePixels();
self.postMessage({ detail, cloud, noise }, { transfer: [detail.buffer, cloud.buffer, noise.buffer] });
