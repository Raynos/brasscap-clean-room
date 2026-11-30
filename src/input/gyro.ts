// Optional gyro fine-aim from DeviceMotion rotationRate.

import type { Core } from './core';
import { HAS_DOM } from './core';
import { gyroToLook, softDeadZone } from './curves';

type PermissionFn = () => Promise<'granted' | 'denied' | string>;

/**
 * Ask for motion-sensor access. Must be called from a user gesture (tap) on
 * iOS 13+. Resolves true if motion events can be expected, false otherwise
 * (denied, unsupported, not a secure context). Never throws.
 */
export async function requestGyroPermission(): Promise<boolean> {
  if (!HAS_DOM) return false;
  const w = window as unknown as {
    DeviceMotionEvent?: { requestPermission?: PermissionFn };
    DeviceOrientationEvent?: { requestPermission?: PermissionFn };
  };
  if (!w.DeviceMotionEvent) return false;
  // iOS: motion and orientation share one permission; prefer the motion one
  // since that is the event we listen to.
  const target =
    typeof w.DeviceMotionEvent.requestPermission === 'function'
      ? w.DeviceMotionEvent
      : typeof w.DeviceOrientationEvent?.requestPermission === 'function'
        ? w.DeviceOrientationEvent
        : null;
  if (!target) return true; // Android / desktop: no prompt
  try {
    const r = await target.requestPermission!();
    return r === 'granted';
  } catch {
    return false;
  }
}

function screenAngle(): number {
  if (!HAS_DOM) return 0;
  const so = (screen as Screen & { orientation?: { angle?: number } }).orientation;
  if (so && typeof so.angle === 'number') return so.angle;
  const legacy = (window as unknown as { orientation?: number }).orientation;
  return typeof legacy === 'number' ? (legacy + 360) % 360 : 0;
}

export class GyroInput {
  private listening = false;
  private lastT = -1;

  constructor(private core: Core) {}

  /** Attach/detach the listener to follow settings.gyro. Call every frame. */
  sync(): void {
    if (!HAS_DOM) return;
    const want = this.core.settings.gyro;
    if (want === this.listening) return;
    this.listening = want;
    this.lastT = -1;
    if (want) window.addEventListener('devicemotion', this.onMotion);
    else window.removeEventListener('devicemotion', this.onMotion);
  }

  private onMotion = (e: DeviceMotionEvent) => {
    const t = e.timeStamp;
    const prev = this.lastT;
    this.lastT = t;
    if (prev < 0) return;
    const dt = Math.min(0.05, Math.max(0, (t - prev) / 1000));
    const rr = e.rotationRate;
    if (!rr || dt === 0) return;
    const s = this.core.settings;
    if (!this.core.enabled) return;
    if (s.gyroAimOnly && !this.core.actions.down('aim')) return;
    const beta = softDeadZone(rr.beta ?? 0, s.gyroDeadZone);
    const gamma = softDeadZone(rr.gamma ?? 0, s.gyroDeadZone);
    if (beta === 0 && gamma === 0) return;
    const r = gyroToLook(beta, gamma, screenAngle());
    const k = this.core.lookScale * dt;
    const ix = s.gyroInvertX ? -1 : 1;
    const iy = (s.gyroInvertY ? -1 : 1) * (s.invertY ? -1 : 1);
    this.core.addLook(r.yaw * s.gyroSensH * k * ix, r.pitch * s.gyroSensV * k * iy);
  };
}
