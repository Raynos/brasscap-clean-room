import { describe, expect, it } from 'vitest';
import { HANDS } from './hands-ahead';
import { hasShapes, keepShapes, pack, sculpt, sleeve, type HandLook } from './props/hand-shape';

describe('hands made ahead', () => {
  it('are the ones the scene would have sculpted, and are put up without a wait', () => {
    const look: HandLook = { ...HANDS.hand(), cell: 0.008 };
    const there = pack(sculpt({ ...look, worn: 0.5 }).geo);
    const cloth = pack(sleeve(look.sleeve!, false));
    // (as the thread sends them: a look of its own, so that nothing sculpted here is in the way)
    const mine = { ...look, worn: 0.25 };
    expect(hasShapes(mine)).toBe(false);
    keepShapes(mine, structuredClone(there), structuredClone(cloth));
    expect(hasShapes(mine)).toBe(true);
    const t = performance.now();
    const geo = sculpt(mine).geo;
    const over = sleeve(mine.sleeve!, false);
    expect(performance.now() - t).toBeLessThan(5);
    expect(geo.attributes.position!.array).toEqual(there.attributes.position!.array);
    expect(geo.attributes.skinIndex!.array).toEqual(there.attributes.skinIndex!.array);
    expect(over.index!.array).toEqual(cloth.index);
  });
  it('knows every scene that shows one, for each who may be playing', () => {
    for (const you of [0, 1, 2, 3]) for (const of of Object.values(HANDS)) expect((of as (you: unknown) => HandLook)(you).skin).toBeTypeOf('number');
  });
});
