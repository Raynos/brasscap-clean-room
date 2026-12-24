// The first talk in the game, on the bench at the Halt: the lens has both of them with nothing in front (a porch post
// stood between them, and a lamp filled the middle), and after it looks down the way to the lift, not out of the wall.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { LONG_DROP } from '../../world/place-data';
import { OnTheBench } from './bench';

describe.skipIf(!hasBake())('on the bench', () => {
  it('shows both of them, and then the way', async () => {
    await RAPIER.init();
    const w = await headlessWorld();
    const pos = new THREE.Vector3();
    const anim: any = { stopAll() {}, isPlaying: () => true, play() {}, stop() {}, seat: null };
    const him: any = { pos: new THREE.Vector3(), place: 'x', dist: 1, anim, homeYaw: 0, moveTo(x: number, y: number, z: number) { this.pos.set(x, y, z); } };
    const panels = { isOpen: false };
    const g: any = {
      physics: w.physics, state: { dead: false }, cam: { yaw: 0, pitch: 0 }, rpg: { panels },
      player: { pos, mode: 'move', anim, teleport: vi.fn((x: number, y: number, z: number) => pos.set(x, y, z)) },
    };
    w.physics.ensureTerrain({ x: 264, y: 22, z: 206 });
    const b = OnTheBench.sit(g, him)!;
    const eye = () => new THREE.Vector3(pos.x - Math.sin(g.cam.yaw) * 4.6, pos.y + 1.9, pos.z - Math.cos(g.cam.yaw) * 4.6);
    const head = (p: THREE.Vector3) => p.clone().setY(p.y + 1.15);
    console.log('looks', g.cam.yaw, eye().toArray(), pos.toArray(), him.pos.toArray());
    for (const p of [pos, him.pos]) expect(w.physics.lineOfSight(eye(), head(p).lerp(eye(), 0.08))).toBe(true);
    panels.isOpen = true;
    b.update();
    panels.isOpen = false;
    b.update();
    console.log('then', g.cam.yaw, eye().toArray());
    expect(w.physics.lineOfSight(eye(), head(pos).lerp(eye(), 0.08))).toBe(true);
    // (toward the corner of the house the way goes round, on the lift's side)
    const to = Math.atan2(LONG_DROP.x - pos.x, LONG_DROP.z - pos.z);
    expect(Math.cos(g.cam.yaw - to)).toBeGreaterThan(0.2);
  }, 900_000);
});
