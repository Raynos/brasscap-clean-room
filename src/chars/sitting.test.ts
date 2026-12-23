import { readFileSync } from 'node:fs';
import { Group, Matrix4, Vector3 } from 'three';
import { floats, unpack, view } from './folk/file';
import { expect, it } from 'vitest';
import { HumanAnim } from './humanAnim';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';
import { stowOnBack } from './weapons';
import { COACH_POSES } from './sitting';

const sizes = [.92, 1, 1.08, 1, 1.06, .96, 1, 1, .86];

it('lays the slung gun across the lap and returns it to the back on standing', () => {
  const h = buildHumanoid(lookFor('drifter'), 1), a = new HumanAnim(h);
  stowOnBack(h, 'lever');
  const start = h.sockets.back.position.clone();
  a.play('sit_asleep', { fadeIn: 0 });
  a.update(0);
  const tip = h.root.worldToLocal(h.stowed!.mesh.localToWorld(h.stowed!.tip.clone()));
  expect(tip.z).toBeGreaterThan(.22);
  expect(tip.x).toBeGreaterThan(.35);
  a.stop('sit_asleep');
  for (let i = 0; i < 24; i++) a.update(1/60);
  expect(h.sockets.back.position.distanceTo(start)).toBeLessThan(1e-6);
});

it('keeps the courier’s baked coat out of the coach bench at each detail level', async () => {
  const h = buildHumanoid(lookFor('drifter'), 1);
  const a = new HumanAnim(h);
  h.root.scale.setScalar(1);
  a.loose = 1;
  a.seat = { y: .46, z: 0 };
  a.play('sit');
  a.update(0);
  h.root.updateMatrixWorld(true);
  const sk = h.rig.skeleton;
  const transforms = sk.bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i]));
  for (const level of ['near.wear', 'mid.wear', 'far.all']) {
    const raw = readFileSync('public/people/drifter-h' + (level === 'near.wear' ? '.near' : '') + '.bin');
    const { info, data } = await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    const g = info.pieces[level], attrs = g.attributes;
    const positions = floats(data, attrs.position), bones = view(data, attrs.skinIndex), weights = floats(data, attrs.skinWeight);
    const rest = new Vector3(), posed = new Vector3(), scratch = new Vector3();
    let closest = Infinity;
    for (let i = 0; i < g.points; i++) {
      rest.fromArray(positions, i * attrs.position.size);
      posed.set(0,0,0);
      let panel = false;
      for (let j = 4*i; j < 4*i + 4; j++) {
        if (bones[j] >= B.coatB && bones[j] <= B.tailR2 && weights[j] > .01) panel = true;
        if (weights[j]) posed.addScaledVector(scratch.copy(rest).applyMatrix4(transforms[bones[j]]), weights[j]);
      }
      if (panel && posed.y < .46) closest = Math.min(closest, posed.z);
    }
    if (process.env.MOTION) console.log('nearest hem', level, closest);
    expect(closest, level).toBeGreaterThan(.28);
    expect(Number.isFinite(closest)).toBe(true);
  }
});

it('sits nine different silhouettes on the moving coach, with wrists held through cuts', () => {
  const silhouettes = new Set<string>();
  for (const [index, name] of COACH_POSES.entries()) {
    const car = new Group();
    const h = buildHumanoid(lookFor('townsman_b'), 17);
    car.add(h.root);
    const side = index < 5 ? -1 : 1;
    const z = index < 5 ? index - 2 : 7.5 - index;
    h.root.position.set(side * 1.04, 1.2, z);
    h.root.rotation.y = -side * Math.PI / 2;
    h.root.scale.setScalar(sizes[index]);
    const a = new HumanAnim(h);
    a.seat = { y: .46, z: 0 };
    a.play(name, { exclusive: false, fadeIn: 0 });
    const point = new Vector3();
    a.hold('R', point, 'wrist');
    a.hold('L', point, 'wrist');
    const b = h.rig.bones;
    const pos = (id: number) => b[id].getWorldPosition(new Vector3());
    let worst = 0;
    const local = (id: number) => car.worldToLocal(pos(id));
    a.after = () => {
      for (const wrist of [B.handL, B.handR]) worst = Math.max(worst, pos(wrist).distanceTo(point));
    };
    for (let j = 0; j < 121; j++) {
      car.position.set(170 + j/5, 10 + j/20, 50);
      car.rotation.y = .9 + j/30;
      car.localToWorld(point.set(side * .69, 1.915, z));
      a.update(j ? 1/30 : 0);
      expect(local(B.hips).y).toBeCloseTo(1.66 + .127 * sizes[index], 4);
      for (const foot of [B.footL, B.footR]) expect(local(foot).y).toBeCloseTo(1.2 + .07 * sizes[index], 4);
    }
    const head = h.root.worldToLocal(pos(B.head));
    silhouettes.add(head.toArray().map(x => x.toFixed(2)).join());
    if (process.env.MOTION) console.log(name, worst, head.toArray());
    expect.soft(worst, name).toBeLessThan(.012);
    a.hold('L', null);
    a.hold('R', null);
    a.update(0);
    expect(pos(B.handR).distanceTo(point)).toBeGreaterThan(.03);
  }
  expect(silhouettes.size).toBe(9);
});

it.each(['drifter', 'townswoman_a', 'mags'])('keeps the skinned %s hem past the front edge', look => {
  const h = buildHumanoid(lookFor(look), 1);
  const a = new HumanAnim(h);
  h.root.scale.setScalar(1);
  a.seat = { y: .46, z: 0 };
  a.play('sit');
  a.update(0);
  h.root.updateMatrixWorld(true);
  h.rig.skeleton.update();
  const { position, skinIndex, skinWeight } = h.mesh.geometry.attributes;
  const v = new Vector3();
  let below = 0;
  for (let i = 0; i < position.count; i++) {
    for (let j = 0; j < 4; j++) {
      const bone = skinIndex.getComponent(i, j);
      if (bone < B.coatB || bone > B.tailR2 || skinWeight.getComponent(i, j) < .01) continue;
      h.mesh.getVertexPosition(i, v);
      if (v.y < .46) {
        expect(v.z).toBeGreaterThan(.29);
        below++;
      }
      break;
    }
  }
  expect(below).toBeGreaterThan(10);
});

it.each([['sit', .47], ['sit_cards', .4725], ['sit_stool', .74], ['sit_lean', .46]] as const)(
  '%s meets the seat, floor or foot rail, and keeps a palm on a live mark', (name, y) => {
    const h = buildHumanoid(lookFor('drifter'), 1);
    h.root.rotation.y = 1.3;
    h.root.scale.setScalar(.96);
    const a = new HumanAnim(h);
    a.loose = 1;
    a.seat = { y, z: .03 };
    a.play(name, { fadeIn: 0 });
    const target = new Vector3();
    a.hold('L', target);
    for (let j = 0; j < 100; j++) {
      h.root.localToWorld(target.set(.22, y/.96 + .35, .42 + .03 * Math.sin(j/30)));
      a.update(j ? 1/30 : 0);
      const b = h.rig.bones;
      expect(b[B.hips].getWorldPosition(new Vector3()).y).toBeCloseTo(y + .127 * .96, 4);
      expect(h.sockets.handL.getWorldPosition(new Vector3()).distanceTo(target)).toBeLessThan(.01);
      const floor = name === 'sit_stool' ? y * .34 : 0;
      for (const id of [B.footL, B.footR]) expect(b[id].localToWorld(new Vector3(0,-.07,0)).y).toBeCloseTo(floor, 3);
      for (const id of [B.tailL2, B.tailR2]) {
        const hinge = h.root.worldToLocal(b[id].getWorldPosition(new Vector3()));
        const hem = h.root.worldToLocal(b[id].localToWorld(new Vector3(0,-.32,0)));
        if (name === 'sit_stool') {
          expect(hinge.z).toBeLessThan(-.185);
          expect(Math.abs(hinge.z - hem.z)).toBeLessThan(.01);
          continue;
        }
        expect(hinge.z).toBeGreaterThan(.31);
        expect(hinge.y).toBeGreaterThan(y/.96);
        expect(hem.z).toBeGreaterThan(.34);
        expect(hem.y).toBeLessThan(y/.96);
      }
    }
  });
