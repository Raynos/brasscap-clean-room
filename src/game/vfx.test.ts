import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Physics, RayHit } from '../physics/physics';
import { RIVER_Y } from '../world/layout';
import { Vfx } from './vfx';
import { strikeSurface } from './vfx-surface';

const at = new THREE.Vector3(0, 1, 0);
const up = new THREE.Vector3(0, 1, 0);
const along = new THREE.Vector3(1, 0, 0);

function stage() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1, 5);
  const fx = new Vfx(scene);
  const step = (dt: number) => fx.update(dt, camera, 874);
  step(0);
  const mesh = scene.children.find(o => o instanceof THREE.Mesh) as THREE.Mesh;
  const count = () => mesh.visible ? mesh.geometry.drawRange.count / 3 : 0;
  return { scene, fx, camera, step, count, mesh };
}

describe('bullet strikes', () => {
  it('reads collider tags first, then water, ground slope and moving bodies', () => {
    const ph = { userData: new Map(), terrainHandles: new Set([1]) } as Physics;
    const hit = { collider: { handle: 1, parent: () => null }, normal: up.clone(), point: new THREE.Vector3() } as unknown as RayHit;
    expect(strikeSurface(ph, hit)).toBe('water');
    hit.point.y = RIVER_Y + 1;
    expect(strikeSurface(ph, hit)).toBe('dirt');
    hit.normal.copy(along);
    expect(strikeSurface(ph, hit)).toBe('rock');
    ph.terrainHandles.clear();
    expect(strikeSurface(ph, hit)).toBe('wood');
    hit.collider = { handle: 2, parent: () => ({}) } as unknown as RayHit['collider'];
    expect(strikeSurface(ph, hit)).toBe('metal');
    ph.userData.set(2, 'wood');
    expect(strikeSurface(ph, hit)).toBe('wood');
  });
  it.each(['rock', 'wood', 'metal', 'water', 'dirt'] as const)('clears %s fragments and reserves pocks for rock and wood', kind => {
    const { fx, step, count, scene } = stage();
    fx.impact(at, up, kind);
    step(0.04);
    expect(count()).toBeGreaterThan(10);
    expect(scene.children.length).toBe(2);
    step(2);
    expect(count()).toBe(kind === 'wood' || kind === 'rock' ? 8 : 0);
    step(13);
    expect(count()).toBe(0);
  });
  it('splits the coach gun flash and reuses the vertex storage', () => {
    const { fx, step, count, mesh } = stage();
    const pos = mesh.geometry.attributes.position.array;
    fx.muzzle(at, along, 1, true, 'lever');
    step(0.02);
    const rifle = count();
    step(2);
    fx.muzzle(at, along, 1.6, true, 'coachgun');
    step(0.02);
    expect(count()).toBeGreaterThan(rifle);
    expect(mesh.geometry.attributes.position.array).toBe(pos);
  });
});
