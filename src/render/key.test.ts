import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { SUN_DIR } from './atmosphere';
import { ROLE, keyAir, keyHandles, keyTo, pickKey, type Key } from './key';
import { indoors, lights } from './lit';

const key = (): Key => ({ dir: new THREE.Vector3(), col: new THREE.Color() });
const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

afterEach(() => {
  lights.lights.length = 0;
  keyAir.sky = () => 1;
  keyAir.shaded = () => false;
  indoors.mid.set(0, -9999, 0);
  indoors.half.set(0, 0, 0);
});

describe('the light that draws a body’s edge', () => {
  it('is the sun under the sky, and less of it behind a mesa', () => {
    lights.add(at(1, 1, 0), 0xffaa55, 9);
    const open = pickKey(at(0, 1, 0), key());
    expect(open.dir.distanceTo(SUN_DIR)).toBeLessThan(1e-6);
    keyAir.shaded = () => true;
    const lee = pickKey(at(0, 1, 0), key());
    expect(lee.col.r).toBeLessThan(open.col.r);
    expect(lee.col.r).toBeGreaterThan(0.3 * open.col.r);
  });

  it('is the nearest lamp under the ground, whatever its paint, and no shot’s flash', () => {
    keyAir.sky = () => 0;
    lights.add(at(-4, 2, 0), 0x402000, 8);
    lights.add(at(30, 2, 0), 0xffffff, 8);
    lights.add(at(0, 1, 1), 0xffffff, 8, { ttl: 0.1 });
    const k = pickKey(at(0, 1, 0), key());
    expect(k.dir.x).toBeLessThan(-0.9); // (the near one, however dark its paint)
    expect(k.col.r).toBeGreaterThan(0.8);
    expect(k.col.b).toBeLessThan(k.col.r * 0.2);
  });

  it('is a lamp in a room, though the probes see sky there, and the sun again at the door', () => {
    indoors.mid.set(0, 2, 0);
    indoors.half.set(4, 2, 3);
    lights.add(at(-3, 2, 0), 0xffaa55, 8);
    expect(pickKey(at(0, 1, 0), key()).dir.x).toBeLessThan(-0.8);
    expect(pickKey(at(0, 1, 3.2), key()).dir.distanceTo(SUN_DIR)).toBeLessThan(1e-6);
  });

  it('still finds a lamp a long way off, fainter, and gives no edge with none', () => {
    keyAir.sky = () => 0;
    expect(pickKey(at(0, 1, 0), key()).col.r).toBe(0);
    lights.add(at(40, 3, 0), 0xffffff, 8);
    const far = pickKey(at(0, 1, 0), key()).col.r;
    expect(far).toBeGreaterThan(0.1);
    expect(far).toBeLessThan(pickKey(at(34, 1, 0), key()).col.r);
  });

  it('is a body’s own lamp before any nearer one, and that lamp draws nobody else’s', () => {
    keyAir.sky = () => 0;
    const hers = keyHandles();
    lights.add(at(3, 1, 0), 0xffaa55, 17);
    lights.add(at(-12, 1, 0), 0xb8c8ff, 24, { moves: true, edges: hers });
    expect(pickKey(at(0, 1, 0), key(), hers).dir.x).toBeLessThan(-0.9);
    expect(pickKey(at(0, 1, 0), key(), keyHandles()).dir.x).toBeGreaterThan(0.9);
    expect(pickKey(at(0, 1, 0), key()).dir.x).toBeGreaterThan(0.9);
  });

  it('takes a lamp hung high as one at the shoulder, on its own side', () => {
    keyAir.sky = () => 0;
    lights.add(at(1, 14, -3), 0x88aaff, 50);
    const k = pickKey(at(0, 1, 0), key());
    expect(k.dir.length()).toBeCloseTo(1);
    expect(k.dir.y).toBeLessThan(0.5);
    expect(k.dir.z).toBeLessThan(-0.7);
  });

  it('slides from one lamp to the next and from one role to another', () => {
    keyAir.sky = () => 0;
    const a = lights.add(at(-5, 1, 0), 0xffffff, 8);
    const h = keyHandles(ROLE.other);
    keyTo(h, 0, 1, 0, 1);
    expect(h.uKeyDir.value.x).toBeCloseTo(-1);
    const faint = h.uKeyCol.value.r;
    lights.remove(a);
    lights.add(at(5, 1, 0.5), 0xffffff, 8);
    h.uRole.value = ROLE.foe;
    let last = h.uKeyDir.value.clone();
    for (let f = 2; f < 200; f++) {
      keyTo(h, 0, 1, 0, f);
      keyTo(h, 0, 1, 0, f); // (its second piece)
      if (f > 60) expect(h.uKeyDir.value.distanceTo(last)).toBeLessThan(0.35);
      last = h.uKeyDir.value.clone();
    }
    expect(h.uKeyDir.value.x).toBeGreaterThan(0.95);
    expect(h.uKeyCol.value.r).toBeGreaterThan(faint * 3);
  });
});
