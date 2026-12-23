import { expect, it } from 'vitest';
import { reactionOf } from '../game/blows-logic';
import { HumanAnim } from './humanAnim';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';

function actor() {
  const a = new HumanAnim(buildHumanoid(lookFor('drifter'), 3));
  a.seed = 0;
  return a;
}

it('loads the knees on the move and recoils away from each hit in proportion to its strength', () => {
  let min = Infinity;
  for (const from of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const r = reactionOf('flinch', from, false);
    const answer = (gain: number) => {
      const a = actor();
      a.speed = 2.8;
      for (let j = 0; j < 64; j++) a.update(1 / 60);
      a.play(r.clip, { gain, mirror: r.mirror });
      for (let j = 0; j < 4; j++) a.update(1 / 60);
      const [x, y, z] = a.rig.off;
      return { away: -x * Math.sin(from) - z * Math.cos(from), y };
    };
    const light = answer(.4), hard = answer(1);
    min = Math.min(min, hard.away);
    expect(hard.y).toBeLessThan(light.y - .015);
    expect(hard.away).toBeGreaterThan(light.away + .03);
  }
  if (process.env.MOTION) console.log('minimum recoil', min);
  expect(min).toBeGreaterThan(.1);
});

it('settles in four different falls and gets back up without a jump', () => {
  const poses = new Set<string>();
  for (const name of ['death_back', 'death_fwd', 'death_side', 'death_crumple']) {
    const a = actor();
    a.play(name);
    const b = a.rig.bones;
    for (let j = 0; j < 105; j++) a.update(1 / 60);
    poses.add(b[B.hips].position.toArray().map(c => c.toFixed(2)).join());
    expect(b[B.hips].position.y).toBeLessThan(.31);
    // A raised knee still needs a supporting foot. At least one wrist lies
    // on the ground and the other can rest against the body.
    const y = (i: number) => b[i].matrixWorld.elements[13];
    expect(Math.max(y(B.footL), y(B.footR))).toBeLessThan(.21);
    expect(Math.min(y(B.handL), y(B.handR))).toBeLessThan(.13);
    expect(Math.max(y(B.handL), y(B.handR))).toBeLessThan(.21);
    const last = b[B.hips].position.clone();
    for (let j = 0; j < 30; j++) {
      a.update(1 / 60);
      expect(last.distanceTo(b[B.hips].position)).toBeLessThan(.001);
    }
    a.play(name === 'death_fwd' ? 'rise_front' : 'rise_back');
    let jump = 0;
    for (let j = 0; j < 90; j++) {
      a.update(1 / 60);
      jump = Math.max(jump, last.distanceTo(b[B.hips].position));
      last.copy(b[B.hips].position);
    }
    if (process.env.MOTION) console.log(name, jump);
    expect(jump).toBeLessThan(.11);
    expect(last.y).toBeGreaterThan(.89);
  }
  expect(poses.size).toBe(4);
});
