import { describe, expect, it } from 'vitest';
import { galleryPath } from '../world/mines';
import { CART, cartAccel, cartTip, runoutSpeed } from './carts-logic';

describe('ore cart', () => {
  it('runs downhill by itself and the brake beats the grade', () => {
    expect(cartAccel(5, Math.sin(0.3), false, 0)).toBeGreaterThan(0);
    expect(cartAccel(5, Math.sin(0.4), true, 0)).toBeLessThan(0);
    // standing on the brake it stays put; let go and it rolls
    expect(cartAccel(0, Math.sin(0.1), false, 0)).toBeGreaterThan(0);
  });

  it('leaning into a curve holds the wheels down; leaning out lifts them sooner', () => {
    const turn = 0.05; // bends right
    const v = 12;
    expect(cartTip(v, turn, 0)).toBeGreaterThan(0);
    expect(cartTip(v, turn, 1)).toBe(0);
    expect(cartTip(v, turn, -1)).toBeGreaterThan(cartTip(v, turn, 0));
    expect(cartTip(v, -turn, -1)).toBe(0);
    expect(cartTip(4, turn, 0)).toBe(0);
  });

  it('the sand drag brings any speed to a stand at the buffer', () => {
    expect(runoutSpeed(0)).toBeLessThan(0.5);
    expect(runoutSpeed(CART.runout)).toBeGreaterThan(15);
  });

  it('the ore line is a run worth riding: long, always downhill, with curves that ask for a lean', () => {
    const path = galleryPath('ore_line');
    expect(path.length).toBeGreaterThan(180);
    let hard = 0;
    let prevY = Infinity;
    for (let s = 0; s <= path.length; s += 2) {
      const y = path.at(s)[1];
      expect(y).toBeLessThanOrEqual(prevY + 0.05);
      prevY = y;
      const a = path.at(s - 2.2);
      const b = path.at(s);
      const c = path.at(s + 2.2);
      const turn = Math.atan2(c[0] - b[0], c[2] - b[2]) - Math.atan2(b[0] - a[0], b[2] - a[2]);
      const d = Math.atan2(Math.sin(turn), Math.cos(turn));
      if (Math.abs(d) / 2.2 > 0.035) hard++;
    }
    expect(hard).toBeGreaterThan(8);
  });
});
