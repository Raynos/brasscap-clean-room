import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { clear, DrawnNear } from './drawn';

const all = () => true;

describe('rays at what is drawn', () => {
  it('meets the same thing three.js does, on merged, turned and instanced meshes', () => {
    const root = new THREE.Group();
    const a = new THREE.Mesh(new THREE.TorusKnotGeometry(2, 0.5, 60, 9), new THREE.MeshBasicMaterial());
    a.position.set(1, 2, -3);
    a.rotation.set(0.4, 1.1, -0.3);
    a.scale.setScalar(1.3);
    const b = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 9, 7), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 30);
    for (let i = 0; i < 30; i++) b.setMatrixAt(i, new THREE.Matrix4().makeRotationY(i).scale(new THREE.Vector3(1, 1, 1).multiplyScalar(0.5 + (i % 3) * 0.4)).setPosition(Math.sin(i * 7) * 5, Math.cos(i * 3) * 3, Math.sin(i * 2) * 6));
    b.computeBoundingSphere();
    root.add(a, b, new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 12).toNonIndexed(), new THREE.MeshBasicMaterial()));
    root.updateMatrixWorld(true);
    const d = new DrawnNear();
    d.add(root, all);
    const n = 48;
    const dirs = new Float32Array(n * 3);
    const out = new Float32Array(n);
    const ray = new THREE.Raycaster();
    for (const eye of [new THREE.Vector3(0, 3, 6), new THREE.Vector3(1, 2.2, -2.5), new THREE.Vector3(-4, 0.4, 1)]) {
      for (let i = 0; i < n; i++) new THREE.Vector3(Math.sin(i * 1.7), Math.cos(i * 2.9) * 0.8, Math.cos(i * 1.3)).normalize().toArray(dirs, i * 3);
      d.cast(eye, dirs, n, 9, out);
      for (let i = 0; i < n; i++) {
        ray.set(eye, new THREE.Vector3().fromArray(dirs, i * 3));
        ray.far = 9;
        expect(out[i]!, `ray ${i}`).toBeCloseTo(ray.intersectObject(root, true)[0]?.distance ?? 9, 3);
      }
    }
  });

  it('leaves out what is not drawn now', () => {
    const root = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 0.2), new THREE.MeshBasicMaterial());
    wall.position.z = 2;
    root.add(wall);
    root.updateMatrixWorld(true);
    const d = new DrawnNear();
    d.add(root, all);
    const out = new Float32Array(1);
    d.cast(new THREE.Vector3(), [0, 0, 1], 1, 5, out);
    expect(out[0]).toBeCloseTo(1.9, 4);
    wall.visible = false;
    d.cast(new THREE.Vector3(), [0, 0, 1], 1, 5, out);
    expect(out[0]).toBe(5);
  });

  it('a ray that goes by a scaled thing is as clear as before it', () => {
    const root = new THREE.Group();
    for (let i = 0; i < 40; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
      post.scale.setScalar(0.7 + i * 0.013);
      post.rotation.y = i;
      post.position.set(1.5, 0, 0);
      root.add(post);
    }
    root.updateMatrixWorld(true);
    const d = new DrawnNear();
    d.add(root, all);
    const out = new Float32Array(1);
    for (const far of [1, 2.35, 4.3]) {
      d.cast(new THREE.Vector3(), [-1, 0, 0], 1, far, out);
      expect(clear(out[0]!, far), `${far}`).toBe(true);
    }
  });

  it('knows whether the same things stand near in the same shape', () => {
    const root = new THREE.Group();
    const box = (z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 0.2), new THREE.MeshBasicMaterial());
      m.position.z = z;
      root.add(m);
      return m;
    };
    const wall = box(2);
    const door = box(-2);
    box(50);
    root.updateMatrixWorld(true);
    const d = new DrawnNear();
    d.add(root, all);
    const now = () => {
      d.hold(new THREE.Vector3(), 5);
      const s = d.standing();
      d.letGo();
      return s;
    };
    const first = now();
    expect(now()).toBe(first);
    door.geometry.attributes.position!.needsUpdate = true; // (swung)
    const swung = now();
    expect(swung).not.toBe(first);
    expect(now()).toBe(swung);
    wall.visible = false;
    expect(now()).not.toBe(swung);
  });

  it('answers a lens that walks along as it would one asked afresh at every step', () => {
    const root = new THREE.Group();
    const town = new THREE.Mesh(new THREE.TorusKnotGeometry(9, 2.5, 300, 14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    town.position.set(2, 1, -1);
    town.rotation.y = 0.7;
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 3, 0.4), new THREE.MeshBasicMaterial(), 60);
    const lay = (by: number) => {
      for (let i = 0; i < 60; i++) posts.setMatrixAt(i, new THREE.Matrix4().makeRotationY(i).setPosition(Math.sin(i * 7 + by) * 14, 0, Math.cos(i * 5 + by) * 14));
      posts.instanceMatrix.needsUpdate = true;
    };
    lay(0);
    const car = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), new THREE.MeshBasicMaterial());
    const door = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    root.add(town, posts, car, door);
    root.updateMatrixWorld(true);
    const make = () => {
      const d = new DrawnNear();
      d.add(root, (m) => m !== car);
      d.add(root, (m) => m === car, true);
      return d;
    };
    const kept = make();
    const n = 24;
    const dirs = new Float32Array(n * 3);
    const a = new Float32Array(n);
    const b = new Float32Array(n);
    const eye = new THREE.Vector3();
    let met = 0;
    for (let i = 0; i < 300; i++) {
      eye.set(Math.sin(i * 0.021) * 12, 1 + Math.sin(i * 0.1), Math.cos(i * 0.017) * 12);
      car.position.set(Math.sin(i * 0.05) * 10, 0, 4);
      if (i === 90) door.visible = false;
      if (i === 120) door.visible = true;
      if (i === 150) door.position.copy(eye).add(new THREE.Vector3(0, 0, 1.2));
      if (i === 200) lay(1);
      root.updateMatrixWorld(true);
      for (let k = 0; k < n; k++) new THREE.Vector3(Math.sin(k * 1.7 + i), Math.cos(k * 2.9) * 0.8, i % 2 ? Math.cos(k * 1.3 + i) : 1.2).normalize().toArray(dirs, k * 3);
      const far = i % 3 ? 1.7 : 5;
      kept.hold(eye, 5);
      kept.cast(eye, dirs, n, far, a);
      kept.letGo();
      make().cast(eye, dirs, n, far, b);
      // (a still thing carried in from far away is found when the zone is next made)
      if (i >= 150 && i < 195) continue;
      expect([...a], `step ${i}`).toEqual([...b]);
      met += [...b].filter((v) => v < far - 0.01).length;
    }
    expect(met).toBeGreaterThan(300);
  });

  it('answers for every ray, however many', () => {
    const root = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 0.1), new THREE.MeshBasicMaterial());
    wall.position.z = -2;
    root.add(wall);
    root.updateMatrixWorld(true);
    const d = new DrawnNear();
    d.add(root, all);
    const n = 200;
    const dirs = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) dirs[i * 3 + 2] = -1;
    const out = new Float32Array(n);
    d.cast(new THREE.Vector3(), dirs, n, 9, out);
    expect([...out].filter((v) => Math.abs(v - 1.95) < 1e-4)).toHaveLength(n);
  });

  it('a ray that meets nothing is clear at any length', () => {
    const d = new DrawnNear();
    const out = new Float32Array(1);
    for (let i = 0; i < 500; i++) {
      const far = 1 + i * 0.01234567;
      d.cast(new THREE.Vector3(), [0, 0, 1], 1, far, out);
      expect(clear(out[0]!, far), `${far}`).toBe(true);
      expect(clear(far - 1e-3, far)).toBe(false);
    }
  });
});
