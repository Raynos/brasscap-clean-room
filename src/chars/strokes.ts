// Letters made of strokes, for what is lettered while the game runs: a name cut in a barrel, a word on a board that money
// put up. (What is lettered when the world is built is on the prints' page, world/props/prints.ts, which has no room for more
// afterwards.) They are flat faces in whatever they are written on: no picture, no material and no draw of their own.
import type { Col, MeshBuilder } from './build';

/** Lines on a grid two wide and four high, a pair of figures a point. */
const CUTS: Record<string, readonly string[]> = {
  A: ['00142420', '0222'], B: ['00041423221202', '22212000'], C: ['24040020'], D: ['00041423211000'], E: ['24040020', '0212'], F: ['240400', '0212'],
  G: ['240400202212'], H: ['0004', '2024', '0222'], I: ['1014'], J: ['24211001'], K: ['0004', '240220'], L: ['040020'], M: ['0004122420'], N: ['00042024'],
  O: ['0004242000'], P: ['0004242202'], Q: ['0004242000', '1120'], R: ['0004242202', '1220'], S: ['240402222000'], T: ['0424', '1410'], U: ['04002024'],
  V: ['041024'], W: ['0400122024'], X: ['0024', '0420'], Y: ['041224', '1210'], Z: ['04240020'],
  0: ['0004242000', '0024'], 1: ['031410', '0020'], 2: ['042422020020'], 3: ['04242000', '0222'], 4: ['040222', '2420'], 5: ['240402222000'], 6: ['240400202202'],
  7: ['042410'], 8: ['0004242000', '0222'], 9: ['220204242000'], '.': ['1011'], "'": ['1413'], '-': ['0222'], '&': ['200314231201001021'], '$': ['240402222000', '1410'],
};

/** Every stroke of a word as its two ends: across from the word's middle and up from its foot, in heights of a letter. */
function lines(word: string, pitch: number, wide: number, put: (ax: number, ay: number, bx: number, by: number) => void): void {
  [...word.toUpperCase()].forEach((ch, i) => {
    const x = (i - (word.length - 1) / 2) * pitch;
    for (const line of CUTS[ch] ?? []) for (let k = 2; k < line.length; k += 2) {
      const p = (n: number): [number, number] => [x + (Number(line[n]) / 2 - 0.5) * wide, Number(line[n + 1]) / 4];
      const [a, b] = [p(k - 2), p(k)];
      put(a[0], a[1], b[0], b[1]);
    }
  });
}

/** Can it be written? (A word with a letter that is not cut would have a hole in it.) */
export const written = (word: string): boolean => [...word.toUpperCase()].every((c) => c === ' ' || !!CUTS[c]);

export interface Hand {
  /** Height of the letters, metres. */
  tall: number;
  col: Col;
  /** No wider than this: the letters are set closer to fit. */
  most?: number;
  /** Half the thickness of a stroke, in heights (0.05 cut, 0.075 painted). */
  thick?: number;
}

/**
 * A word on a face. `to` gives the place of a point `u` across (to the reader's right, from the middle of the word) and `v`
 * up from the foot of its letters, both in metres.
 */
export function write(m: MeshBuilder, word: string, h: Hand, to: (u: number, v: number) => [number, number, number]): void {
  const { tall, col, thick = 0.075 } = h;
  const pitch = Math.min(0.86, (h.most ?? Infinity) / tall / Math.max(1, word.length));
  lines(word, pitch, pitch * 0.66, (ax, ay, bx, by) => {
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const [ex, ey] = [((bx - ax) / l) * thick, ((by - ay) / l) * thick];
    // (each end runs on by half its thickness, so that a corner is filled)
    const [x0, y0, x1, y1] = [ax - ex, ay - ey, bx + ex, by + ey];
    const q = ([x, y]: readonly [number, number]) => to(x * tall, y * tall);
    m.poly([q([x0 + ey, y0 - ex]), q([x1 + ey, y1 - ex]), q([x1 - ey, y1 + ex]), q([x0 - ey, y0 + ex])], col, 0.12, 0);
  });
}

/** Written on an upright board that faces +z, the middle of the word at x and its foot at y. */
export function lettered(m: MeshBuilder, word: string, x: number, y: number, z: number, h: Hand): void {
  write(m, word, h, (u, v) => [x + u, y + v, z]);
}
