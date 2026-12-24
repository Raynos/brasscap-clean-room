// The guide's little cuts, taken off their sheet: each faded at its edge, and a pencil rubbing of the same, where only edges
// keep their ink. Some 25 ms of sums, so a thread of its own does it (cut-out.worker.ts) where the browser lets one draw.
type Sheet = HTMLCanvasElement | OffscreenCanvas;

export function cutOut<T extends Sheet>(im: HTMLImageElement | ImageBitmap, n: number, make: (w: number, h: number) => T): [T, T] {
  const prints = make(im.width, im.height);
  // (its points are read back below: kept off the graphics chip, or the page waits 145 ms for them)
  const c = prints.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  c.drawImage(im, 0, 0);
  c.globalCompositeOperation = 'destination-in';
  for (let i = 0; i < n; i++) {
    c.save();
    c.setTransform(96, 0, 0, 66, (i % 3) * 192 + 96, Math.floor(i / 3) * 132 + 66);
    c.beginPath();
    c.rect(-1, -1, 2, 2);
    c.clip();
    const g = c.createRadialGradient(0, 0, 0.48, 0, 0, 1);
    g.addColorStop(0, '#000');
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  const pencil = make(im.width, im.height);
  const pixels = c.getImageData(0, 0, im.width, im.height);
  const ink = pixels.data;
  for (let i = 0; i < ink.length; i += 4) {
    const value = ink[i + 1]!;
    const diff = Math.abs(value - (ink[i + 5] ?? value)) + Math.abs(value - (ink[i + 4 * im.width + 1] ?? value));
    ink[i + 3] = ink[i + 3]! * Math.min(0.87, diff / 98 + (210 - value) / 475);
    ink[i] = 70;
    ink[i + 1] = 40;
    ink[i + 2] = 19;
  }
  (pencil.getContext('2d') as CanvasRenderingContext2D).putImageData(pixels, 0, 0);
  return [prints, pencil];
}
