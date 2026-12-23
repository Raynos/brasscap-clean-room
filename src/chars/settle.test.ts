// The drifters' own feet: at a stop a boot near the ground does not skate, and a jump is a push, a tuck and a reach.
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DRIFTERS } from '../story/drifters';
import { MOVE } from '../game/player';
import { B, buildHumanoid } from './humanoid';
import { HumanAnim } from './humanAnim';

const NEAR = 0.02;
const FEET = [B.footL, B.footR];

function drifter(id: number) {
  const h = buildHumanoid(DRIFTERS[id]!.look, id + 1);
  const a = new HumanAnim(h);
  a.seed = 0;
  a.loose = 1;
  /** a point of a boot's sole in the world: the heel, or the ball of the foot */
  const sole = (j: number, ball: boolean) => h.rig.bones[j]!.localToWorld(new Vector3(0, -0.07, ball ? 0.15 : -0.06));
  return { h, a, sole };
}

/** Run, let go of the stick, stand. The furthest a boot went over the ground while within 2 cm of it, after the stick was let go. */
function stop(id: number, top: number, extra: number, hz = 60, turn = 0) {
  const { h, a, sole } = drifter(id);
  const dt = 1 / hz;
  let v = 0;
  let worst = 0;
  let when = 0;
  const gone = [0, 0];
  const was: (Vector3[] | null)[] = [null, null];
  const run = Math.round(1.2 * hz) + extra;
  for (let k = 0; k < run + 1.4 * hz; k++) {
    v = k < run ? Math.min(top, v + MOVE.accel * dt) : Math.max(0, v - MOVE.decel * dt);
    if (k >= run && k < run + 0.2 * hz) h.root.rotation.y += turn * dt;
    h.root.position.z += v * dt;
    a.speed = v;
    a.moveAngle = v > 0.3 ? -h.root.rotation.y : 0;
    a.update(dt);
    h.root.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const p = [sole(FEET[i]!, false), sole(FEET[i]!, true)];
      const low = p[0]!.y < p[1]!.y ? 0 : 1;
      const last = was[i];
      // (the part of the sole that is lowest is the part that touches)
      if (k >= run && last && p[low]!.y < NEAR && last[low]!.y < NEAR) {
        gone[i]! += Math.hypot(p[low]!.x - last[low]!.x, p[low]!.z - last[low]!.z);
        if (gone[i]! > worst) {
          worst = gone[i]!;
          when = (k - run) * dt;
        }
      } else gone[i] = 0;
      was[i] = p;
    }
  }
  return { worst, when };
}

describe('a stop', () => {
  for (const [name, top] of [['a walk', MOVE.walk], ['a run', MOVE.run], ['a sprint', MOVE.sprint]] as const) {
    it(`from ${name} plants the foot that is down`, () => {
      let worst = 0;
      const all: string[] = [];
      for (const d of DRIFTERS) {
        for (const hz of [30, 60]) {
          for (let e = 0; e < 40; e += 3) {
            const r = stop(d.id, top, e, hz);
            all.push(`${d.id}/${hz}/${e}: ${(r.worst * 100).toFixed(1)} cm at ${r.when.toFixed(2)}`);
            worst = Math.max(worst, r.worst);
          }
        }
      }
      if (process.env.MOTION) console.log(name, (worst * 100).toFixed(1), all.slice(0, 28).join('\n'));
      expect(worst).toBeLessThan(0.03);
    });
  }
});

/** The player's own jump (game/player.ts): 8.9 m/s up, 26 m/s2 down, the body told it is in the air 0.08 s after it is. */
function jump(id: number, speed: number, hz = 60) {
  const { h, a, sole } = drifter(id);
  const dt = 1 / hz;
  a.speed = speed;
  const bones = h.rig.bones;
  const at = (j: number) => bones[j]!.getWorldPosition(new Vector3()).sub(h.root.position);
  const step = () => {
    h.root.position.z += speed * dt;
    a.update(dt);
    h.root.updateMatrixWorld(true);
    const rot = h.rig.rot;
    const hip = at(B.hips);
    return { vy: a.vy, hip: hip.y, knees: (rot[B.shinL * 3]! + rot[B.shinR * 3]!) / 2, soft: Math.min(rot[B.shinL * 3]!, rot[B.shinR * 3]!), leg: hip.y - Math.min(at(B.footL).y, at(B.footR).y), under: Math.min(at(B.footL).y, at(B.footR).y) };
  };
  for (let k = 0; k < 2 * hz; k++) step();
  const stand = step();
  const air = [];
  let t = 0;
  for (let vy = MOVE.jump, y = 0; ; ) {
    vy -= MOVE.gravity * dt;
    y += vy * dt;
    t += dt;
    if (y <= 0) {
      a.vy = -2;
      a.grounded = true;
      h.root.position.y = 0;
      a.land(-vy);
      break;
    }
    h.root.position.y = y;
    a.vy = vy;
    a.grounded = t < 0.08;
    air.push(step());
  }
  const ground = [];
  const gone = [0, 0];
  let slip = 0;
  let was: Vector3[][] | null = null;
  for (let k = 0; k < 0.7 * hz; k++) {
    ground.push({ t: k * dt, ...step() });
    const now = FEET.map((j) => [sole(j, false), sole(j, true)]);
    now.forEach((q, i) => {
      const low = q[0]!.y < q[1]!.y ? 0 : 1;
      const last = was?.[i]?.[low];
      gone[i] = last && q[low]!.y < NEAR && last.y < NEAR ? gone[i]! + Math.hypot(q[low]!.x - last.x, q[low]!.z - last.z) : 0;
      slip = Math.max(slip, gone[i]!);
    });
    was = now;
  }
  return { stand, air, ground, slip };
}

describe('a jump', () => {
  for (const [name, speed] of [['standing', 0], ['at a run', MOVE.run]] as const) {
    it(`${name}: pushes, tucks, reaches, and takes the weight`, () => {
      for (const d of DRIFTERS) {
        for (const hz of [30, 60]) {
          const { stand, air, ground, slip } = jump(d.id, speed, hz);
          const near = (v: number) => air.reduce((m, x) => (Math.abs(x.vy - v) < Math.abs(m.vy - v) ? x : m));
          const push = near(5.8);
          const tuck = near(0);
          const reach = near(-7.6);
          const low = ground.reduce((m, x) => (x.hip < m.hip ? x : m));
          if (process.env.MOTION) console.log('jump', name, d.id, hz, JSON.stringify({ slip, stand, push, tuck, reach, low }, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
          // the leg that pushes is long, both are folded at the top, and long again for the ground
          expect(push.soft).toBeLessThan(0.45);
          expect(tuck.knees).toBeGreaterThan(1.1);
          expect(push.leg - tuck.leg).toBeGreaterThan(0.12);
          expect(reach.leg - tuck.leg).toBeGreaterThan(0.12);
          // the boots stay where they came down (running on, the next step still comes in low over the ground)
          expect(slip).toBeLessThan(speed ? 0.1 : 0.03);
          // the knees take it, soon and not at once, and the body comes up again
          expect(stand.hip - low.hip).toBeGreaterThan(0.12);
          expect(low.t).toBeGreaterThan(0.03);
          expect(low.t).toBeLessThan(0.25);
          expect(Math.abs(ground[ground.length - 1]!.hip - stand.hip)).toBeLessThan(0.06);
        }
      }
    });
  }
});
