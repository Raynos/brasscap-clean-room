import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Physics, RayHit } from '../physics/physics';
import { atmo } from '../render/atmosphere';
import { lights } from '../render/lit';
import { SHAFTS } from '../world/mines';
import { stackSparks, steamJet } from '../world/props/rolling-exhaust';
import { RIVER_Y } from '../world/layout';
import { Trail, Vfx } from './vfx';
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

describe('the Queen’s wake', () => {
  it('throws the available spray outside the trestle crossing without moving the jaw drip', () => {
    const { fx } = stage();
    const centre = new THREE.Vector3(342, 8.2, 160);
    fx.queenWake(at, true, 0.4, up, { centre, radius: 3.057 });
    const drops = fx['ps'].filter(p => p.shape === 'drop' && p.life > 0);
    expect(drops).toHaveLength(5);
    expect(drops.filter(p => p.y === up.y)).toHaveLength(1);
    for (const p of drops.filter(p => p.y !== up.y)) {
      const x = p.x - centre.x, z = p.z - centre.z;
      expect(Math.hypot(x, z)).toBeGreaterThan(3.057);
      expect(x * p.vx + z * p.vz).toBeGreaterThan(0);
      expect(p.vy).toBeGreaterThan(0);
    }
  });
  it('raises foam at the water crossing and resets the slot for a flat ripple', () => {
    const { fx, mesh, scene, step } = stage();
    const centre = new THREE.Vector3(4, 1, -2);
    fx.queenWake(at, true, 1, undefined, { centre, radius: 1 });
    centre.set(100, 100, 100); // The caller reuses its crossing point.
    step(0.07);
    expect(fx['rings'].filter(r => r.live)).toHaveLength(1);
    expect(fx['ps'].filter(p => p.shape === 'drop' && p.life > 0)).toHaveLength(11);
    expect(scene.children).toHaveLength(2);
    const p = mesh.geometry.getAttribute('position');
    const c = mesh.geometry.getAttribute('color');
    const crest = () => {
      let high = 0;
      for (let j = mesh.geometry.drawRange.count - 96 * 3; j < mesh.geometry.drawRange.count; j++) {
        if (c.getX(j) < 1) continue;
        expect(Math.hypot(p.getX(j)-4, p.getZ(j)+2)).toBeLessThan(3.6);
        high = Math.max(high,p.getY(j));
      }
      return high;
    };
    expect(crest()).toBeGreaterThan(1.45);
    step(0.32);
    expect(crest()).toBeLessThan(1.15);
    step(0.45);
    fx.ring(at, 0.3, 0.9);
    step(0.02);
    expect(fx['rings'][0].lift).toBe(0);
    expect(mesh.geometry.drawRange.count).toBe(48 * 3);
  });
  it.each([0.01, 0.58, 1])('takes one wet drop from the same budget at strength %s', k => {
    const jaw = new THREE.Vector3(3, 4, 0);
    for (const wet of [true, false]) {
      const { fx } = stage();
      fx.queenWake(at, wet, k, jaw);
      const drops = fx['ps'].filter(p => p.shape === 'drop' && p.life > 0);
      expect(drops).toHaveLength(wet ? Math.ceil(11 * k) : 0);
      const drip = drops.filter(p => p.x === jaw.x && p.y === jaw.y && p.z === jaw.z);
      expect(drip).toHaveLength(wet ? 1 : 0);
      if (wet) expect(drip[0].vy).toBeLessThan(0);
      expect(jaw.toArray()).toEqual([3, 4, 0]);
    }
  });
  it.each([true, false])('shares the batch and leaves no bullet marks (wet = %s)', wet => {
    const { fx, step, scene, count } = stage();
    fx.queenWake(at, wet, 0);
    step(0.01);
    expect(count()).toBe(0);
    for (let i = 0; i < 15; i++) {
      fx.queenWake(at, wet, 1);
      step(0.07);
    }
    expect(count()).toBeGreaterThan(20);
    expect(scene.children.length).toBe(2);
    expect(at.toArray()).toEqual([0, 1, 0]);
    step(2);
    expect(count()).toBe(0);
  });
});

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

describe('blade and body cues', () => {
  it('a maul shows more than a blade: a star square to the eye and a ring on the ground, for under a hundred triangles', () => {
    const { fx, step, count } = stage();
    const most = (act: () => void) => {
      let n = 0;
      act();
      for (let i = 0; i < 20; i++) { step(1 / 60); n = Math.max(n, count()); }
      step(3);
      return n;
    };
    const blade = most(() => fx.hit(at, along, true));
    const maul = most(() => { fx.hit(at, along, true); fx.thump(at, new THREE.Vector3(at.x, 0, at.z)); });
    expect(maul).toBeGreaterThan(blade + 5);
    expect(maul).toBeLessThan(blade + 100);
    expect(fx['rings'].filter((r) => r.live)).toHaveLength(0);
  });

  it('shares the blade batch, narrowing to the tip and expiring after 85 ms', () => {
    const { scene, fx, step, count, mesh } = stage();
    const trail = new Trail(scene);
    trail.on = true;
    trail.update(0.01, at, new THREE.Vector3(1, 1, 0));
    trail.update(0.01, at, new THREE.Vector3(1, 1.1, 0));
    step(0.01);
    expect(scene.children.length).toBe(2);
    expect(count()).toBe(2);
    expect(mesh.geometry.attributes.position.getX(1)).toBeGreaterThan(0.75);
    trail.on = false;
    trail.update(0.086, at, along);
    step(0.086);
    expect(count()).toBe(0);
    fx.hit(at, along);
    step(0.02);
    expect(count()).toBe(1);
    step(1);
    fx.hit(at, along, true, false, true);
    step(0.02);
    expect(count()).toBeGreaterThan(10);
  });
  it('keeps the red diagonal warning opaque through a refresh, white upright and additive', () => {
    const { fx, step, count, mesh } = stage();
    const { position, color } = mesh.geometry.attributes;
    fx.glint(at, 0.44, 0.11, [9, 0.7, 0.35]);
    step(0.07);
    fx.glint(at, 0.44, 0.11, [9, 0.7, 0.35]);
    step(0.01);
    expect(count()).toBe(16);
    expect(color.getW(0)).toBeGreaterThan(0);
    expect(color.getY(0)).toBeLessThan(0.04);
    expect(position.getY(5)).toBeGreaterThan(1.12);
    step(0.11);
    expect(count()).toBe(0);
    fx.glint(at, 0.44, 0.11, [7, 7.4, 8]);
    step(0.04);
    expect(position.getY(5)).toBeCloseTo(1);
    expect(color.getW(0)).toBeLessThan(0);
  });
});

describe('travel and blast', () => {
  it.each([['boot', 0.65], ['dodge', 0.9], ['hoof', 0.8], ['wheel', 0.9]] as const)('throws %s dust back from contact and clears on time', (kind, life) => {
    const { fx, mesh, step, count } = stage();
    fx.dust(at, 1, undefined, along, kind);
    step(0.15);
    expect(count()).toBeGreaterThan(12);
    const pos = mesh.geometry.attributes.position;
    let x = 0;
    for (let i = 0; i < count() * 3; i++) x += pos.getX(i);
    expect(x).toBeLessThan(0);
    step(life - 0.15 + 0.001);
    expect(count()).toBe(0);
  });

  it('lands in the same draw, then gives clean vertices back to a flash', () => {
    const { fx, mesh, scene, step, count } = stage();
    const d = mesh.geometry.getAttribute('dust');
    fx.dust(at, 2);
    step(0.1);
    expect(count()).toBe(10 * 6);
    expect(scene.children).toHaveLength(2);
    expect(d.normalized).toBe(true);
    expect(d.array).toBeInstanceOf(Uint8Array);
    expect(d.getZ(0)).toBeGreaterThan(0);
    const seed = d.getZ(0);
    step(0.05);
    expect(d.getZ(0)).toBe(seed);
    step(0.75);
    expect(count()).toBe(0);
    fx.glint(at, 0.44, 0.11, [9, 0.7, 0.35]);
    step(0.01);
    expect(count()).toBe(8);
    for (let i = 0; i < count() * 3; i++) expect(d.getZ(i)).toBe(0);
  });

  it('limits near coverage, thins across a leg and remembers the deck height', () => {
    const { fx, mesh, step, count } = stage();
    const here = new THREE.Vector3(0, 1, 3);
    let samples = 0;
    fx.dustFeet = out => { samples++; out[0]!.copy(here); return 1; };
    fx.burst(here, { shape: 'dust', n: 2, speed: [0, 0], life: [0.8, 0.8], size: [1, 1], color: [1, 1, 1] });
    step(0.1);
    expect(count()).toBe(12);
    expect(samples).toBe(1);
    const { color, dust, position } = mesh.geometry.attributes;
    expect(color.getW(0)).toBeLessThan(color.getW(1));
    expect(dust.getW(0)).toBeCloseTo(128 / 255);
    expect(dust.getW(2)).toBeGreaterThan(dust.getW(0));
    expect(dust.getW(14)).toBeLessThan(dust.getW(0));
    expect(position.getX(1)).toBeCloseTo(2 * 0.055);
    fx.dustFeet = () => 0;
    step(0);
    expect(color.getW(0)).toBeCloseTo(1);
  });

  it('bounds the buffers, recycles a full pool and shrinks blast smoke to nothing', () => {
    const { fx, scene, step, count, mesh } = stage();
    const points = scene.children.find(o => o instanceof THREE.Points) as THREE.Points;
    for (let i = 0; i < 2; i++) {
      fx.burst(at, { n: 3100, speed: [0,0], life: [0.1,0.1], size: [0.1,0.2], color: [1,1,1] });
      step(0.02);
      expect(points.geometry.drawRange.count).toBe(2600);
      expect(mesh.geometry.attributes.position.count / 3 + points.geometry.drawRange.count * 2).toBeLessThan(12000);
      step(0.11);
    }
    fx.explosion(at);
    step(0.08);
    expect(count()).toBeGreaterThan(90);
    // (what the flat orange card and its chips cost at their most)
    expect(count()).toBeLessThanOrEqual(172);
    expect(points.geometry.drawRange.count).toBe(0);
    step(2.2);
    expect(count()).toBe(0);
  });
});

describe('light and air', () => {
  it('scales both halos with the wick and leaves reflected light invisible', () => {
    const { mesh, step, count } = stage();
    const lamp = lights.add(at, 0xffa550, 5, { flicker: 0.1 });
    try {
      const pos = mesh.geometry.getAttribute('position');
      step(0);
      const radii = [pos.getX(1), pos.getX(25)];
      lamp.haloScale = 1 / 3;
      step(0);
      expect(count()).toBe(16);
      expect(pos.getX(1)).toBeCloseTo(radii[0]! / 3);
      expect(pos.getX(25)).toBeCloseTo(radii[1]! / 3);
      lamp.haloScale = 0;
      step(0);
      expect(count()).toBe(0);
      expect(lamp.intensity).toBe(1);
    } finally {
      lights.remove(lamp);
    }
  });

  it('uses the light position and drops both nested cards as soon as the lamp goes out', () => {
    const { step, count } = stage();
    const lamp = lights.add(at, 0xffa550, 11, { flicker: 0.12 });
    try {
      step(0.02);
      expect(count()).toBe(16);
      lamp.intensity = 0;
      step(0.02);
      expect(count()).toBe(0);
    } finally {
      lights.remove(lamp);
    }
  });

  it('keeps motes at open shafts and grit in the storm', () => {
    const { camera, step, count } = stage();
    const s = SHAFTS[0];
    camera.position.set(s.x, s.stops.at(-1)! - 2, s.z + 3);
    step(0.04);
    expect(count()).toBeGreaterThan(10);
    camera.position.set(0, 1, 5);
    step(0.04);
    expect(count()).toBe(0);
    const prev = atmo.uDust.value;
    try {
      atmo.uDust.value = 1;
      step(0.04);
      expect(count()).toBeGreaterThan(0);
    } finally {
      atmo.uDust.value = prev;
    }
  });

  it('lets glitter, exhaust and falling embers share the same cuts and expire', () => {
    const { fx, step, count, scene } = stage();
    steamJet(fx, at, along);
    stackSparks(fx, at, 0);
    fx.glitter(at, 8);
    step(0.08);
    expect(scene.children.length).toBe(2);
    expect(count()).toBe(4 * 6 + 3 * 2 + 8 * 4);
    step(1.1);
    expect(count()).toBe(0);
  });
});
