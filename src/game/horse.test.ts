import { describe, expect, it } from 'vitest';
import {
  HORSE,
  approach,
  arc,
  arriveSpeed,
  gaitOf,
  hoofStep,
  isWinded,
  jumpApex,
  jumpRange,
  pickSide,
  refusesDrop,
  reins,
  riderPost,
  slopeScale,
  spotsBehind,
  steer,
  stepStamina,
  stickYaw,
  tooDeep,
  turnCap,
  turnRate,
  wadeScale,
  waterDepth,
  wantedSpeed,
  wrap,
} from './horse-logic';

/** Run `approach` until it settles or time runs out; returns seconds taken. */
function timeTo(from: number, want: number, until: (s: number) => boolean, refusing = false): { t: number; skidded: boolean } {
  let s = from;
  let skid = false;
  let skidded = false;
  let t = 0;
  while (!until(s) && t < 30) {
    const r = approach(s, want, 1 / 60, skid, refusing);
    s = r.speed;
    skid = r.skid;
    skidded ||= skid;
    t += 1 / 60;
  }
  return { t, skidded };
}

describe('gaits', () => {
  it('reads speed as the gait you would see', () => {
    expect(gaitOf(0)).toBe('stand');
    expect(gaitOf(HORSE.walk)).toBe('walk');
    expect(gaitOf(HORSE.trot)).toBe('trot');
    expect(gaitOf(HORSE.canter)).toBe('canter');
    expect(gaitOf(HORSE.gallop)).toBe('gallop');
  });

  it('stick tilt picks walk, trot, canter; sprint asks for the gallop unless blown', () => {
    expect(wantedSpeed(0.05, false, false)).toBe(0);
    expect(wantedSpeed(0.3, false, false)).toBe(HORSE.walk);
    expect(wantedSpeed(0.6, false, false)).toBe(HORSE.trot);
    expect(wantedSpeed(1, false, false)).toBe(HORSE.canter);
    expect(wantedSpeed(1, true, false)).toBe(HORSE.gallop);
    expect(wantedSpeed(1, true, true)).toBe(HORSE.canter);
  });

  it('tops out around 13 m/s', () => {
    expect(HORSE.gallop).toBeGreaterThan(12);
    expect(HORSE.gallop).toBeLessThan(14);
  });
});

describe('momentum', () => {
  it('takes a couple of seconds to reach the gallop, never instantly', () => {
    const { t } = timeTo(0, HORSE.gallop, (s) => s >= HORSE.gallop - 0.01);
    expect(t).toBeGreaterThan(2);
    expect(t).toBeLessThan(4);
  });

  it('reined in from a gallop she skids to a stand in about a second and a half', () => {
    const r = timeTo(HORSE.gallop, 0, (s) => s <= 0.01);
    expect(r.skidded).toBe(true);
    expect(r.t).toBeGreaterThan(1);
    expect(r.t).toBeLessThan(2);
  });

  it('slowing from a walk is no skid', () => {
    expect(timeTo(HORSE.walk, 0, (s) => s <= 0.01).skidded).toBe(false);
  });

  it('refusing an edge stops a gallop inside the look-ahead', () => {
    // look-ahead is 1.5 + 0.28 * speed metres
    let s: number = HORSE.gallop;
    let d = 0;
    while (s > 0) {
      s = approach(s, HORSE.gallop, 1 / 60, false, true).speed;
      d += s / 60;
    }
    expect(d).toBeLessThan(1.5 + 0.28 * HORSE.gallop);
  });
});

describe('turning', () => {
  it('turns quick at a walk and wide at a gallop', () => {
    expect(turnRate(0)).toBeGreaterThan(2);
    expect(turnRate(HORSE.gallop)).toBeLessThan(1.3);
    expect(turnRate(HORSE.trot)).toBeGreaterThan(turnRate(HORSE.canter));
  });

  it('the yaw rate builds up with weight and stays under the cap', () => {
    let r = 0;
    r = steer(r, 2, HORSE.gallop, 1 / 60);
    expect(r).toBeGreaterThan(0);
    expect(r).toBeLessThan(turnRate(HORSE.gallop) * 0.2);
    for (let i = 0; i < 120; i++) r = steer(r, 2, HORSE.gallop, 1 / 60);
    expect(r).toBeCloseTo(turnRate(HORSE.gallop), 2);
  });

  it('a hard turn bleeds speed only at a run', () => {
    expect(turnCap(HORSE.walk, turnRate(HORSE.walk))).toBeCloseTo(1, 3);
    expect(turnCap(HORSE.gallop, turnRate(HORSE.gallop))).toBeCloseTo(1 - HORSE.turnBleed, 3);
    expect(turnCap(HORSE.gallop, 0)).toBe(1);
  });

  it('the stick steers relative to the camera, as on foot', () => {
    expect(stickYaw(0, 0, 1)).toBeCloseTo(0);
    expect(stickYaw(0, 1, 0)).toBeCloseTo(-Math.PI / 2); // right lowers yaw
    expect(stickYaw(1.2, 0, 1)).toBeCloseTo(1.2);
    expect(Math.abs(wrap(stickYaw(0.5, 0, -1) - 0.5))).toBeCloseTo(Math.PI);
  });
});

describe('reins', () => {
  const base = { yaw: 0, speed: 0, camYaw: 0, mx: 0, my: 0, sprint: false, winded: false };

  it('stick forward rides toward camera forward', () => {
    const r = reins({ ...base, yaw: 0.8, camYaw: 0, my: 1 });
    expect(r.dYaw).toBeCloseTo(-0.8);
    expect(r.speed).toBeGreaterThan(HORSE.trot);
  });

  it('pulled back at a gallop she reins in before she comes round', () => {
    const r = reins({ ...base, speed: HORSE.gallop, my: -1 });
    expect(r.speed).toBe(0);
    expect(Math.abs(r.dYaw)).toBeGreaterThan(2);
    const slow = reins({ ...base, speed: 1, my: -1 });
    expect(slow.speed).toBe(HORSE.walk);
  });

  it('a sharp turn asks for less than straight ahead', () => {
    const straight = reins({ ...base, my: 1, sprint: true });
    const sharp = reins({ ...base, mx: 1, my: 0.2, sprint: true });
    expect(sharp.speed).toBeLessThan(straight.speed);
  });

  it('while aiming she holds the last speed and line with the stick at rest', () => {
    const r = reins({ ...base, camYaw: 2, cruise: HORSE.canter });
    expect(r).toEqual({ dYaw: 0, speed: HORSE.canter });
    // and the stick steers relative to her, not the camera
    const turn = reins({ ...base, camYaw: 2, mx: 1, cruise: HORSE.canter });
    expect(turn.dYaw).toBeLessThan(0);
    expect(turn.speed).toBeGreaterThanOrEqual(HORSE.walk);
    expect(reins({ ...base, my: -1, cruise: HORSE.canter }).speed).toBe(0);
  });
});

describe('stamina', () => {
  it('gives about seven seconds of gallop and refills', () => {
    let s = 1;
    let t = 0;
    while (s > 0) {
      s = stepStamina(s, true, HORSE.gallop, 0.1);
      t += 0.1;
    }
    expect(t).toBeGreaterThan(6);
    expect(t).toBeLessThan(8);
    let back = 0;
    while (s < 1) {
      s = stepStamina(s, false, 0, 0.1);
      back += 0.1;
    }
    expect(back).toBeLessThan(HORSE.refill);
  });

  it('once blown, no gallop until she has her wind back', () => {
    expect(isWinded(0, false)).toBe(true);
    expect(isWinded(0.2, true)).toBe(true);
    expect(isWinded(0.2, false)).toBe(false);
    expect(isWinded(HORSE.recover + 0.01, true)).toBe(false);
  });
});

describe('jumping', () => {
  it('clears about 1.4 m from a stand and more at a gallop', () => {
    expect(jumpApex(0)).toBeGreaterThan(1.35);
    expect(jumpApex(0)).toBeLessThan(1.6);
    expect(jumpApex(HORSE.gallop)).toBeGreaterThan(jumpApex(0));
  });

  it('a gallop jump is a long arc', () => {
    expect(jumpRange(HORSE.gallop)).toBeGreaterThan(8);
    expect(jumpRange(0)).toBeGreaterThan(2);
  });
});

describe('ground', () => {
  it('refuses drops deeper than 3 m, and ground it cannot find', () => {
    expect(refusesDrop(100, 98)).toBe(false);
    expect(refusesDrop(100, 96.5)).toBe(true);
    expect(refusesDrop(100, -Infinity)).toBe(true);
    expect(refusesDrop(100, 104)).toBe(false);
  });

  it('labours up steep ground and eases down it', () => {
    expect(slopeScale(0)).toBe(1);
    expect(slopeScale(0.2)).toBe(1);
    expect(slopeScale(0.6)).toBeLessThan(0.75);
    expect(slopeScale(1)).toBeCloseTo(0.2, 2);
    expect(slopeScale(-1)).toBeLessThan(0.6);
  });

  it('wades the shallows and will not swim', () => {
    expect(waterDepth(9, 8.2, false)).toBe(0);
    expect(waterDepth(7.6, 8.2, false)).toBeCloseTo(0.6);
    expect(waterDepth(2, 8.2, true)).toBe(0); // a mine below river level is dry
    expect(wadeScale(0)).toBe(1);
    expect(wadeScale(0.8)).toBeLessThan(0.7);
    expect(tooDeep(0.8)).toBe(false);
    expect(tooDeep(1.5)).toBe(true);
  });
});

describe('calling and dismounting', () => {
  it('comes in at a run and stops short', () => {
    expect(arriveSpeed(80, 3)).toBe(HORSE.gallop);
    expect(arriveSpeed(3, 3)).toBe(0);
    expect(arriveSpeed(4, 3)).toBeLessThan(HORSE.trot);
    // never faster than it can stop from
    for (let d = 3.1; d < 40; d += 0.5) expect(arriveSpeed(d, 3) ** 2).toBeLessThanOrEqual(2 * HORSE.stop * (d - 3) + 1e-6);
  });

  it('brings her in from behind the camera first', () => {
    const s = spotsBehind(0, 0, 0, [30]);
    expect(s[0]!.z).toBeCloseTo(-30);
    expect(s[0]!.x).toBeCloseTo(0);
    for (const p of s) expect(Math.hypot(p.x, p.z)).toBeCloseTo(30);
    // every candidate is out of a forward view cone of +/-75 degrees
    for (const p of s) expect(Math.abs(Math.atan2(p.x, p.z))).toBeGreaterThan((75 * Math.PI) / 180);
  });

  it('steps down on the near side by habit, the off side if blocked, else behind', () => {
    expect(pickSide(true, true, true)).toBe(1);
    expect(pickSide(false, true, true)).toBe(-1);
    expect(pickSide(false, false, true)).toBe(0);
    expect(pickSide(false, false, false)).toBeNull();
  });

  it('the vault arc lands where it was aimed', () => {
    const g = 26;
    const T = 0.42;
    const a = arc(1.5, 0.7, -0.4, T, g);
    expect(a.vx * T).toBeCloseTo(1.5);
    expect(a.vz * T).toBeCloseTo(-0.4);
    expect(a.vy * T - 0.5 * g * T * T).toBeCloseTo(0.7);
  });
});

describe('hoofbeats', () => {
  const LEG = 1.0475;

  function beats(speed: number, seconds: number): number[] {
    let p = 0;
    const out: number[] = [];
    for (let t = 0; t < seconds; t += 1 / 120) {
      const h = hoofStep(p, 1 / 120, speed, LEG);
      p = h.phase;
      for (let i = 0; i < 4; i++) if (h.struck & (1 << i)) out.push(i);
    }
    return out;
  }

  it('every hoof lands once a stride, faster as she goes faster', () => {
    const walk = beats(HORSE.walk, 4);
    const gallop = beats(HORSE.gallop, 4);
    expect(gallop.length).toBeGreaterThan(walk.length);
    for (let i = 0; i < 4; i++) {
      const n = walk.filter((x) => x === i).length;
      expect(Math.abs(n - walk.length / 4)).toBeLessThanOrEqual(1);
    }
  });

  it('stands silent', () => {
    expect(beats(0, 2)).toEqual([]);
  });

  it('a trot strikes in diagonal pairs', () => {
    // near fore (0) with off hind (3), off fore (1) with near hind (2)
    let p = 0;
    let pairs = 0;
    for (let t = 0; t < 3; t += 1 / 240) {
      const h = hoofStep(p, 1 / 240, HORSE.trot * 0.8, LEG);
      p = h.phase;
      if ((h.struck & 9) === 9 || (h.struck & 6) === 6) pairs++;
    }
    expect(pairs).toBeGreaterThan(0);
  });
});

describe('the rider', () => {
  it('posts the trot and stands in the stirrups at a gallop, sits a walk', () => {
    expect(riderPost(HORSE.walk, Math.PI / 2)).toBeCloseTo(0, 3);
    expect(riderPost(HORSE.trot, Math.PI / 2)).toBeGreaterThan(0.03);
    expect(riderPost(HORSE.trot, -Math.PI / 2)).toBeCloseTo(0, 3);
    expect(riderPost(HORSE.gallop, 0)).toBeGreaterThan(0.03);
  });
});
