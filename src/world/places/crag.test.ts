import { expect, it } from 'vitest';
import { MeshBuilder } from '../../chars/build';
import { bandAt, crag } from './crag';

const built = (out: 1 | -1) => {
  const m = new MeshBuilder();
  crag(m, 0, 9, () => 0, (x) => 9 - x * 0.8, out, 250, 5);
  return m.geometry().attributes.position!;
};

it('a crag stays under its top, on its own side, and within a metre and a half of the wall it stands before', () => {
  for (const out of [1, -1] as const) {
    const p = built(out);
    expect(p.count).toBeGreaterThan(100);
    expect(p.count / 3).toBeLessThan(700);
    for (let i = 0; i < p.count; i++) {
      expect(p.getZ(i) * out).toBeGreaterThanOrEqual(-1e-4);
      expect(p.getZ(i) * out).toBeLessThan(1.5);
      expect(p.getX(i)).toBeGreaterThan(-0.3);
      expect(p.getX(i)).toBeLessThan(9.3);
      expect(p.getY(i)).toBeLessThan(9.01);
    }
  }
});

it('its beds lie at the heights the rock beside it has them, and are calm near the ground', () => {
  // the ochre between the two of mauve: 47 m apart, from 0.36 to 0.43 of the way
  const y = 47 * 5 + 47 * 0.4;
  const red = (c: ReturnType<typeof bandAt>) => (typeof c === 'number' ? 0 : c[0]);
  expect(red(bandAt(y, 20))).toBeGreaterThan(red(bandAt(y, 1)));
});
