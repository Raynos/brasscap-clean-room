import { describe, expect, it } from 'vitest';
import { BUDGET, LEAST, shareFor } from './upscale';

describe('the size the scene is drawn at', () => {
  it('is the window itself while that is within the budget', () => {
    expect(shareFor(1440, 900)).toBe(1); // (what the review shots are taken at)
    expect(shareFor(1920, 1080)).toBe(1);
  });

  it('costs a large window no more than a small one', () => {
    const k = shareFor(3456, 1996);
    expect(3456 * k * 1996 * k).toBeCloseTo(BUDGET * 1e6, -2);
  });

  it('is never so small that the picture cannot be put together again', () => {
    expect(shareFor(7680, 4320)).toBe(LEAST);
  });
});
