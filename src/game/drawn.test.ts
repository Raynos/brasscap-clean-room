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
