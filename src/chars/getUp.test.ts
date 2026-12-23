import { readFileSync } from 'node:fs';
import { Group, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { unpack } from './folk/file';
import { B, buildHumanoid } from './humanoid';
import { HumanAnim } from './humanAnim';
import { lookFor } from './looks';

async function drifter(id: string) {
  if (id === 'old') return buildHumanoid(lookFor('drifter'), 1);
  const { Folk } = await import('./folk/folk');
  const f = readFileSync('public/people/' + id + '-h.bin');
  const h = new Folk({ ...await unpack(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength)),
    base: '', astc: false, color: new Texture(), detail: new Texture(), locks: new Texture() });
  h.pin = 'mid';
  return h;
}

it.each(['old', 'drifter', 'amos', 'larkin'])('%s pushes off a fixed palm onto one foot after a rim reset', { timeout: 30000 }, async id => {
  const h = await drifter(id), a = new HumanAnim(h), stage = new Group();
  stage.add(h.root);
  stage.position.set(35, 11, -17);
  stage.rotation.y = 1.28;
  h.root.position.set(-3, 2, 5);
  h.root.rotation.y = -.6;
  a.seed = 0;
  a.loose = 1;
  const bone = (i: number) => h.root.worldToLocal(h.rig.bones[i].getWorldPosition(new Vector3()));
  const location = h.root.position.clone();
  for (const hz of [30, 60]) {
    a.grounded = false;
    a.vy = -16;
    a.speed = 5;
    a.play('roll');
    for (let k = 0; k < hz / 3; k++) a.update(1 / hz);
    a.stopAll();
    a.speed = 0;
    a.getUp();
    const palm = new Vector3(), heel = new Vector3();
    let elbow = 1, sole = 1, hand = 0, boot = 0, knee = 1, lift = 0, low = 1;
    const last = bone(B.hips);
    const flat = bone(B.head).y;
    for (let k = 0; k <= hz * .8; k++) {
      if (k) a.update(1 / hz);
      const t = k / hz;
      const wrist = bone(B.handL), foot = bone(B.footL), rear = bone(B.shinR), hip = bone(B.hips);
      if (t >= .18 && t <= .32) {
        if (!palm.y) palm.copy(wrist);
        hand = Math.max(hand, wrist.distanceTo(palm));
      }
      if (t >= .32 && t <= .70) {
        if (!heel.y) heel.copy(foot);
        boot = Math.max(boot, foot.distanceTo(heel));
      }
      if (t >= .4 && t <= .54) knee = Math.min(knee, rear.y);
      lift = Math.max(lift, last.distanceTo(hip));
      low = Math.min(low, rear.y, foot.y, bone(B.footR).y);
      elbow = Math.min(elbow, bone(B.foreL).y);
      for (const i of [B.footL, B.footR]) for (const z of [-.06, .15])
        sole = Math.min(sole, h.root.worldToLocal(h.rig.bones[i].localToWorld(new Vector3(0, -.07, z))).y);
      last.copy(hip);
      if (k < hz * .8) expect(a.isPlaying('rise_back')).toBe(true);
    }
    if (process.env.MOTION) console.log('reset', id, hz, { elbow, sole, flat, hand, boot, knee, lift, low, palm: palm.y, heel: heel.y, up: last.y });
    expect(elbow).toBeGreaterThan(.05);
    expect(sole).toBeGreaterThan(-.01);
    expect(flat).toBeLessThan(.24);
    expect(hand).toBeLessThan(.02);
    expect(palm.y).toBeGreaterThan(.025);
    expect(palm.y).toBeLessThan(.09);
    expect(boot).toBeLessThan(.02);
    expect(heel.y).toBeCloseTo(.07, 2);
    expect(knee).toBeLessThan(.115);
    expect(low).toBeGreaterThan(.065);
    expect(lift).toBeLessThan(5 / hz);
    expect(last.y).toBeGreaterThan(.91);
    expect(a.isPlaying()).toBe(false);
    expect(h.root.position.equals(location)).toBe(true);
  }
});
