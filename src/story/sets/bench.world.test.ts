// The first talk in the game, on the bench at the Halt: the lens has both of them with nothing in front (a porch post
// stood between them, and a lamp filled the middle), and after it looks down the way to the lift, not out of the wall.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { LONG_DROP } from '../../world/place-data';
import { nearestTrackS, trackFrame } from '../../world/rail';
import { seatedLens } from '../../game/rpg/logic';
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
    for (const p of [pos, him.pos]) expect(w.physics.lineOfSight(eye(), head(p).lerp(eye(), 0.08))).toBe(true);
    // the talk's own lens, from wherever the drifter stands to it: his face and both shoulders, nobody's back, no post
    const yaw = trackFrame(nearestTrackS(264, 206)).yaw + Math.PI / 2;
    const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
    const seen: string[] = [];
    for (const [ahead, side] of [[0, 0.84], [0, -0.84], [1.2, 0.1], [1.2, -0.1], [0.9, 0.9], [0.9, -0.9], [-1.2, 0.6], [-1.2, -0.6], [2, 0]] as const) {
      const me = { x: him.pos.x + fx * ahead + fz * side, z: him.pos.z + fz * ahead - fx * side };
      const l = seatedLens(him.pos, yaw, me, (a, z) => w.physics.lineOfSight(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(z.x, z.y, z.z)));
      const from = new THREE.Vector3(l.x, l.y, l.z);
      expect(Math.hypot(l.x - him.pos.x, l.z - him.pos.z), 'he is never so near that he steps out of it').toBeGreaterThan(1.4);
      const off = Math.atan2(him.pos.x - l.x, him.pos.z - l.z);
      for (const w2 of [-0.45, -0.24, 0, 0.24, 0.45]) for (const up of [0.95, 1.2]) {
        const at = new THREE.Vector3(him.pos.x + Math.cos(off) * w2, him.pos.y + up, him.pos.z - Math.sin(off) * w2);
        if (!w.physics.lineOfSight(from, at.lerp(from, 0.12))) seen.push(`${ahead},${side}: ${w2} at ${up}`);
      }
      // (the drifter well to one side of his face)
      const mine = Math.atan2(me.x - l.x, me.z - l.z) - off;
      expect(Math.abs(Math.atan2(Math.sin(mine), Math.cos(mine))), `${ahead},${side}`).toBeGreaterThan(ahead < 0 ? 0.03 : 0.3);
    }
    expect(seen).toEqual([]);
    panels.isOpen = true;
    b.update();
    panels.isOpen = false;
    b.update();
    expect(w.physics.lineOfSight(eye(), head(pos).lerp(eye(), 0.08))).toBe(true);
    // (toward the corner of the house the way goes round, on the lift's side)
    const to = Math.atan2(LONG_DROP.x - pos.x, LONG_DROP.z - pos.z);
    expect(Math.cos(g.cam.yaw - to)).toBeGreaterThan(0.2);
  }, 900_000);
});
