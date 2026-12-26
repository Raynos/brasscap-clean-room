import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WEAPONS } from '../game/data/weapons';
import { buildWeapon } from './weapons';
import { MeshBuilder } from './build';
import { addFittings } from './fittings';
import { navy } from './iron';

describe('the three finishes on the Navy', () => {
  it.each(['a', 'b', 'c'] as const)('keeps the bore, origin and budget with every fit on %s', style => {
    const m = new MeshBuilder();
    expect(navy(m, 0xc9973a, style).tip).toBe(0.28);
    const bare = m.idx.length / 3;
    addFittings(m, 'revolvers', 7);
    const g = m.geometry();
    expect(g.boundingBox!.max.z).toBeCloseTo(0.28, 5);
    expect(g.boundingBox!.min.y).toBeLessThan(-0.09);
    expect(g.index!.count / 3).toBeLessThanOrEqual(2500);
    expect(g.index!.count / 3).toBeGreaterThan(bare);
    expect(m.pos.every(Number.isFinite)).toBe(true);
    g.dispose();
  });
});

it('uses one draw at either distance for every item, without moving a socket', () => {
  const camera = new THREE.PerspectiveCamera();
  const scene = new THREE.Scene();
  const renderer = {} as THREE.WebGLRenderer;
  const group = new THREE.Group();
  const classes = new Map<string, Set<string>>();
  for (const w of WEAPONS) {
    const ref = buildWeapon(w.cls);
    const gun = buildWeapon(w.cls, undefined, 7, w);
    const { mesh, near, far } = gun;
    expect(gun.tip).toEqual(ref.tip);
    expect(gun.base).toEqual(ref.base);
    expect(gun.support).toEqual(ref.support);
    expect(gun.twoHanded).toBe(ref.twoHanded);
    expect(gun.ranged).toBe(ref.ranged);
    expect(mesh.children).toHaveLength(0);
    expect(near).toBeLessThanOrEqual(2500);
    expect(far).toBeLessThan(200);
    expect(far).toBeGreaterThan(0);
    const g = mesh.geometry;
    expect(g.index!.count).toBe(3 * (near! + far!));
    expect(g.getAttribute('position').array.every(Number.isFinite)).toBe(true);
    for (const d of [2, 12, 4]) {
      camera.position.z = d;
      camera.updateMatrixWorld(true);
      mesh.onBeforeRender(renderer, scene, camera, g, mesh.material as THREE.Material, group);
      expect(g.drawRange).toEqual({ start: d > 10 ? near! * 3 : 0, count: 3 * (d > 10 ? far! : near!) });
    }
    const seen = classes.get(w.cls) ?? new Set<string>();
    const colors = g.getAttribute('color').array;
    seen.add([near, Array.from(colors).reduce((sum, c) => sum + c, 0)].join('/'));
    classes.set(w.cls, seen);
    ref.mesh.geometry.dispose();
    g.dispose();
  }
  expect(classes.size).toBe(12);
  for (const [cls, variants] of classes) expect(variants.size, cls).toBeGreaterThanOrEqual(3);
});

it('reserves the music and the silver point for their named weapons', () => {
  for (const id of ['rev_psalm_and_verse', 'pick_silvertooth']) {
    const item = WEAPONS.find(w => w.id === id)!;
    const ordinary = buildWeapon(item.cls, undefined, 0, { ...item, id: 'ordinary' });
    const named = buildWeapon(item.cls, undefined, 0, item);
    const colors = (mesh: THREE.Mesh) => Array.from(mesh.geometry.getAttribute('color').array);
    expect(colors(named.mesh)).not.toEqual(colors(ordinary.mesh));
    ordinary.mesh.geometry.dispose();
    named.mesh.geometry.dispose();
  }
});
