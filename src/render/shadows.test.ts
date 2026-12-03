import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { shadowSeen } from './shadows';

/** A camera at the origin looking down +z, 60 degrees, out to 1000 m. */
function view(): THREE.Frustum {
  const cam = new THREE.PerspectiveCamera(60, 1, 0.5, 1000);
  cam.position.set(0, 0, 0);
  cam.lookAt(0, 0, 1);
  cam.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
}

describe('near shadow casters', () => {
  const fr = view();
  const ball = (x: number, y: number, z: number, r = 1) => new THREE.Sphere(new THREE.Vector3(x, y, z), r);

  it('keeps a caster in view', () => {
    expect(shadowSeen(fr, ball(0, 0, 50), new THREE.Vector3(1, -0.2, 0).normalize())).toBe(true);
  });

  it('keeps a caster behind the camera whose shadow falls into view', () => {
    // the sun behind the drifter: the shadow runs ahead of him, into the picture
    expect(shadowSeen(fr, ball(0, 2, -20), new THREE.Vector3(0, -0.25, 1).normalize())).toBe(true);
  });

  it('leaves out a caster behind the camera whose shadow runs away from the view', () => {
    expect(shadowSeen(fr, ball(0, 2, -20), new THREE.Vector3(0, -0.25, -1).normalize())).toBe(false);
  });

  it('leaves out a caster off to the side whose shadow runs further out', () => {
    expect(shadowSeen(fr, ball(-200, 0, 50, 5), new THREE.Vector3(-1, -0.25, 0).normalize())).toBe(false);
    // ...but not one whose shadow crosses the view
    expect(shadowSeen(fr, ball(-200, 0, 50, 5), new THREE.Vector3(1, -0.25, 0).normalize())).toBe(true);
  });

  it('counts the caster\'s size', () => {
    // just outside the left edge, but big enough to reach in
    const away = new THREE.Vector3(0, -0.25, -1).normalize();
    expect(shadowSeen(fr, ball(-40, 0, 60, 2), away)).toBe(false);
    expect(shadowSeen(fr, ball(-40, 0, 60, 20), away)).toBe(true);
  });
});
