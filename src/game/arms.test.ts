import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { unpack, type FolkFile } from '../chars/folk/file';
import type { Humanoid } from '../chars/humanoid';
import { buildArm } from './arms';
import { planReload, reloadLength } from './hands-logic';
import { Viewmodel } from './viewmodel';

const guns = ['revolvers', 'lever', 'coachgun', 'buffalo', 'crank'] as const;
let file: FolkFile;
beforeAll(async () => {
  const b = readFileSync('public/people/drifter-h.bin');
  const packed = await unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  file = { ...packed, color: new THREE.Texture() } as FolkFile;
});

describe('the hands at the eye', () => {
  it('uses the packed skin and returns just the moving fingers to rest after firing', () => {
    for (const side of [-1, 1]) {
      const arm = buildArm(file, 0xc7ab7a, 0x644433, 'revolvers', 'grip', side);
      const pos = arm.geometry.getAttribute('position');
      const start = pos.array.slice();
      expect(arm.geometry.getAttribute('uv').count).toBe(pos.count);
      expect(arm.geometry.index!.count / 3).toBeGreaterThan(300);
      arm.trigger(1);
      const moved = Array.from(pos.array).filter((n, i) => n !== start[i]);
      expect(moved.length).toBeGreaterThan(15);
      expect(moved.length).toBeLessThan(start.length / 4);
      arm.trigger(0);
      expect(pos.array).toEqual(start);
    }
  });

  it.each(guns)('%s stays clear of the sight and within budget through both reload hands', (cls) => {
    for (const body of [{ file } as unknown as Humanoid, undefined]) {
      const camera = new THREE.PerspectiveCamera(68, 402 / 874, 0.01, 100);
      const vm = new Viewmodel(camera, 0xc7ab7a, 0x644433, body);
      vm.set(cls, 7);
      const opts = { on: true, ads: 0, speed: 0, lookX: 0, lookY: 0, sprint: false, air: false,
        aspect: camera.aspect, tanY: Math.tan(camera.fov * Math.PI / 360) };
      const ray = new THREE.Raycaster();
      const fed = new Set<THREE.Object3D>();
      const inspect = () => {
        camera.updateMatrixWorld(true);
        ray.setFromCamera(new THREE.Vector2(), camera);
        let tris = 0, arms = 0, draws = 0;
        vm.root.traverseVisible(node => {
          if (!(node instanceof THREE.Mesh)) return;
          if (!['grip', 'support', 'crank', 'feed', 'sleeve'].includes(node.name)) return;
          draws++;
          if (node.name !== 'sleeve') arms++;
          if (node.name === 'feed') fed.add(node);
          tris += node.geometry.index.count / 3;
          expect(node.layers.mask).toBe(1);
          expect(ray.intersectObject(node, false)).toHaveLength(0);
        });
        expect(tris).toBeLessThan(7000);
        expect(arms).toBeGreaterThan(0);
        expect(arms).toBeLessThanOrEqual(2);
        expect(draws).toBeLessThanOrEqual(4);
      };
      for (let i = 0; i < 48; i++) vm.update(1 / 60, opts);
      for (const ads of [0, 1]) {
        vm.update(1 / 60, { ...opts, ads });
        inspect();
        vm.fire(1.17, !!ads);
        for (let i = 0; i < 22; i++) {
          if (cls === 'crank') vm.turn(i * 0.4);
          vm.update(1 / 60, { ...opts, ads });
          inspect();
        }
      }
      const n = cls === 'revolvers' ? 12 : cls === 'coachgun' ? 2 : cls === 'lever' ? 10 : cls === 'crank' ? 48 : 1;
      const plan = planReload(cls, n, n, 2.4, cls === 'crank' ? n : undefined);
      vm.reload(plan);
      for (let t = 0; t < reloadLength(plan) + 0.1; t += 1 / 60) {
        vm.update(1 / 60, opts);
        inspect();
      }
      expect(fed.size).toBe(cls === 'revolvers' ? 2 : 1);
      // put away they are out of sight, kept for the next draw, and made again only for another gun
      const sleeve = vm.root.getObjectByName('sleeve');
      vm.set(null);
      vm.update(1 / 60, opts);
      expect(vm.root.visible).toBe(false);
      vm.set(cls, 7);
      expect(vm.root.getObjectByName('sleeve')).toBe(sleeve);
      vm.set(cls, 0);
      expect(vm.root.getObjectByName('sleeve')).not.toBe(sleeve);
    }
  });
});
