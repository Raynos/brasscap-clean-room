import './mobs/wild-all';
import { PerspectiveCamera, Raycaster, Sphere, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { arena } from './arena.node';
import type { CreatureBody } from './mobs/body';
import type { Shot } from './director-logic';
import { ThunderView } from './thunder-view';

it('swings away from the blocked shoulder and releases the side on the dive', async () => {
  const a = await arena({ level: 20 });
  const m = a.foe('boss_old_thunder', 0, 4);
  m.burrow(false);
  a.physics.addBox(new Vector3(4, 2, -3), new Vector3(1, 2, 2));
  a.physics.step();
  const view = new ThunderView();
  const shot: Shot = { rank: 'boss', arm: 8.9, lift: 1.3 };
  view.frame(a.game, m, 4, shot);
  expect(shot.round).toBeLessThan(0);
  expect(shot.arm).toBeGreaterThan(8.9);
  m.burrow(true);
  view.frame(a.game, m, 4, shot);
  expect(shot.round).toBeUndefined();
  expect(m.body.materials[0]!.uniforms.uThunderChest!.value.w).toBe(0);
  m.body.dispose();
  a.physics.world.free();
});

// Measure the whole 1.4 s wind-up and 1 s recovery, including the instant
// the head folds down. Hold the feet still so knockback cannot rescue the
// framing. Count every triangle between the chest and the eye, including
// back faces. Credit only the fully clear core of the mask, never its fringe.
it.each([
  [3.5, -0.12, 30],
  [4.85, -0.14, 30],
  [5.5, 0.46, 60],
])('keeps the drifter visible from boots to hat through the slam at %s m, pitch %s, %s Hz', async (distance, pitch, hz) => {
  const a = await arena({ level: 20, floor: 251 });
  const { FightCam } = await import('./fightcam');
  const fight = new FightCam(a.game);
  const lens: PerspectiveCamera = a.g.gfx.camera;
  const m = a.foe('boss_old_thunder', 0, distance);
  a.g.rpg = null;
  a.g.fightCam = fight;
  a.cam.pitch = pitch;
  m.burrow(false);
  m.setState('surface');
  m.body.root.position.copy(m.pos);
  m.body.root.rotation.y = Math.PI;
  m.wpos.copy(m.pos);
  const { mesh } = (m.body as CreatureBody).c;
  // A fixed bound enclosing every pose, including the buried one.
  mesh.boundingSphere = new Sphere(new Vector3(), 8);
  const ray = new Raycaster();
  // The same chest point as Lens.update, halfway from hips to head.
  const human = a.player.human;
  const chest = human.rig.bones[0]!.getWorldPosition(new Vector3()).lerp(human.sockets.head.getWorldPosition(new Vector3()), 0.5);
  const skin = mesh.geometry.attributes.skinIndex!;
  const last = m.body.materials[0]!.uniforms.uLastCoil!;
  const target = m.body.materials[0]!.uniforms.uThunderChest!.value;
  const drawn = new Vector3();
  let opaque = 0;
  const clear = () => {
    ray.ray.origin.copy(lens.position);
    const depth = ray.ray.direction.copy(chest).sub(lens.position).length();
    ray.far = depth - 0.2; // front of the coat
    ray.ray.direction.normalize();
    const hits = ray.intersectObject(mesh, false);
    if (hits.length) opaque++;
    return hits.every(hit => skin.getX(hit.face!.a) < last.value && hit.distance + 0.32 < depth);
  };
  const dt = 1 / hz, frames = Math.round(2.4 * hz);
  let good = 0, covered = 0, shortest = Infinity;
  for (let i = -hz; i < frames; i++) {
    if (i === 0) m.body.attack({ kind: 'aoe', anim: 'slam', windup: 1.4, recover: 1, radius: 6, mult: 1.45, at: 'self', knockback: 9, armored: true });
    a.g.time += dt;
    m.body.update(dt, distance);
    m.body.root.updateMatrixWorld(true);
    fight.update(dt);
    a.cam.update(dt, a.player);
    lens.updateMatrixWorld(true);
    if (i < 0) continue;
    expect(target.w).toBe(1);
    expect(drawn.copy(target).distanceTo(chest)).toBeLessThan(0.001);
    if ((i + 1) * dt < 1.4) expect(last.value).toBeLessThan(11);
    const hat = a.player.pos.clone();
    hat.y += 1.8 * a.player.human.root.scale.y;
    hat.project(lens);
    const foot = a.player.pos.clone().project(lens);
    const height = (hat.y - foot.y) / 2;
    shortest = Math.min(shortest, height);
    const inside = [hat, foot].every(v => Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) < 1);
    if (!clear()) covered++;
    else if (inside && height >= 0.1) good++;
  }
  const report = { distance, hz, frames, good, opaque, covered, shortest };
  if (process.env.QUEEN) console.log(report);
  expect(fight.foe).toBe(m);
  expect(good / frames, JSON.stringify(report)).toBeGreaterThanOrEqual(0.9);
  // (his skull comes down between them as he lands: the cut takes it out of the drifter's outline, and no more than that)
  expect(covered / hz, 'seconds hidden').toBeLessThanOrEqual(0.06);
  m.setAggro(false);
  fight.update(dt);
  expect(target.w).toBe(0);
  m.body.attack({ kind: 'melee', anim: 'bite', windup: 0.85, recover: 0.8, reach: 6, arc: 70, mult: 1.15 });
  for (let i = 0; i < 1.65 * hz; i++) {
    m.body.update(dt, distance);
    expect(last.value).toBeLessThan(11);
  }
  m.body.dispose();
  a.physics.world.free();
}, 120_000);
