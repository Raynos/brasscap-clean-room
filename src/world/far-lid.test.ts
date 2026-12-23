// The lid on the plain beside the canyon's further reaches: it hides the canyon's walls where there is ground
// before them, and never lies over the canyon itself. On the baked plain (npm run bake).
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CANYON_ON } from './far';
import { LID_RIM, lidOf, outsideRim } from './far-lid';

const DIR = new URL('../../public/world/', import.meta.url);
const baked = existsSync(new URL('manifest.json', DIR));
const buf = (f: string): ArrayBuffer => new Uint8Array(readFileSync(new URL(f, DIR))).buffer;

function plain(): { pos: Float32Array; idx: Uint16Array } {
  const far = JSON.parse(readFileSync(new URL('manifest.json', DIR), 'utf8')).far;
  return { pos: new Float32Array(buf('far.pos.bin'), far.verts * 16, far.plain.v * 3), idx: new Uint16Array(buf('far.idx.bin'), far.indices * 2) };
}

/** Does the lid lie under this place? */
function under(lid: Float32Array, x: number, z: number): boolean {
  const side = (ax: number, az: number, bx: number, bz: number) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
  for (let i = 0; i < lid.length; i += 9) {
    const a = side(lid[i]!, lid[i + 2]!, lid[i + 3]!, lid[i + 5]!);
    const b = side(lid[i + 3]!, lid[i + 5]!, lid[i + 6]!, lid[i + 8]!);
    const c = side(lid[i + 6]!, lid[i + 8]!, lid[i]!, lid[i + 2]!);
    if ((a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0)) return true;
  }
  return false;
}

test.runIf(baked)('there is a lid where one looked from the Mission through the plain into the canyon', () => {
  const { pos, idx } = plain();
  const west = lidOf(pos, idx, 1);
  for (const [x, z] of [[-138, 315], [-226, 348], [-306, 328]] as const) expect(under(west, x, z), `${x}, ${z}`).toBe(true);
});

test.runIf(baked)('the lid never lies over the canyon, and costs few triangles', () => {
  const { pos, idx } = plain();
  for (const side of [0, 1]) {
    const lid = lidOf(pos, idx, side);
    const rim = outsideRim(side);
    let least = Infinity;
    for (let i = 0; i < lid.length; i += 9) {
      const mid = [0, 2].map((k) => (lid[i + k]! + lid[i + k + 3]! + lid[i + k + 6]!) / 3);
      least = Math.min(least, rim(mid[0]!, mid[1]!));
    }
    expect(least).toBeGreaterThan(LID_RIM - 12);
    for (const [x, z] of CANYON_ON[side]!) expect(under(lid, x, z), `${x}, ${z}`).toBe(false);
    expect(lid.length / 9).toBeLessThan(5000);
  }
});
