// The two fields things are placed by (the height map and the baked sky), as they travel to a first ride: at once,
// the heights to the nearest 256th of a metre (away from the line, where nothing of a first ride stands, a quarter of
// one) and the light within sight of the line; and later the rest of both, which makes them the bake's own to the last bit. Nothing is placed for good, and no save is stamped, before that.

export interface Survey {
  /** Columns and rows of the height map. */
  nx: number;
  nz: number;
}

const PER_M = 256;
/** Away from the line. */
const COARSE = PER_M / 4;
const zig = (v: number): number => (v >= 0 ? 2 * v : -2 * v - 1);
const zag = (v: number): number => (v & 1 ? -((v + 1) / 2) : v / 2);

/** What a height is from the three before it, on a plain slope. */
const guess = (q: Int32Array, i: number, nx: number): number => {
  const x = i % nx;
  if (i < nx) return x ? q[i - 1]! : 0;
  return x ? q[i - 1]! + q[i - nx]! - q[i - nx - 1]! : q[i - nx]!;
};

function planes(words: Uint32Array, width: number, out: Uint8Array): void {
  for (let b = 0; b < width; b++) for (let i = 0; i < words.length; i++) out[b * words.length + i] = words[i]! >>> (8 * b);
}
function joined(from: Uint8Array, n: number, width: number): Uint32Array {
  const words = new Uint32Array(n);
  for (let b = 0; b < width; b++) for (let i = 0; i < n; i++) words[i]! |= from[b * n + i]! << (8 * b);
  return words;
}

/** `near`: whether a probe of the light is within sight of a first ride, by its number. `line`: whether a height is by the line. */
export function packSurvey(heights: Float32Array, light: Uint8Array, { nx }: Survey, near: (probe: number) => boolean, line: (height: number) => boolean): { survey: Uint8Array; exact: Uint8Array } {
  const h = heights.length, n = light.length / 4;
  const q = Int32Array.from(heights, (v, i) => (line(i) ? Math.round(v * PER_M) : Math.round((v * PER_M) / COARSE) * COARSE));
  const survey = new Uint8Array(h * 3 + n * 4), exact = new Uint8Array(h * 4 + n * 4);
  planes(Uint32Array.from(q, (v, i) => zig(v - guess(q, i, nx))), 3, survey);
  const bits = new Uint32Array(heights.buffer, heights.byteOffset, h), rough = new Uint32Array(Float32Array.from(q, (v) => v / PER_M).buffer);
  planes(Uint32Array.from(bits, (v, i) => zig(v - rough[i]!)), 4, exact);
  for (let c = 0; c < 4; c++)
    for (let i = 0; i < n; i++) {
      // (far off, an open sky and nothing thrown back: what the light is where nobody has looked)
      const first = near(i) ? light[i * 4 + c]! : c ? 0 : 255;
      survey[h * 3 + c * n + i] = first;
      exact[h * 4 + c * n + i] = light[i * 4 + c]! ^ first;
    }
  return { survey, exact };
}

/** The first of it: both fields in the bake's own layout. */
export function readSurvey(data: Uint8Array, { nx, nz }: Survey, probes: number): { height: ArrayBuffer; probe: ArrayBuffer } {
  const h = nx * nz, n = probes / 4;
  if (data.length !== h * 3 + n * 4) throw new Error('Incomplete survey');
  const steps = joined(data, h, 3);
  const q = new Int32Array(h);
  for (let i = 0; i < h; i++) q[i] = zag(steps[i]!) + guess(q, i, nx);
  const probe = new Uint8Array(probes);
  for (let c = 0; c < 4; c++) for (let i = 0, from = h * 3 + c * n; i < n; i++) probe[i * 4 + c] = data[from + i]!;
  return { height: Float32Array.from(q, (v) => v / PER_M).buffer, probe: probe.buffer };
}

/** The rest of it, into the same memory. */
export function finishSurvey(data: Uint8Array, height: ArrayBuffer, probe: ArrayBuffer): void {
  const bits = new Uint32Array(height), light = new Uint8Array(probe);
  const h = bits.length, n = light.length / 4;
  if (data.length !== h * 4 + n * 4) throw new Error('Incomplete survey');
  const rest = joined(data, h, 4);
  for (let i = 0; i < h; i++) bits[i]! += zag(rest[i]! >>> 0);
  for (let c = 0; c < 4; c++) for (let i = 0, from = h * 4 + c * n; i < n; i++) light[i * 4 + c]! ^= data[from + i]!;
}
