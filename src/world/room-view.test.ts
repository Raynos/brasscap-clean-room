import { afterEach, beforeEach, expect, it } from 'vitest';
import { Box3, Frustum, Matrix4, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { bellOpenings, hideOutside, ROOM_BOXES } from './room-view';

const eye = new Vector3(5, 1.6, 0);
const door = { x0: -0.8, x1: 0.8, y0: 0, y1: 2.4 };
const window = { x0: 1, x1: 2, y0: 4, y1: 5.4 };
beforeEach(() => {
  ROOM_BOXES.push({
    mid: new Vector3(5, 3, 0), half: new Vector3(5, 3, 6), front: new Vector3(-1, 0, 0),
    fill: [1, 1], portals: bellOpenings(0, 0, 0, 12, 10, [door], [window], [window], [window]),
  });
});
afterEach(() => { ROOM_BOXES.pop(); });

function seen(from: Vector3, point: Vector3, placed = from, whole = false) {
  const c = new PerspectiveCamera(63, 402 / 874, 0.1, 900);
  c.position.copy(from);
  c.lookAt(point);
  c.updateMatrixWorld();
  const fr = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  const o = new Object3D();
  o.layers.enable(3);
  const box = new Box3().setFromCenterAndSize(point, new Vector3(0.1, 0.1, 0.1));
  hideOutside(fr, placed, [{ whole: whole ? o : null, box, pieces: [{ o, box }], kids: [], shut: whole }]);
  expect(o.visible && o.layers.isEnabled(3)).toBe(true);
  return o.layers.isEnabled(0);
}

it('keeps the street through the door, a clipped jamb and the inside of the hall', () => {
  expect(seen(eye, new Vector3(-20, 1.6, 0))).toBe(true);
  expect(seen(eye, new Vector3(-20, 1.6, 4.03))).toBe(true);
  expect(seen(eye, new Vector3(9.6, 2, 5))).toBe(true);
});

it('keeps both sides, back and stair sightlines through upper windows', () => {
  for (const from of [eye, new Vector3(3, 3.2, -5), new Vector3(8, 5.1, 2)]) {
    for (const through of [new Vector3(10, 4.5, 1.5), new Vector3(3.5, 4.5, -6), new Vector3(6.5, 4.5, 6)]) {
      expect(seen(from, from.clone().lerp(through, 5))).toBe(true);
    }
  }
});

it('drops blocks and pieces behind a solid wall but leaves their shadow layers', () => {
  for (const whole of [false, true]) expect(seen(eye, new Vector3(5, 1, 35), eye, whole)).toBe(false);
});

it('leaves the projection alone at the threshold or when a cutscene moves the eye', () => {
  const p = new Vector3(5, 1, 35);
  expect(seen(new Vector3(0.06, 1.6, 0), p)).toBe(true);
  expect(seen(new Vector3(18, 1.6, 5), p, eye)).toBe(true);
});
