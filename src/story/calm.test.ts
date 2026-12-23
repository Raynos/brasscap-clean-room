import { describe, expect, it } from 'vitest';
import { CLOSE, type Foe, pressed } from './calm';

const me = { x: 0, y: 250, z: 0 };
const foe = (x: number, y = 250, o: Partial<Foe> = {}): Foe => ({ dead: false, aggro: true, wpos: { x, y, z: 0 }, ...o });

describe('quiet enough for a scene', () => {
  it('is not, with somebody on you', () => {
    expect(pressed([foe(6)], me)).toBe(true);
    expect(pressed([foe(CLOSE.flat - 1)], me)).toBe(true);
  });

  it('is, with somebody after you who is a street away, over the rim, dead, or has lost interest', () => {
    expect(pressed([foe(CLOSE.flat + 1), foe(4, 217), foe(3, 250, { dead: true }), foe(3, 250, { aggro: false }), foe(3, 250, { gone: true })], me)).toBe(false);
    expect(pressed([], me)).toBe(false);
  });
});
