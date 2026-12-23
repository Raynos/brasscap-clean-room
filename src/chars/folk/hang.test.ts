// A pot carried by its handle: upright under the fist whatever the arm does, trailing a little when its bearer moves off.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rig } from '../rig';
import { B, BONES } from '../skeleton';
import { Hang } from './folk';

const AT = [-0.203, 0.835, 0.03];
const LOW = new THREE.Vector3(-0.203, 0.6, 0.03);

function bearer(height = 1) {
  const rig = new Rig(BONES);
  const root = new THREE.Group();
  root.add(rig.root);
  root.scale.setScalar(height);
  const hang = new Hang(rig, B.gunR, AT);
  // where points of the rest pose that ride on the bone stand now
  const bind = new THREE.Matrix4().makeTranslation(0.25, -0.85, 0);
  const step = (dt = 1 / 60) => {
    rig.apply();
    root.updateWorldMatrix(true, true);
    hang.update(dt, root);
  };
  const now = (p: THREE.Vector3) => p.clone().applyMatrix4(bind).applyMatrix4(rig.bones[B.gunR]!.matrixWorld);
  return { rig, root, hang, step, now };
}

describe('a thing that hangs from the hand', () => {
  it('lies where it was modelled when the arm hangs', () => {
    const a = bearer();
    a.step();
    expect(a.now(LOW).distanceTo(LOW)).toBeLessThan(0.002);
  });

  it('stays upright under a raised fist, at any size of person', () => {
    const a = bearer(0.94);
    a.rig.rot[B.armR * 3] = -0.9;
    a.rig.rot[B.foreR * 3] = -1.2;
    a.rig.rot[B.thighR * 3] = -0.4;
    a.root.rotation.y = 1.1;
    a.step();
    const fist = a.now(new THREE.Vector3().fromArray(AT));
    const low = a.now(LOW);
    expect(fist.y).toBeGreaterThan(0.9);
    expect(Math.hypot(low.x - fist.x, low.z - fist.z)).toBeLessThan(0.002);
    expect(fist.y - low.y).toBeCloseTo(0.235 * 0.94, 3);
  });

  it('swings when its bearer sets off, never far, and comes to rest', () => {
    const a = bearer();
    a.step();
    let most = 0;
    for (let i = 0; i < 40; i++) {
      a.root.position.z += 1.6 / 60;
      a.step();
      most = Math.max(most, a.hang.lag.length());
    }
    expect(most).toBeGreaterThan(0.02);
    expect(most).toBeLessThanOrEqual(0.0701);
    for (let i = 0; i < 240; i++) a.step();
    expect(a.hang.lag.length()).toBeLessThan(0.002);
  });
});
