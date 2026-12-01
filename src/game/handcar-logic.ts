// The handcar, as rules: how a walking beam turns arms into speed. Steady
// pumping (stick forward) gets her to a jog. A push timed to the beam, as the
// near handle tops out, builds rhythm and rhythm is where the speed is.
// Hammering at the bar out of time throws the rhythm away and scrubs speed
// off: "in rhythm, not in anger". No three.js, no DOM.

export const HC = {
  /** Steady pumping tops out near here, m/s. */
  cruise: 6.6,
  /** What full rhythm adds to that. */
  rhythm: 5.6,
  /** Push at a standstill, m/s². */
  drive: 3.4,
  /** Rolling resistance, m/s², and air, per (m/s)². */
  roll: 0.35,
  drag: 0.012,
  /** The brake shoe, m/s². */
  brake: 7.5,
  /** Half-width of a good stroke, in beam cycles either side of the top. */
  window: 0.15,
  /** Rhythm (0..1) a good stroke adds, a bad one costs, and what leaks away each second. */
  good: 0.34,
  bad: 0.5,
  cool: 0.11,
  /** A good stroke's shove, m/s; a bad one's share of the speed kept. */
  kick: 0.5,
  stall: 0.86,
  /** Beam cycles a second at a standstill, per m/s on top, and flat out. */
  rateMin: 0.95,
  rateGain: 0.085,
  rateMax: 1.9,
  /** Closing speed at which the train makes kindling of her, m/s. */
  smash: 3,
  /** Buffer to buffer, metres from her middle to the train's end. */
  clear: 2.1,
  /** Metres out from the centre line she is lifted off to. */
  setOff: 2.9,
  /** Gentle enough to step off rather than leap, m/s. */
  stepOff: 2.5,
} as const;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Beam cycles a second at this speed (the beam is geared to the axle). */
export function strokeRate(v: number): number {
  return Math.min(HC.rateMax, HC.rateMin + Math.abs(v) * HC.rateGain);
}

/** Where pumping stops adding speed, for this much rhythm. */
export function topSpeed(heat: number): number {
  return HC.cruise + HC.rhythm * clamp01(heat);
}

/**
 * Acceleration from pumping at beam phase `phase` (0 = the near handle at the
 * top). It comes in two surges a cycle, the push and the pull, and fades to
 * nothing at the top speed the rhythm allows.
 */
export function pumpAccel(v: number, heat: number, phase: number): number {
  const surge = 0.35 + 0.65 * Math.abs(Math.sin(phase * Math.PI * 2)) * (Math.PI / 2);
  const x = v / topSpeed(heat);
  return HC.drive * surge * Math.max(0, 1 - x * x);
}

/** What the rails and the air take, m/s² (always against the motion). */
export function resist(v: number): number {
  return HC.roll + HC.drag * v * v;
}

/** How far a stroke at this phase is from the top, in cycles (0..0.5). */
export function offBeat(phase: number): number {
  const p = phase - Math.floor(phase);
  return Math.min(p, 1 - p);
}

export function goodStroke(phase: number): boolean {
  return offBeat(phase) <= HC.window;
}

/** A push on the bar: what it does to the rhythm and the speed. */
export function stroke(v: number, heat: number, phase: number): { v: number; heat: number; good: boolean } {
  if (goodStroke(phase)) return { v: v + HC.kick, heat: clamp01(heat + HC.good), good: true };
  return { v: v * HC.stall, heat: clamp01(heat - HC.bad), good: false };
}

/** One step of the car's speed: pumping, braking, or rolling free. */
export function step(v: number, heat: number, phase: number, pumping: boolean, braking: boolean, dt: number): number {
  let a = -resist(v);
  if (braking) a -= HC.brake;
  else if (pumping) a += pumpAccel(v, heat, phase);
  return Math.max(0, v + a * dt);
}

/** Metres from s forward along a closed line to `to`. */
export function ahead(s: number, to: number, length: number): number {
  return (((to - s) % length) + length) % length;
}

/**
 * Where the car is against a train whose head is at `head` and whose tail is
 * `len` behind it: clear of it, under its head (the train runs head first),
 * or up against its tail.
 */
export function against(s: number, head: number, len: number, length: number): 'clear' | 'head' | 'tail' {
  // metres the car is in front of the head (0 .. length)
  const front = ahead(head, s, length);
  if (front < HC.clear) return 'head';
  // metres the car is behind the head
  const back = length - front;
  if (back > len + HC.clear) return 'clear';
  return back < len / 2 ? 'head' : 'tail';
}
