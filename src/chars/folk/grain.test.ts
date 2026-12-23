import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { grainPixels, S } from './grain-pixels';

const px = grainPixels();
const layer = S * S * 4;

it('keeps the surface of all eight cloths byte-identical to the original full search', () => {
  const cloth = px.slice();
  for (let i = 3; i < cloth.length; i += 4) cloth[i] = 255; // (what stood there before the scrollwork)
  expect(createHash('sha256').update(cloth).digest('hex')).toBe('f548c2f3b36c692d31fe28fd811a28c285382563de54948e5b93d4a897752874');
});

it('has scrollwork beside the plain cloth and sprigs beside the linen only, more cloth than paint, running on from tile to tile', () => {
  let elsewhere = 0;
  for (let i = 3; i < 7 * layer; i += 4) if (px[i] !== 255 && Math.floor(i / layer) !== 1) elsewhere++;
  expect(elsewhere).toBe(0);
  let sprigs = 0;
  for (let i = layer + 3; i < 2 * layer; i += 4) sprigs += px[i]! / 255;
  expect(sprigs / S / S).toBeGreaterThan(0.03);
  expect(sprigs / S / S).toBeLessThan(0.15);
  const paint = (x: number, y: number) => px[7 * layer + (y * S + x) * 4 + 3]! / 255;
  let much = 0;
  let seam = 0;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) much += paint(x, y);
    seam = Math.max(seam, Math.abs(paint(0, y) - paint(S - 1, y)));
  }
  expect(much / S / S).toBeGreaterThan(0.1);
  expect(much / S / S).toBeLessThan(0.4);
  // (a line may cross the seam at a slope, but no line ends there)
  expect(seam).toBeLessThan(0.8);
});
