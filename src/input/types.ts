// Shared input types, action lists and default tuning.

export type Action =
  | 'jump'
  | 'dodge'
  | 'sprint'
  /** Melee swing or fire. */
  | 'attack'
  /** Aim down sights. */
  | 'aim'
  | 'skill1'
  | 'skill2'
  | 'reload'
  | 'interact'
  /** Draw / put away. */
  | 'holster'
  /** Switch to melee weapon. */
  | 'melee'
  /** Switch to / cycle ranged weapon. */
  | 'ranged'
  | 'dynamite'
  | 'lariat'
  | 'heal'
  | 'mount'
  | 'map'
  | 'bags'
  | 'quests'
  | 'character'
  /** The chat log. */
  | 'chat'
  | 'pause'
  | 'confirm'
  | 'cancel';

export type Device = 'kbm' | 'touch' | 'pad';

export const ACTIONS: readonly Action[] = [
  'jump', 'dodge', 'sprint', 'attack', 'aim', 'skill1', 'skill2', 'reload',
  'interact', 'holster', 'melee', 'ranged', 'dynamite', 'lariat', 'heal',
  'mount', 'map', 'bags', 'quests', 'character', 'chat', 'pause', 'confirm', 'cancel',
];

/** Actions that still fire while gameplay input is disabled (menus open). */
export const UI_ACTIONS: ReadonlySet<Action> = new Set<Action>([
  'map', 'bags', 'quests', 'character', 'chat', 'pause', 'confirm', 'cancel',
]);

/** And of those, the ones that put a panel up. */
export const PANEL_ACTIONS: ReadonlySet<Action> = new Set<Action>(['map', 'bags', 'quests', 'character', 'chat']);

export function isUiAction(a: Action): boolean {
  return UI_ACTIONS.has(a);
}

/**
 * Who may take the input off the player. Any of them stops gameplay; it is
 * his again when the last lets go. Under a `panel` every UI action still
 * fires. A `scene` leaves him its skip and the pause menu and nothing else; a
 * `sheet` (a page to read or write on) and the `title` have buttons of their
 * own, and not even that.
 */
export type Holder = 'panel' | 'scene' | 'sheet' | 'title' | 'other';

/** Does action `a` get through while `held` have the input? */
export function passes(a: Action, held: ReadonlySet<Holder>): boolean {
  if (held.size === 0) return true;
  if (!UI_ACTIONS.has(a)) return false;
  const own = held.has('sheet') || held.has('title');
  if (PANEL_ACTIONS.has(a)) return !own && !held.has('scene');
  return a !== 'pause' || !own;
}

export interface ButtonOpts {
  /**
   * While this button is held, dragging the same finger also looks around
   * (the fire button: press to shoot, slide to keep aiming — PUBG Mobile
   * style).
   */
  lookWhileHeld?: boolean;
  /** A prompt label fires on release. Dragging it instead turns the camera. */
  tapOrLook?: boolean;
  /** Fire `pressed` repeatedly while held, every n seconds (0 = no repeat). */
  repeat?: number;
  /** What the button does now, asked as it goes down (dodge is jump at the edge of a gap); the bound action if left out. */
  as?: () => Action;
  /** Treat as a toggle (tap on / tap off). */
  toggle?: boolean;
}

/** All tuning. Plain mutable object; changes apply on the next event/frame. */
export interface InputSettings {
  // --- touch look -------------------------------------------------------
  /**
   * Horizontal touch look: radians per screen short-side of finger travel
   * at slow speed (before acceleration). The short side is used so the same
   * physical swipe turns the same amount in portrait and landscape.
   */
  touchLookH: number;
  /** Vertical touch look, same units (lower than horizontal). */
  touchLookV: number;
  /** Extra gain at and above `touchAccelRef` px/s (0 = no acceleration). */
  touchAccel: number;
  /** Finger speed (CSS px/s) at which acceleration saturates. */
  touchAccelRef: number;
  /** Exponent of the acceleration ramp (>1 keeps slow drags linear). */
  touchAccelPow: number;
  /** Time constant (s) of the speed estimate that drives acceleration only. */
  touchSpeedTau: number;
  /** Fire-button (lookWhileHeld) slop in CSS px before the drag starts looking. */
  fireLookSlopPx: number;

  // --- touch move stick -------------------------------------------------
  /** Stick radius in CSS px. */
  stickRadius: number;
  /** Radial dead zone as a fraction of the radius. */
  stickDeadZone: number;
  /** Response exponent after the dead zone (1 = linear, >1 = eased). */
  stickCurve: number;
  /** Fraction of the radius at which the stick reports `sprinting`. */
  stickSprintAt: number;
  /** Sprint stays on until the stick drops below this fraction. */
  stickSprintExit: number;
  /** Keep the spawned base this many radii away from the viewport edges. */
  stickEdgeInset: number;

  // --- mouse ------------------------------------------------------------
  /** Radians per mouse count (movementX) horizontally. */
  mouseSens: number;
  /** Vertical multiplier for mouse. */
  mouseSensV: number;
  /** A single mousemove beyond this many px that is also a big jump vs. the last one is treated as a glitch. */
  mouseSpikePx: number;

  // --- gamepad ----------------------------------------------------------
  /** Left stick radial dead zone. */
  padMoveDeadZone: number;
  /** Right stick radial dead zone. */
  padLookDeadZone: number;
  /** Right stick response exponent. */
  padLookCurve: number;
  /** Right stick max yaw rate, rad/s at full deflection (before accel). */
  padLookH: number;
  /** Right stick max pitch rate, rad/s. */
  padLookV: number;
  /** Extra yaw gain after holding full deflection (0.8 = up to 1.8x). */
  padAccel: number;
  /** Seconds at full deflection before acceleration starts. */
  padAccelDelay: number;
  /** Seconds to ramp from 0 to full acceleration. */
  padAccelRamp: number;
  /** Trigger press threshold (0..1). */
  padTrigger: number;

  // --- gyro -------------------------------------------------------------
  /** Gyro fine-aim (needs requestGyroPermission() on iOS). */
  gyro: boolean;
  /** Only apply gyro while `aim` is held. */
  gyroAimOnly: boolean;
  /** Camera radians per radian of phone rotation, horizontal. */
  gyroSensH: number;
  /** Same, vertical. */
  gyroSensV: number;
  /** Rotation rates below this (deg/s) are ignored (sensor noise). */
  gyroDeadZone: number;
  gyroInvertX: boolean;
  gyroInvertY: boolean;

  // --- general ----------------------------------------------------------
  invertY: boolean;
}

export function defaultSettings(): InputSettings {
  return {
    touchLookH: 1.75,
    touchLookV: 1.2,
    touchAccel: 1.4,
    touchAccelRef: 1600,
    touchAccelPow: 1.5,
    touchSpeedTau: 0.03,
    fireLookSlopPx: 4,

    stickRadius: 56,
    stickDeadZone: 0.12,
    stickCurve: 1.3,
    stickSprintAt: 0.95,
    stickSprintExit: 0.85,
    stickEdgeInset: 1,

    mouseSens: 0.0025,
    mouseSensV: 1,
    mouseSpikePx: 250,

    padMoveDeadZone: 0.15,
    padLookDeadZone: 0.12,
    padLookCurve: 2,
    padLookH: 3.4,
    padLookV: 2.0,
    padAccel: 0.9,
    padAccelDelay: 0.12,
    padAccelRamp: 0.35,
    padTrigger: 0.3,

    gyro: false,
    gyroAimOnly: false,
    gyroSensH: 1,
    gyroSensV: 1,
    gyroDeadZone: 0.4,
    gyroInvertX: false,
    gyroInvertY: false,

    invertY: false,
  };
}
