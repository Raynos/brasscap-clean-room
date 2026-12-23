// Is there a way on from here (way-on.ts)? A ledge or a pocket a body cannot
// leave is shut however good its ground is.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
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
});
