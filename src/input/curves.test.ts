import { describe, expect, it } from 'vitest';
import {
  clampSpawn,
  gyroToLook,
  isMouseSpike,
  lookCurve,
  padLookStep,
  softDeadZone,
  speedEma,
  sprintLatch,
  stickFollow,
  stickResponse,
} from './curves';
import { defaultSettings } from './types';

const deg = (r: number) => (r * 180) / Math.PI;

describe('lookCurve', () => {
  it('is linear at zero speed', () => {
    expect(lookCurve(10, 0, 0.01, 1.4, 1600, 1.5)).toBeCloseTo(0.1);
    expect(lookCurve(-10, 0, 0.01, 1.4, 1600, 1.5)).toBeCloseTo(-0.1);
  });

  it('saturates at the reference speed', () => {
    const atRef = lookCurve(10, 1600, 0.01, 1.4, 1600, 1.5);
    const beyond = lookCurve(10, 99999, 0.01, 1.4, 1600, 1.5);
    expect(atRef).toBeCloseTo(0.1 * 2.4);
    expect(beyond).toBeCloseTo(atRef);
  });

  it('is monotonic in speed and odd in px', () => {
    let prev = 0;
    for (let v = 0; v <= 2000; v += 100) {
      const r = lookCurve(5, v, 0.01, 1.4, 1600, 1.5);
      expect(r).toBeGreaterThanOrEqual(prev);
      prev = r;
      expect(lookCurve(-5, v, 0.01, 1.4, 1600, 1.5)).toBeCloseTo(-r);
    }
  });

  it('treats negative speed like positive and survives ref = 0', () => {
    expect(lookCurve(1, -800, 1, 1, 1600, 1)).toBeCloseTo(lookCurve(1, 800, 1, 1, 1600, 1));
    expect(lookCurve(1, 800, 1, 1, 0, 1)).toBe(1);
  });

  it('defaults: a full-width portrait swipe at medium speed turns ~170 degrees', () => {
    const s = defaultSettings();
    const width = 402; // iPhone 17 Pro portrait, CSS px
    const base = s.touchLookH / width; // short side = width in portrait
    const r = lookCurve(width, 1000, base, s.touchAccel, s.touchAccelRef, s.touchAccelPow);
    expect(deg(r)).toBeGreaterThan(160);
    expect(deg(r)).toBeLessThan(180);
  });

  it('defaults: a sampled 0.4 s full-width stroke (with speed EMA) lands near 170 degrees', () => {
    const s = defaultSettings();
    const width = 402;
    const base = s.touchLookH / width;
    const hz = 120;
    const steps = Math.round(0.4 * hz);
    const px = width / steps;
    let speed = 0;
    let total = 0;
    for (let i = 0; i < steps; i++) {
      speed = speedEma(speed, px * hz, 1 / hz, s.touchSpeedTau);
      total += lookCurve(px, speed, base, s.touchAccel, s.touchAccelRef, s.touchAccelPow);
    }
    expect(deg(total)).toBeGreaterThan(155);
    expect(deg(total)).toBeLessThan(180);
  });

  it('defaults: same physical swipe turns the same in landscape (short side normalisation)', () => {
    const s = defaultSettings();
    const portraitShort = Math.min(402, 874);
    const landscapeShort = Math.min(874, 402);
    const a = lookCurve(200, 600, s.touchLookH / portraitShort, s.touchAccel, s.touchAccelRef, s.touchAccelPow);
    const b = lookCurve(200, 600, s.touchLookH / landscapeShort, s.touchAccel, s.touchAccelRef, s.touchAccelPow);
    expect(a).toBe(b);
  });

  it('defaults: slow drags are fine aim, vertical is slower than horizontal', () => {
    const s = defaultSettings();
    const base = s.touchLookH / 402;
    // One CSS px of slow movement is well under half a degree.
    expect(deg(lookCurve(1, 30, base, s.touchAccel, s.touchAccelRef, s.touchAccelPow))).toBeLessThan(0.3);
    expect(s.touchLookV).toBeLessThan(s.touchLookH);
  });
});

describe('speedEma', () => {
  it('converges towards the sample and ignores dt <= 0', () => {
    let v = 0;
    for (let i = 0; i < 100; i++) v = speedEma(v, 1000, 1 / 120, 0.03);
    expect(v).toBeCloseTo(1000, 0);
    expect(speedEma(5, 1000, 0, 0.03)).toBe(5);
    expect(speedEma(5, 1000, 0.01, 0)).toBe(1000);
  });

  it('is frame-rate independent', () => {
    let a = 0;
    for (let i = 0; i < 6; i++) a = speedEma(a, 1000, 1 / 120, 0.03);
    let b = 0;
    for (let i = 0; i < 3; i++) b = speedEma(b, 1000, 1 / 60, 0.03);
    expect(a).toBeCloseTo(b, 6);
  });
});

describe('stickResponse', () => {
  it('returns zero inside the radial dead zone', () => {
    const o = stickResponse(0.1, 0.05, 0.12, 1.3);
    expect(o.x).toBe(0);
    expect(o.y).toBe(0);
    expect(o.mag).toBe(0);
  });

  it('maps the dead-zone edge to 0 and the rim to 1, keeping direction', () => {
    expect(stickResponse(0.12 + 1e-9, 0, 0.12, 1.3).mag).toBeCloseTo(0, 6);
    const rim = stickResponse(0, 1, 0.12, 1.3);
    expect(rim.mag).toBeCloseTo(1);
    expect(rim.y).toBeCloseTo(1);
    expect(rim.x).toBeCloseTo(0);
    const diag = stickResponse(0.5, 0.5, 0.12, 1);
    expect(diag.x).toBeCloseTo(diag.y);
  });

  it('clamps beyond the rim to magnitude 1', () => {
    const o = stickResponse(3, 4, 0.12, 1.3);
    expect(Math.hypot(o.x, o.y)).toBeCloseTo(1);
    expect(o.raw).toBe(1);
    expect(o.x).toBeCloseTo(0.6);
    expect(o.y).toBeCloseTo(0.8);
  });

  it('eases: half deflection gives less than linear', () => {
    const lin = stickResponse(0.56, 0, 0.12, 1).mag;
    const eased = stickResponse(0.56, 0, 0.12, 1.3).mag;
    expect(lin).toBeCloseTo(0.5);
    expect(eased).toBeLessThan(lin);
    expect(eased).toBeGreaterThan(0.35);
  });

  it('handles zero vector', () => {
    expect(stickResponse(0, 0, 0, 1)).toEqual({ x: 0, y: 0, mag: 0, raw: 0 });
  });
});

describe('stickFollow', () => {
  it('does not move the base inside the radius', () => {
    const f = stickFollow(100, 100, 130, 100, 56);
    expect(f).toEqual({ baseX: 100, baseY: 100, dx: 30, dy: 0 });
  });

  it('drags the base so the finger stays on the rim', () => {
    const f = stickFollow(100, 100, 300, 100, 56);
    expect(f.baseX).toBeCloseTo(244);
    expect(f.baseY).toBeCloseTo(100);
    expect(Math.hypot(f.dx, f.dy)).toBeCloseTo(56);
    const g = stickFollow(0, 0, 100, 100, 56);
    expect(Math.hypot(g.dx, g.dy)).toBeCloseTo(56);
    expect(g.dx).toBeCloseTo(g.dy);
  });
});

describe('clampSpawn / sprintLatch / softDeadZone', () => {
  it('keeps the stick base inside the viewport', () => {
    expect(clampSpawn(10, 0, 402, 56)).toBe(56);
    expect(clampSpawn(400, 0, 402, 56)).toBe(346);
    expect(clampSpawn(200, 0, 402, 56)).toBe(200);
    expect(clampSpawn(10, 0, 50, 56)).toBe(25);
  });

  it('sprint latch has hysteresis', () => {
    expect(sprintLatch(false, 0.9, 0.95, 0.85)).toBe(false);
    expect(sprintLatch(false, 0.96, 0.95, 0.85)).toBe(true);
    expect(sprintLatch(true, 0.9, 0.95, 0.85)).toBe(true);
    expect(sprintLatch(true, 0.8, 0.95, 0.85)).toBe(false);
  });

  it('soft dead zone has no jump at the edge', () => {
    expect(softDeadZone(0.3, 0.4)).toBe(0);
    expect(softDeadZone(0.41, 0.4)).toBeCloseTo(0.01);
    expect(softDeadZone(-2, 0.4)).toBeCloseTo(-1.6);
  });
});

describe('padLookStep', () => {
  const p = {
    deadZone: 0.12,
    curve: 2,
    rateH: 3.4,
    rateV: 2.0,
    accel: 0.9,
    accelDelay: 0.12,
    accelRamp: 0.35,
  };

  it('ignores drift inside the dead zone', () => {
    const r = padLookStep(0.1, -0.05, 1 / 60, 0, p);
    expect(r.dx).toBe(0);
    expect(r.dy).toBe(0);
  });

  it('full right = rateH rad/s before acceleration; stick up = look up', () => {
    const r = padLookStep(1, 0, 0.1, 0, p);
    expect(r.dx).toBeCloseTo(0.34);
    const up = padLookStep(0, -1, 0.1, 0, p);
    expect(up.dy).toBeCloseTo(0.2);
  });

  it('accelerates after holding full deflection, resets when let go', () => {
    let t = 0;
    let first = 0;
    let last = 0;
    for (let i = 0; i < 60; i++) {
      const r = padLookStep(1, 0, 1 / 60, t, p);
      t = r.fullTime;
      if (i === 0) first = r.dx;
      last = r.dx;
    }
    expect(last / first).toBeCloseTo(1 + p.accel, 3);
    expect(padLookStep(0.5, 0, 1 / 60, t, p).fullTime).toBe(0);
  });

  it('partial deflection uses the response curve', () => {
    const half = padLookStep(0.56, 0, 1, 0, p).dx;
    expect(half).toBeCloseTo(3.4 * 0.25, 2);
  });
});

describe('gyroToLook', () => {
  it('portrait: turning right (negative gamma) yaws right; tilting top toward you looks up', () => {
    const r = gyroToLook(0, -90, 0);
    expect(r.yaw).toBeCloseTo(Math.PI / 2);
    expect(r.pitch).toBeCloseTo(0);
    const up = gyroToLook(90, 0, 0);
    expect(up.pitch).toBeCloseTo(Math.PI / 2);
    expect(up.yaw).toBeCloseTo(0);
  });

  it('landscape (angle 90): device x is screen up, so beta drives yaw', () => {
    const r = gyroToLook(-90, 0, 90);
    expect(r.yaw).toBeCloseTo(Math.PI / 2);
    expect(r.pitch).toBeCloseTo(0);
    const up = gyroToLook(0, -90, 90);
    expect(up.pitch).toBeCloseTo(Math.PI / 2);
  });

  it('landscape (angle 270) mirrors angle 90', () => {
    const a = gyroToLook(30, 10, 90);
    const b = gyroToLook(-30, -10, 270);
    expect(a.yaw).toBeCloseTo(b.yaw);
    expect(a.pitch).toBeCloseTo(b.pitch);
  });
});

describe('isMouseSpike', () => {
  it('flags a huge jump from rest but not a ramping flick', () => {
    expect(isMouseSpike(900, 0, 0, 400)).toBe(true);
    expect(isMouseSpike(450, 0, 300, 400)).toBe(false);
    expect(isMouseSpike(30, 0, 0, 400)).toBe(false);
  });
});
