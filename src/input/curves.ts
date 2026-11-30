// Pure math for input: look curves, stick mapping, gamepad look, gyro axes.
// No DOM access here; everything is unit-tested in curves.test.ts.

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Touch look acceleration curve.
 *   rad = px * base * (1 + accel * clamp(speed / ref, 0, 1) ^ pow)
 * `px` is signed finger travel in CSS px, `base` radians per CSS px at slow
 * speed, `speed` the finger speed in CSS px/s.
 */
export function lookCurve(
  px: number,
  speedPxPerSec: number,
  base: number,
  accel: number,
  ref: number,
  pow: number,
): number {
  const s = ref > 0 ? clamp(Math.abs(speedPxPerSec) / ref, 0, 1) : 0;
  return px * base * (1 + accel * Math.pow(s, pow));
}

/**
 * Exponential moving average of a speed sample, frame-rate independent.
 * Only feeds the acceleration gain; deltas themselves are never smoothed.
 */
export function speedEma(prev: number, sample: number, dtSec: number, tau: number): number {
  if (!(dtSec > 0)) return prev;
  if (!(tau > 0)) return sample;
  const a = 1 - Math.exp(-dtSec / tau);
  return prev + (sample - prev) * a;
}

export interface StickOut {
  x: number;
  y: number;
  /** Output magnitude 0..1 after dead zone and curve. */
  mag: number;
  /** Raw (pre dead-zone) magnitude 0..1. */
  raw: number;
}

/**
 * Radial dead zone + response curve for a normalised stick vector.
 * Input may be any length; it is clamped to the unit disc. Output keeps the
 * input direction, magnitude rescaled so the dead-zone edge maps to 0 and the
 * rim to 1, then raised to `curve`.
 */
export function stickResponse(nx: number, ny: number, deadZone: number, curve: number): StickOut {
  const len = Math.hypot(nx, ny);
  const raw = Math.min(1, len);
  if (len <= 0 || raw <= deadZone) return { x: 0, y: 0, mag: 0, raw };
  const t = deadZone < 1 ? (raw - deadZone) / (1 - deadZone) : 0;
  const mag = Math.pow(clamp(t, 0, 1), curve);
  return { x: (nx / len) * mag, y: (ny / len) * mag, mag, raw };
}

/**
 * Floating-stick follow: if the finger at (px,py) is beyond `radius` from the
 * base, drag the base along so the finger sits exactly on the rim.
 * Returns the (possibly moved) base and the finger offset from it.
 */
export function stickFollow(
  baseX: number,
  baseY: number,
  px: number,
  py: number,
  radius: number,
): { baseX: number; baseY: number; dx: number; dy: number } {
  let dx = px - baseX;
  let dy = py - baseY;
  const d = Math.hypot(dx, dy);
  if (d > radius && d > 0) {
    const k = (d - radius) / d;
    baseX += dx * k;
    baseY += dy * k;
    dx = px - baseX;
    dy = py - baseY;
  }
  return { baseX, baseY, dx, dy };
}

/** Clamp a spawn position so a full stick fits between lo and hi. */
export function clampSpawn(v: number, lo: number, hi: number, inset: number): number {
  const a = lo + inset;
  const b = hi - inset;
  if (a > b) return (lo + hi) / 2;
  return clamp(v, a, b);
}

/** Sprint latch with hysteresis on the raw stick magnitude. */
export function sprintLatch(was: boolean, raw: number, enterAt: number, exitAt: number): boolean {
  return was ? raw >= exitAt : raw >= enterAt;
}

export interface PadLookParams {
  deadZone: number;
  curve: number;
  rateH: number;
  rateV: number;
  accel: number;
  accelDelay: number;
  accelRamp: number;
}

/**
 * One frame of right-stick look. (x, y) are raw axes (-1..1, y down as the
 * Gamepad API reports). Returns yaw/pitch deltas in radians (yaw + right,
 * pitch + up) and the updated "time at full deflection" accumulator.
 */
export function padLookStep(
  x: number,
  y: number,
  dt: number,
  fullTime: number,
  p: PadLookParams,
): { dx: number; dy: number; fullTime: number } {
  const s = stickResponse(x, y, p.deadZone, p.curve);
  if (s.raw >= 0.95) fullTime += dt;
  else fullTime = 0;
  let boost = 1;
  if (p.accel > 0 && fullTime > p.accelDelay) {
    const t = p.accelRamp > 0 ? clamp((fullTime - p.accelDelay) / p.accelRamp, 0, 1) : 1;
    // Smoothstep so the boost eases in rather than snapping.
    boost = 1 + p.accel * t * t * (3 - 2 * t);
  }
  return {
    dx: s.x * p.rateH * boost * dt,
    // Acceleration mostly matters for turning around; pitch gets a fraction.
    dy: 0 - s.y * p.rateV * (1 + (boost - 1) * 0.25) * dt,
    fullTime,
  };
}

/**
 * Map DeviceMotion rotationRate (deg/s, device frame: beta about device x,
 * gamma about device y) to camera look rates (rad/s) for the current screen
 * orientation angle (degrees, screen.orientation.angle). "Local space" gyro:
 * rotating the phone about its own screen axes turns the camera.
 */
export function gyroToLook(
  betaDps: number,
  gammaDps: number,
  angleDeg: number,
): { yaw: number; pitch: number } {
  const a = (angleDeg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  // Rotation rate about screen x and screen y.
  const rx = betaDps * c - gammaDps * s;
  const ry = betaDps * s + gammaDps * c;
  const d2r = Math.PI / 180;
  // Right-hand rule: + about screen-up turns left, + about screen-right tilts
  // the view up.
  return { yaw: -ry * d2r + 0, pitch: rx * d2r + 0 };
}

/** Soft dead zone: subtract the threshold, keep sign (no jump at the edge). */
export function softDeadZone(v: number, dz: number): number {
  const m = Math.abs(v);
  return m <= dz ? 0 : Math.sign(v) * (m - dz);
}

/**
 * Chromium sometimes emits a huge movementX/Y right after pointer lock or on
 * focus changes. A sample is a spike if it is beyond `limit` px and also far
 * bigger than the previous sample (real flicks ramp up over several events).
 */
export function isMouseSpike(dx: number, dy: number, prevMag: number, limit: number): boolean {
  const m = Math.hypot(dx, dy);
  return m > limit && m > Math.max(prevMag, 10) * 6;
}
