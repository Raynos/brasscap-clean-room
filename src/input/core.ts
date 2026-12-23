// What the device back-ends (touch, kbm, pad, gyro) need from the Input hub.

import type { ActionState } from './actionState';
import type { Action, Device, InputSettings } from './types';

export interface Core {
  readonly settings: InputSettings;
  readonly actions: ActionState;
  /** False while a menu is open. */
  readonly enabled: boolean;
  /** Is there something open for Escape to close? (Else it pauses: in play, and in a scene.) */
  readonly menu: boolean;
  /** setLookScale() value (aim-down-sights zoom etc.). */
  readonly lookScale: number;
  readonly device: Device;
  /** Add a look delta in final radians (yaw + right, pitch + up). Dropped while disabled. */
  addLook(yaw: number, pitch: number): void;
  setDevice(d: Device): void;
  /** One-frame press of `a` (pressed this frame, released next). */
  tap(a: Action): void;
}

export const HAS_DOM = typeof window !== 'undefined' && typeof document !== 'undefined';

/** Monotonic ms clock that works in node and the browser. */
export function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
