// From where each contest starts, in the world as it is built: what is to be done first is in plain sight, and nothing
// that was there before stands in what is set up for it. Needs the bake; skipped without it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { RAPIER } from '../../physics/physics';
import { hasBake, headlessWorld, type HeadlessWorld } from '../../world/headless.node';
import { ACTIVITIES, aimOf, postOf, type ActivityDef } from '../data/activities';
import { boothWall, standFor } from './stands';

describe.skipIf(!hasBake())('the start of a contest', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await RAPIER.init();
    w = await headlessWorld();
  }, 900_000);

  const eye = new THREE.Vector3();
  const at = new THREE.Vector3();
  const sees = (a: { x: number; z: number; y?: number }, b: { x: number; z: number; y?: number }, high: number): boolean =>
    w.physics.lineOfSight(eye.set(a.x, (a.y ?? w.heightAt(a.x, a.z)) + 1.9, a.z), at.set(b.x, (b.y ?? w.heightAt(b.x, b.z)) + high, b.z));
  const onGround = (a: ActivityDef) => !a.onHalt && a.needs !== 'carts' && a.needs !== 'zipline';

  it('shows the first gate, every tin, bottle and keg', () => {
    const bad: string[] = [];
    for (const a of ACTIVITIES.filter(onGround)) {
      if (a.checkpoints) {
        const [first] = a.checkpoints;
        if (!sees(a.start, first!, 3)) bad.push(`${a.id}: gate 1 is hidden`);
        if (!a.needs && Math.hypot(first!.x - a.start.x, first!.z - a.start.z) > 40) bad.push(`${a.id}: gate 1 is too far`);
        // and each from the one before
        a.checkpoints.slice(1).forEach((c, i) => {
          if (!a.needs && !sees(a.checkpoints![i]!, c, 3)) bad.push(`${a.id}: gate ${i + 2} is hidden from gate ${i + 1}`);
        });
      }
      if (a.kind === 'gallery' || a.kind === 'bottles' || a.kind === 'dynamite')
        for (const t of a.targets!) if (!sees(a.start, t, Math.max(0.6, t.h))) bad.push(`${a.id}: the target at (${t.x}, ${t.z}) is hidden`);
    }
    expect(bad).toEqual([]);
  });

  it('has room for what is set up there, and for who looks on', () => {
    const bad = new Set<string>();
    const free = (what: string, x: number, z: number, r: number) => {
      const y = w.heightAt(x, z);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        if (w.physics.raycast(eye.set(x, y + 1, z), at.set(Math.cos(a), 0, Math.sin(a)), r)) bad.add(`${what} at (${x.toFixed(0)}, ${z.toFixed(0)})`);
      }
    };
    for (const a of ACTIVITIES) {
      for (const o of a.onlookers ?? []) free(`${a.id}: ${o.look}`, o.x, o.z, 0.6);
      if (a.kind !== 'gallery') continue;
      const b = boothWall(a);
      for (let s = -b.half; s <= b.half; s += 0.5) free(`${a.id}: the wall`, b.x + Math.cos(b.yaw) * s, b.z - Math.sin(b.yaw) * s, 0.4);
    }
    // (nothing hangs in the air or stands in the ground: every pole's foot is where the land is)
    for (const a of ACTIVITIES.filter((d) => d.kind === 'course' && onGround(d))) {
      const g = standFor(a, w.heightAt)!;
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const up = p.getY(i) - w.heightAt(p.getX(i), p.getZ(i));
        if (up < -1.2 || up > 7) bad.add(`${a.id}: ${up.toFixed(1)} m off the ground at (${p.getX(i).toFixed(0)}, ${p.getZ(i).toFixed(0)})`);
      }
    }
    expect([...bad]).toEqual([]);
  });

  it('has its lantern to one side, never between the lens and the drifter, and in reach of the start', () => {
    const bad: string[] = [];
    for (const a of ACTIVITIES) {
      const post = postOf(a);
      const [px, pz] = [post.x - a.start.x, post.z - a.start.z];
      if (Math.hypot(px, pz) > 2.4) bad.push(`${a.id}: the prompt does not reach the start`);
      for (const yaw of [aimOf(a), a.start.yaw]) {
        // the line back to the lens, 6 m of it
        const back = Math.max(0, Math.min(6, -(px * Math.sin(yaw) + pz * Math.cos(yaw))));
        const off = Math.hypot(px + Math.sin(yaw) * back, pz + Math.cos(yaw) * back);
        if (off < 1.5) bad.push(`${a.id}: the post is ${off.toFixed(1)} m from the line to the lens`);
      }
      // it stands on the same floor as the drifter does, with nothing between them
      const y = a.start.y ?? w.heightAt(a.start.x, a.start.z);
      const l = Math.hypot(px, pz);
      w.physics.streamTerrain(at.set(a.start.x, y, a.start.z), true, 40);
      w.physics.step();
      if (w.physics.raycast(eye.set(a.start.x, y + 0.9, a.start.z), at.set(px / l, 0, pz / l), l + 0.3)) bad.push(`${a.id}: something is between the start and the post`);
      const floor = w.physics.groundY(post.x, y + 1.5, post.z, 6);
      if (!(Math.abs(floor - y) <= 0.7)) bad.push(`${a.id}: the post stands ${(floor - y).toFixed(1)} m off the start's floor`);
      if (process.env.SAY) process.stderr.write(`POST ${a.id} ${post.x.toFixed(1)},${post.z.toFixed(1)} floor ${floor.toFixed(2)} start ${y.toFixed(2)}\n`);
    }
    expect(bad).toEqual([]);
  });

  it('is cheap: each stand is one shape of a few thousand triangles', () => {
    for (const a of ACTIVITIES) {
      const g = standFor(a, w.heightAt);
      if (g) expect(g.index!.count / 3, a.id).toBeLessThan(3500);
    }
  });
});
