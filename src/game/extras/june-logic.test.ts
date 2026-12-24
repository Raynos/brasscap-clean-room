import { describe, expect, it } from 'vitest';
import { approach, HORSE } from '../horse-logic';
import { farOf, gateMarks, JuneRide, LAPS, Loop, plan, RIDE, temper, type Rival } from './june-logic';

const loop = new Loop();
const GATES = [{ x: 440, z: 240 }, { x: 431, z: 336 }, { x: 403, z: 306 }, { x: 413, z: 262 }];

/**
 * Somebody on the ordinary mare, by her own rules: she speeds up as a mare does, and has seven seconds of gallop in her.
 * `at` says how fast they would like to go; more than a canter comes out of her wind.
 */
class Rider implements Rival {
  x = 0;
  z = 0;
  v = 0;
  far = 0;
  private wind = 1;
  private blown = false;
  constructor(private at: (t: number, s: number) => number, private lat = 0) {}
  ride(t: number, dt: number): void {
    const like = this.at(t, this.far);
    const run = like > HORSE.canter && !this.blown;
    this.wind = Math.min(1, this.wind + (run ? -dt / HORSE.gallopSeconds : dt / HORSE.refill));
    if (this.wind <= 0) this.blown = true;
    if (this.wind > HORSE.recover) this.blown = false;
    const want = Math.min(loop.pace(this.far), run ? like : Math.min(like, HORSE.canter));
    this.v = approach(this.v, want, dt, false).speed;
    this.far += this.v * dt;
  }
  stand(o: { x: number; z: number; yaw: number }): void {
    loop.at(this.far, this.lat, o);
    this.x = o.x;
    this.z = o.z;
  }
}

/** June against somebody who rides the line at `speed` where it lets a horse, `lat` to the side of it. */
function race(fps: number, speed: (t: number, s: number) => number, lat = 0): { june: number; him: number; closest: number; ride: JuneRide } {
  const ride = new JuneRide(loop, 2);
  const o = { x: 0, z: 0, yaw: 0 };
  const him = new Rider(speed, lat);
  let t = 0;
  let june = 0;
  let his = 0;
  let closest = 9;
  while ((!june || !his) && t < 200) {
    const n = 1200 / fps;
    for (let i = 0; i < n; i++) him.ride(t + i / 1200, 1 / 1200);
    him.stand(o);
    ride.ride(1 / fps, him);
    t += 1 / fps;
    if (!june && ride.done) june = t;
    if (!his && him.far >= ride.whole) his = t;
    if (!june && t > 2) closest = Math.min(closest, Math.hypot(ride.x - him.x, ride.z - him.z));
  }
  return { june, him: his, closest, ride };
}

describe('the line', () => {
  it('closes on itself without a corner, and nowhere asks for more than a horse can turn', () => {
    const a = { x: 0, z: 0, yaw: 0 };
    const b = { x: 0, z: 0, yaw: 0 };
    for (let s = 0; s < loop.long * 2; s += 0.25) {
      loop.at(s, 0, a);
      loop.at(s + 0.25, 0, b);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.3);
      expect(Math.abs(Math.atan2(Math.sin(a.yaw - b.yaw), Math.cos(a.yaw - b.yaw)))).toBeLessThan(0.16);
      expect(loop.pace(s)).toBeGreaterThan(4);
    }
  });

  it('puts right on the right', () => {
    const o = { x: 0, z: 0, yaw: 0 };
    const mid = loop.at(100, 0, o).x;
    // (southward there: her right is to the west)
    expect(loop.at(100, 2, o).x).toBeLessThan(mid - 1.8);
  });

  it('comes by every gate', () => {
    const o = { x: 0, z: 0, yaw: 0 };
    const marks = gateMarks(loop, GATES);
    expect(marks).toHaveLength(GATES.length * LAPS);
    expect([...marks].sort((a, b) => a - b)).toEqual(marks);
    marks.forEach((s, i) => {
      loop.at(s, 0, o);
      expect(Math.hypot(o.x - GATES[i % 4]!.x, o.z - GATES[i % 4]!.z), `gate ${i + 1}`).toBeLessThan(6);
    });
    expect(farOf(loop, 411, 285, marks[2]!, marks[3]!)).toBeGreaterThan(marks[2]! + 10);
  });
});

describe('her race', () => {
  it('is the same at 30, 60 and 120 frames a second', () => {
    const pace = (t: number) => 8.4 + 1.6 * Math.sin(t / 3);
    const [a, b, c] = [race(30, pace), race(60, pace), race(120, pace)];
    expect(Math.abs(a.june - c.june)).toBeLessThan(0.1);
    expect(Math.abs(b.june - c.june)).toBeLessThan(0.1);
  });

  it('is won from a canter and lost to a good ride, and neither runs away with it', () => {
    const canter = race(60, () => 8.6);
    expect(canter.june).toBeLessThan(canter.him - 0.5);
    expect(canter.him - canter.june).toBeLessThan(8);
    const good = race(60, (t) => (t % 13 < 7 ? 13 : 9.2));
    expect(good.him).toBeLessThan(good.june - 0.5);
  });

  it('never beats a time that a good ride can', () => {
    expect(race(60, () => 13).june).toBeGreaterThan(46.5);
  });

  it('waits a little for somebody who is slow, and does not wait for ever', () => {
    const slow = race(60, () => 5);
    const own = race(60, (_, s) => plan(s / (loop.long * LAPS)));
    expect(slow.june).toBeGreaterThan(own.june + 2);
    expect(slow.june).toBeLessThan(75);
    expect(temper(100)).toBe(RIDE.slack);
    expect(temper(-100)).toBe(RIDE.press);
  });

  it('never goes through the other horse, whatever line it takes', () => {
    for (const lat of [-2, -1, 0, 1, 2]) {
      for (const v of [5, 8.6, 10, 12]) expect(race(60, (t) => v + Math.sin(t), lat).closest, `${lat} m off the line at ${v}`).toBeGreaterThan(RIDE.least);
    }
  });

  it('gets round somebody who stops dead in front of her', () => {
    const r = race(60, (t) => (t < 14 ? 10.5 : t < 24 ? 0.01 : 8));
    expect(r.closest).toBeGreaterThan(RIDE.least);
    expect(r.june).toBeLessThan(70);
  });

  it('pulls up after the line and stands', () => {
    const { ride } = race(60, () => 8);
    for (let i = 0; i < 400; i++) ride.ride(1 / 60, { x: 0, z: 0, v: 0, far: 0 });
    expect(ride.v).toBe(0);
    expect(ride.s - ride.whole).toBeLessThan(30);
  });
});
