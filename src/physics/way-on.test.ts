// Is there a way on from here (way-on.ts)? A ledge or a pocket a body cannot
// leave is shut however good its ground is.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { V3 } from './open-ground';
import { Physics } from './physics';
import { knownShut, ON_FOOT, ON_HORSE, wayOn, type Seen } from './way-on';

const box = (ph: Physics, x: number, y: number, z: number, hx: number, hy: number, hz: number) => ph.addBox(new THREE.Vector3(x, y, z), new THREE.Vector3(hx, hy, hz));

/** A floor at 0, and a shelf 6 m by 3 at `h`, with a wall behind it. */
async function shelf(h: number) {
  const ph = await Physics.create();
  box(ph, 0, -0.5, 0, 30, 0.5, 30);
  box(ph, 0, h / 2, 0, 3, h / 2, 1.5);
  box(ph, 0, 10, 2.5, 30, 10, 1);
  ph.step();
  return { physics: ph, heightAt: () => 0 };
}

/** A floor at 0 with walls `h` high round a square of 4 m. */
async function pit(h: number) {
  const ph = await Physics.create();
  box(ph, 0, -0.5, 0, 30, 0.5, 30);
  for (const s of [-1, 1]) {
    box(ph, s * 2.4, h / 2, 0, 0.4, h / 2, 2.8);
    box(ph, 0, h / 2, s * 2.4, 2.8, h / 2, 0.4);
  }
  ph.step();
  return { physics: ph, heightAt: () => 0 };
}

describe('wayOn', () => {
  it('is yes on open ground', async () => {
    const p = await pit(0.01);
    expect(wayOn(p, { x: 0, y: 0, z: 0 }, ON_FOOT)).toBe(true);
    expect(wayOn(p, { x: 0, y: 0, z: 0 }, ON_HORSE)).toBe(true);
  });

  it('is no between walls nobody gets over, and knows every spot in there without asking again', async () => {
    const p = await pit(4);
    const seen: Seen = new Set();
    expect(wayOn(p, { x: 0, y: 0, z: 0 }, ON_FOOT, seen)).toBe(false);
    expect(knownShut(seen, { x: 1, y: 0.1, z: -1 })).toBe(true);
    expect(knownShut(seen, { x: 6, y: 0, z: 0 })).toBe(false);
    expect(wayOn(p, { x: 0, y: 0, z: 0 }, ON_HORSE)).toBe(false);
  });

  it('goes over what a body jumps', async () => {
    const p = await pit(1.1);
    expect(wayOn(p, { x: 0, y: 0, z: 0 }, ON_FOOT)).toBe(true);
    expect(wayOn(p, { x: 0, y: 0, z: 0 }, ON_HORSE)).toBe(true);
  });

  it('drops off a shelf as far as each may: he 6 m, she 3', async () => {
    const at = (h: number) => ({ x: 0, y: h, z: 0 });
    expect(wayOn(await shelf(2.5), at(2.5), ON_HORSE)).toBe(true);
    const mid = await shelf(4.5);
    expect(wayOn(mid, at(4.5), ON_HORSE)).toBe(false);
    expect(wayOn(mid, at(4.5), ON_FOOT)).toBe(true);
    expect(wayOn(await shelf(9), at(9), ON_FOOT)).toBe(false);
  });

  it('takes a ladder off a shelf too high to drop from, if he can come to it on that shelf', async () => {
    const p = await shelf(9);
    const at = { x: -2, y: 9, z: 0 };
    const foot = { x: 5, y: 0, z: 0 };
    expect(wayOn(p, at, ON_FOOT, new Set(), [[foot, { x: 2, y: 9, z: 0 }]])).toBe(true);
    expect(wayOn(p, at, ON_FOOT, new Set(), [[foot, { x: 8, y: 9, z: 0 }]]), 'its head past the edge').toBe(false);
  });

  it('is no on two decks with a ladder between them and no other way off, and yes on both once one has another', async () => {
    const p = await shelf(9);
    // a second deck, 9 m over the first one's height, on a post off to the side
    box(p.physics, -14, 9, 0, 3, 9, 1.5);
    p.physics.step();
    const low = { x: 1, y: 9, z: 0 };
    const high = { x: -13, y: 18, z: 0 };
    const between: [V3, V3] = [{ x: -2, y: 9, z: 0 }, { x: -12, y: 18, z: 0 }];
    const seen: Seen = new Set();
    expect(wayOn(p, low, ON_FOOT, seen, [between]), 'from the lower').toBe(false);
    expect(knownShut(seen, high), 'and the upper is known for shut with it').toBe(true);
    expect(wayOn(p, high, ON_FOOT, new Set(), [between]), 'from the upper').toBe(false);
    const down: [V3, V3] = [{ x: 5, y: 0, z: 0 }, { x: 2, y: 9, z: 0 }];
    expect(wayOn(p, low, ON_FOOT, new Set(), [between, down])).toBe(true);
    expect(wayOn(p, high, ON_FOOT, new Set(), [between, down]), 'two ladders down').toBe(true);
  });
});
