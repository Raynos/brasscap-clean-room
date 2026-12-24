import * as THREE from 'three';
import { expect, it } from 'vitest';
import { keepPlaces, placeBelow, placeNow } from './places';

/** Two scenes alike, one walked three's way and one ours. */
function pair(n: number) {
  const make = () => {
    const scene = new THREE.Scene();
    const all: THREE.Object3D[] = [];
    let seed = 7;
    const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const o = i % 11 === 3 ? new THREE.PerspectiveCamera() : i % 7 === 2 ? new THREE.Bone() : new THREE.Object3D();
      o.position.set(r(), r(), r());
      o.rotation.set(r(), r(), r());
      o.scale.setScalar(0.5 + r());
      (i && r() < 0.8 ? all[Math.floor(r() * all.length)]! : scene).add(o);
      all.push(o);
    }
    return { scene, all };
  };
  return [make(), make()] as const;
}

it('stands everything where three does, whatever is done to it between', () => {
  const [a, b] = pair(300);
  keepPlaces(b.scene);
  let seed = 11;
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const root = (o: THREE.Object3D, s: THREE.Scene) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === s) return true; return false; };
  for (let f = 0; f < 400; f++) {
    for (let k = 0; k < 4; k++) {
      const i = Math.floor(r() * 300);
      const j = Math.floor(r() * 300);
      const what = Math.floor(r() * 13);
      const v = r();
      for (const w of [a, b]) {
        const o = w.all[i]!;
        const other = w.all[j]!;
        if (what === 0) o.position.x = v;
        else if (what === 1) o.rotation.y = v * 6;
        else if (what === 2) o.scale.z = 0.5 + v;
        else if (what === 3) o.removeFromParent();
        else if (what === 4 && !root(o, w.scene)) w.scene.add(o);
        else if (what === 5) {
          let under = false;
          for (let p: THREE.Object3D | null = other; p; p = p.parent) if (p === o) under = true;
          if (!under) other.add(o);
        } else if (what === 6) {
          // moved, measured and put back
          const was = o.position.y;
          o.position.y = 9;
          o.updateWorldMatrix(true, true);
          o.position.y = was;
        } else if (what === 7) (w === b ? placeBelow : (x: THREE.Object3D) => x.updateMatrixWorld())(o);
        else if (what === 9) o.updateWorldMatrix(true, false);
        else if (what === 10) placeNow(o);
        else if (what === 11) {
          let under = false;
          for (let p: THREE.Object3D | null = other; p; p = p.parent) if (p === o) under = true;
          if (!under) other.attach(o);
        } else if (what === 12 && o.children.length) {
          // one off and another on: as many as before
          const gone = o.children[0]!;
          o.remove(gone);
          let under = false;
          for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === other) under = true;
          if (!under) o.attach(other);
          w.scene.add(gone);
        }
        else {
          // pinned where it is, and let go again
          o.matrixWorldAutoUpdate = !o.matrixWorldAutoUpdate;
        }
      }
    }
    a.scene.updateMatrixWorld();
    b.scene.updateMatrixWorld();
    for (let i = 0; i < 300; i++) if (root(a.all[i]!, a.scene)) expect(b.all[i]!.matrixWorld.elements, `frame ${f}, thing ${i}`).toEqual(a.all[i]!.matrixWorld.elements);
  }
});

it('walks once for a picture and the passes inside it, and again for whatever comes after', () => {
  const scene = new THREE.Scene();
  const o = new THREE.Object3D();
  scene.add(o);
  const renderer = { _callDepth: -1, _nodes: { nodeFrame: { frameId: 1 } } };
  keepPlaces(scene, renderer);
  let x = 0;
  /** Moves it, and says whether a pass so deep in this frame saw that. */
  const sees = (depth: number, frame: number): boolean => {
    o.position.x = ++x;
    renderer._callDepth = depth;
    renderer._nodes.nodeFrame.frameId = frame;
    scene.updateMatrixWorld();
    return o.matrixWorld.elements[12] === x;
  };
  expect(sees(-1, 1)).toBe(true); // (made ready, before the picture)
  expect(sees(1, 1)).toBe(true);
  expect(sees(2, 1)).toBe(false); // (a shadow map, in the middle of it)
  expect(sees(3, 1)).toBe(false);
  expect(sees(1, 1)).toBe(true); // (a second picture in the same frame)
  expect(sees(2, 2)).toBe(true); // (the next frame, whatever was left behind by the last)
});
