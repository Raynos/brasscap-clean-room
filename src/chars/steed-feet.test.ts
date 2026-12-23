// Her hooves plant: while a hoof is down it stays where it landed.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';
import { HumanAnim } from './humanAnim';
import { MareSeat } from './mareSeat';
import { MareHearing } from './mareLife';
import { Steed, STEEDS, STEED } from './steed';
import { riderPost } from '../game/horse-logic';
import { forwardSeat } from './gait';

const GAITS = { walk: 1.9, trot: 4.6, canter: 8.6, gallop: 13 };
/** Pastern bones in hoof order: near fore, off fore, near hind, off hind. */
const PASTERN = [15, 18, 22, 26];

it('draws one skin at each distance within the mare budget', () => {
  const s = new Steed(STEEDS.horse_bay!);
  const lod = s.root.children.find((o) => o instanceof THREE.LOD) as THREE.LOD;
  const camera = new THREE.PerspectiveCamera();
  let bytes = s.rig.skeleton.boneMatrices!.byteLength;
  for (const [i, distance] of [4, 16, 38].entries()) {
    camera.position.z = distance;
    camera.updateMatrixWorld();
    lod.update(camera);
    const visible = lod.children.filter((m) => m.visible);
    expect(visible).toHaveLength(1);
    const mesh = visible[0] as THREE.SkinnedMesh;
    expect(mesh.skeleton).toBe(s.rig.skeleton);
    const g = mesh.geometry;
    expect(g.index!.count / 3).toBeLessThanOrEqual([18000, 6000, 1500][i]);
    bytes += g.index!.array.byteLength;
    for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
  }
  expect(bytes).toBeLessThan(3_000_000);
});

/** Follow the sole, including the effect of rolling the hoof and banking. */
export function slide(speed: number, seconds = 5, hz = 60, turn = 0) {
  const s = new Steed(STEEDS.horse_bay!);
  s.speed = speed;
  s.turn = turn;
  s.stride = 0;
  const p = new THREE.Vector3();
  const land = Array.from({ length: 4 }, () => new THREE.Vector3());
  const last = land.map((p) => p.clone());
  let frame = 0,
    stance = 0,
    under = 0,
    contacts = 0,
    mask = 0;
  for (let i = 0; i < seconds * hz; i++) {
    s.root.rotation.y += turn / hz;
    s.root.translateZ(speed / hz);
    s.update(1 / hz);
    s.root.updateMatrixWorld(true);
    for (let k = 0; k < 4; k++) {
      const bit = 1 << k;
      if (!(s.contacts & bit)) {
        mask &= ~bit;
        continue;
      }
      p.set(0, -0.15, k < 2 ? 0.045 : 0.035).applyMatrix4(s.rig.bones[PASTERN[k]].matrixWorld);
      if (mask & bit) {
        frame = Math.max(frame, p.distanceTo(last[k]));
        stance = Math.max(stance, p.distanceTo(land[k]));
      } else {
        land[k].copy(p);
        contacts++;
        mask |= bit;
      }
      last[k].copy(p);
      under = Math.max(under, Math.abs(p.y));
    }
  }
  return { frame, stance, under, contacts };
}

describe('hoof placement', () => {
  it('retimes swing without jumping ahead or backing up through gait changes', () => {
    const s = new Steed(STEEDS.horse_bay!);
    const feet = PASTERN.map(() => new THREE.Vector3());
    const p = new THREE.Vector3();
    let prior = 0;
    for (let i = 0; i < 600; i++) {
      s.speed = 1.9 + 11.1 * (1 - Math.abs(i / 300 - 1));
      s.root.position.z += s.speed / 60;
      s.update(1 / 60);
      s.root.updateMatrixWorld(true);
      for (let k = 0; k < 4; k++) {
        p.set(0, -0.15, k < 2 ? 0.045 : 0.035).applyMatrix4(s.rig.bones[PASTERN[k]].matrixWorld);
        if (i && prior & s.contacts & (1 << k)) expect(p.distanceTo(feet[k])).toBeLessThan(0.002);
        if (i) expect(Math.abs(p.z - feet[k].z - s.speed / 60)).toBeLessThan(0.33);
        feet[k].copy(p);
      }
      prior = s.contacts;
    }
  });
  for (const [name, speed] of Object.entries(GAITS))
    for (const hz of [30, 60]) {
      it(`${name} at ${hz} Hz keeps the whole stance within 2 cm, including a turn`, () => {
        for (const turn of [0, 0.55]) {
          const r = slide(speed, 4, hz, turn);
          expect(r.contacts).toBeGreaterThan(12);
          expect(r.frame).toBeLessThan(0.001);
          expect(r.stance).toBeLessThan(0.02);
          expect(r.under).toBeLessThan(0.002);
        }
      });
    }
  it('lands the named feet in order, with suspension in gallop', () => {
    const s = new Steed(STEEDS.horse_bay!);
    for (const [speed, expected] of [
      [1.9, [4, 1, 8, 2]],
      [4.6, [6, 9]],
      [8.6, [8, 6, 1]],
      [13, [8, 4, 2, 1]],
    ] as const) {
      s.speed = speed;
      s.stride = speed > 6 ? 0.68 : -0.01;
      const beats = [];
      let suspension = 0;
      for (let i = 0; i < 300 && beats.length < expected.length * 2; i++) {
        s.update(1 / 120);
        if (!s.contacts) suspension++;
        if (s.struck) beats.push(s.struck);
      }
      expect(beats).toEqual([...expected, ...expected]);
      if (speed === 13) expect(suspension).toBeGreaterThan(0);
      if (speed === 1.9) expect(suspension).toBe(0);
    }
  });
});

it('holds the boot soles on moving treads and the rein ends at the hand', () => {
  const s = new Steed(STEEDS.horse_bay!);
  const h = buildHumanoid(lookFor('drifter'), 1);
  const a = new HumanAnim(h);
  const pose = new MareSeat();
  a.stirrup = new THREE.Vector3(...STEED.ankle);
  a.seated = a.reins = 1;
  a.play('ride', { exclusive: false });
  const p = new THREE.Vector3(),
    q = new THREE.Vector3();
  for (const v of Object.values(GAITS)) {
    s.speed = v;
    s.turn = 0.3;
    for (let i = 0; i < 75; i++) {
      s.root.position.z += v / 60;
      s.update(1 / 60);
      s.root.updateMatrixWorld(true);
      s.seat!.getWorldPosition(h.root.position);
      h.root.position.y -= STEED.seatDrop;
      a.post = riderPost(v, (s.stride - 0.22) * Math.PI * 2);
      a.forward = forwardSeat(v);
      a.reinGive = s.reinGive;
      a.update(1 / 60);
      pose.pose(1 / 60, s, h, a, true, false);
      if (i < 50) continue;
      for (const side of [1, -1]) {
        p.set(0, -0.07, 0.105);
        h.rig.bones[side > 0 ? B.footL : B.footR].localToWorld(p);
        q.set(STEED.stirrup[0] * side, STEED.stirrup[1] - STEED.seat[1], STEED.stirrup[2] - STEED.seat[2]);
        s.seat!.localToWorld(q);
        expect(p.distanceTo(q)).toBeLessThan(0.001);
      }
      p.set(0, -0.125, 0);
      h.rig.bones[B.hips].localToWorld(p);
      s.seat!.worldToLocal(p);
      const gap = p.y + 0.0065 - p.z * 0.061;
      expect(Math.abs(gap - a.post - Math.max(0, a.forward) * 0.035)).toBeLessThan(0.001);
      s.rig.bones[s.rig.index.rein].getWorldPosition(p);
      h.sockets.handL.getWorldPosition(q);
      const other = h.sockets.handR.getWorldPosition(new THREE.Vector3());
      expect(q.distanceTo(other)).toBeCloseTo(0.084, 2);
      q.lerp(other, 0.5);
      expect(p.distanceTo(q)).toBeLessThan(0.004);
    }
  }
});

it('puts the leading boot in the iron on the way up and the way down', () => {
  const s = new Steed(STEEDS.horse_bay!);
  const h = buildHumanoid(lookFor('drifter'), 1);
  const a = new HumanAnim(h);
  const pose = new MareSeat();
  for (const up of [true, false])
    for (const side of [-1, 1]) {
      h.root.position.set(side * 0.66, 0.62, 0);
      h.root.quaternion.identity();
      a.update(1 / 60);
      const duration = up ? 0.42 : 0.38;
      pose.begin(up, side, duration);
      pose.pose((up ? 1 : 6) * duration / 7, s, h, a, false, up);
      const pushOff = h.rig.bones[side > 0 ? B.footR : B.footL].localToWorld(new THREE.Vector3(0, -0.07, 0.105));
      expect(Math.abs(pushOff.y)).toBeLessThan(0.02);
      const boot = h.rig.bones[side > 0 ? B.footL : B.footR].localToWorld(new THREE.Vector3(0, -0.07, 0.105));
      expect(boot.distanceTo(new THREE.Vector3(side * 0.37, 0.93, 0.1))).toBeLessThan(0.015);
    }
});

it('listens on the source side, follows it through a turn, then lets go', () => {
  const s = new Steed(STEEDS.horse_bay!);
  const hearing = new MareHearing();
  const run = (n: number) => {
    for (let i = 0; i < n; i++) {
      hearing.update(1 / 60, s);
      s.update(1 / 60);
    }
  };
  const ear = (name: string) => s.rig.rot[s.rig.index[name] * 3 + 1];
  hearing.hear(s, { x: 60, y: 0, z: 0 });
  run(5);
  expect(ear('earL')).toBe(0);
  hearing.hear(s, { x: 5, y: 0, z: 0 }, 0.9);
  run(15);
  expect(ear('earL')).toBeGreaterThan(1.2);
  expect(ear('earR')).toBeLessThan(0.35);
  s.root.rotation.y = Math.PI;
  run(18);
  expect(ear('earR')).toBeLessThan(-1.2);
  run(45);
  expect(Math.abs(ear('earR'))).toBeLessThan(0.035);
});

it('changes the loaded hip, switches the tail and snorts while standing', () => {
  const s = new Steed(STEEDS.horse_bay!, 1);
  const r = s.rig;
  let left = 0,
    right = 0,
    swish = 0,
    snorts = 0,
    flick = 0;
  for (let i = 0; i < 30 * 30; i++) {
    s.update(1 / 30);
    left = Math.max(left, r.off[r.index.body * 3]);
    right = Math.min(right, r.off[r.index.body * 3]);
    swish = Math.max(swish, Math.abs(r.rot[r.index.tail3 * 3 + 2]));
    flick = Math.max(flick, Math.abs(r.rot[r.index.earL * 3 + 1]));
    if (s.snorted) snorts++;
  }
  expect(left).toBeGreaterThan(0.035);
  expect(right).toBeLessThan(-0.035);
  expect(swish).toBeGreaterThan(0.25);
  expect(flick).toBeGreaterThan(0.65);
  expect(snorts).toBeGreaterThan(0);
  s.speed = 8.6;
  s.turn = 2.65;
  for (let i = 0; i < 45; i++) s.update(1 / 60);
  expect(Math.abs(r.off[r.index.body * 3])).toBeLessThan(0.001);
  expect(r.rot[r.index.body * 3 + 2]).toBeLessThan(-0.1);
  s.turn = 0;
  s.speed = 13;
  for (let i = 0; i < 40; i++) s.update(1 / 60);
  s.brake = 1;
  for (let i = 0; i < 40; i++) {
    s.speed = (13 * (39 - i)) / 40;
    s.update(1 / 60);
  }
  expect(r.off[r.index.body * 3 + 1]).toBeLessThan(-0.12);
  expect(r.rot[r.index.body * 3]).toBeLessThan(-0.24);
});

it('lowers the muzzle into the grass with the forefeet apart', () => {
  const s = new Steed(STEEDS.horse_bay!);
  s.lookPitch = 1.5;
  for (let i = 0; i < 80; i++) s.update(1 / 60);
  s.root.updateMatrixWorld(true);
  const m = s.mesh;
  const v = new THREE.Vector3();
  const joints = m.geometry.attributes.skinIndex;
  let lip = Infinity, reach = 0;
  for (let i = 0; i < joints.count; i++) {
    if (joints.getX(i) !== s.rig.index.head && joints.getX(i) !== s.rig.index.jaw) continue;
    m.getVertexPosition(i, v);
    if (v.y < lip) {
      lip = v.y;
      reach = v.z;
    }
  }
  expect(lip).toBeGreaterThan(0);
  expect(lip).toBeLessThan(0.1);
  const front = s.hoof(0, v).z;
  expect(front - s.hoof(1, v).z).toBeGreaterThan(0.18);
  expect(reach - (front + 0.14)).toBeGreaterThan(0.35);
});
