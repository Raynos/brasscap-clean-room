import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';
import { HumanAnim } from './humanAnim';

function body() {
  const h = buildHumanoid(lookFor('drifter'), 1);
  const a = new HumanAnim(h);
  a.seed = 0;
  a.loose = 1;
  return { h, a };
}

// Measure the bearing point of the *posed boot*, not the IK request or just one frame of travel.
function travel(rate: number, angle: number) {
  const { h, a } = body();
  const start = [new Vector3(), new Vector3()];
  const sole = new Vector3();
  const was = [0, 0];
  let drift = 0, gap = 0, steps = 0;
  for (let k = 0; k < rate * 9; k++) {
    const t = k / rate;
    const v = t < 1 ? 0 : t < 3 ? 1.55 : t < 5 ? 3.4 : t < 7 ? 6.4 : 0;
    const yaw = h.root.rotation.y += t > 2 && t < 8 ? 1.3 / rate : 0;
    h.root.position.x += Math.sin(yaw + angle) * v / rate;
    h.root.position.z += Math.cos(yaw + angle) * v / rate;
    a.speed = v;
    a.moveAngle = angle;
    a.update(1 / rate);
    if (a.stepped) steps++;
    for (let i = 0; i < 2; i++) {
      const f = a['stride'].feet[i];
      const b = h.rig.bones[i ? B.footR : B.footL];
      const mark = f.down ? f.pitch < 0 ? -0.06 : 0.15 : 0;
      if (mark) {
        b.localToWorld(sole.set(0, -0.07, mark));
        if (was[i] !== mark) start[i].copy(sole);
        gap = Math.max(gap, Math.abs(sole.y));
        drift = Math.max(drift, Math.hypot(sole.x - start[i].x, sole.z - start[i].z));
      }
      was[i] = mark;
    }
  }
  return { drift, gap, steps };
}

for (const rate of [30, 60]) for (const angle of [0, Math.PI / 2, Math.PI]) {
  it(`holds soles through acceleration, turns and braking at ${rate} Hz, travel ${angle}`, () => {
    const stats = travel(rate, angle);
    if (process.env.MOTION) console.log(stats);
    expect(stats.steps).toBeGreaterThan(12);
    expect(stats.drift).toBeLessThan(.02);
    expect(stats.gap).toBeLessThan(.02);
  });
}

it.each([[1.55, 3, 5, 0, 4], [3.3, 0, 10, 4, 6], [6.4, 6, 9, 10, 14]])(
  'loads the support leg and pitches the trunk at %s m/s', (speed, lo, hi, leanLo, leanHi) => {
    const { a, h } = body();
    a.speed = speed;
    let low = Infinity, high = -Infinity, pitch = 0, flight = 0, elbow = 0;
    for (let i = 0; i < 240; i++) {
      a.update(1 / 60);
      if (i < 120) continue;
      const y = h.rig.root.position.y * 100;
      low = Math.min(low, y);
      high = Math.max(high, y);
      const r = h.rig.rot;
      pitch += (r[0] + r[3] + r[6]) * 180 / Math.PI / 120;
      elbow += -r[B.foreL * 3] * 180 / Math.PI / 120;
      if (a['stride'].feet.every(f => !f.down)) flight++;
    }
    if (process.env.MOTION) console.log({ speed, rise: high - low, pitch, elbow, flight });
    expect(high - low).toBeGreaterThanOrEqual(lo);
    expect(high - low).toBeLessThanOrEqual(hi);
    expect(pitch).toBeGreaterThanOrEqual(leanLo);
    expect(pitch).toBeLessThanOrEqual(leanHi);
    if (speed > 5) {
      expect(flight).toBeGreaterThan(10);
      expect(Math.abs(elbow - 90)).toBeLessThan(8);
    }
  });

it('measures the cost of one animator update, including cloth', () => {
  const { h, a } = body();
  const time = (speed: number) => {
    a.speed = speed;
    const t = performance.now();
    for (let i = 0; i < 6000; i++) {
      h.root.position.z += speed / 60;
      a.update(1 / 60);
    }
    return (performance.now() - t) / 6000;
  };
  time(1.45);
  if (process.env.MOTION) console.log('ms/update', { walk: time(1.45), run: time(6), stand: time(0) });
  expect(a.clock).toBeGreaterThan(90);
});
