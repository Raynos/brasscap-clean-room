// What people do in a street that has something to do: arms and heads only, so that the legs stay the
// walk's own and any of these can be done standing or going along.
import type { ClipDef, Key } from './humanAnim';

type Pose = NonNullable<Key['r']>;
const loop = (dur: number, ...poses: readonly (readonly [number, Pose])[]): ClipDef => ({ dur, loop: true, upper: true, fadeIn: 0.35, fadeOut: 0.35, keys: poses.map(([t, r]) => ({ t, r })) });

/** An arm up, the hand going to and fro over the head. */
const up = (z: number, turn = 0): Pose => ({ armR: [-2.65, 0, -0.38], foreR: [-0.42, 0, z], armL: [-0.1, 0, 0.12], foreL: [-0.3, 0, 0], chest: [-0.06, turn, -0.05], head: [-0.12, 0, 0.04] });
const hold: Pose = { armL: [-1.35, 0, 0.5], foreL: [-0.35, 0, -0.2], armR: [-0.95, 0, -0.32], foreR: [-0.85, 0, 0.45], chest: [-0.05, 0, 0], head: [-0.06, 0.12, 0] };
const load: Pose = { armL: [-0.62, 0, 0.16], foreL: [-1.05, 0, -0.12], armR: [-0.62, 0, -0.16], foreR: [-1.05, 0, 0.12], chest: [-0.12, 0, 0], head: [0.05, 0, 0] };
const claps = (z: number): Pose => ({ armL: [-0.85, 0, 0.1], foreL: [-1.0, 0, -z], armR: [-0.85, 0, -0.1], foreR: [-1.0, 0, z], head: [-0.1, 0, 0] });
const bowing = (k: number): Pose => ({ armL: [-1.2, 0, 0.62], foreL: [-0.75, 0, -0.35], armR: [-0.95 + 0.12 * k, 0, -0.35 - 0.28 * k], foreR: [-1.55 + 0.5 * k, 0, 0.62 - 0.5 * k], chest: [-0.04, 0.05 - 0.1 * k, 0.04], head: [0.12, 0.28, 0.2] });
const folded = (nod: number, turn: number): Pose => ({ armL: [-0.42, 0, 0.08], foreL: [-1.5, 0, -0.95], armR: [-0.34, 0, -0.08], foreR: [-1.42, 0, 0.95], spine: [0.14, 0, 0], chest: [0.1, 0, 0], head: [nod, turn, 0] });

export const STREET_CLIPS: Record<string, ClipDef> = {
  wave: loop(0.9, [0, up(0.32)], [0.5, up(-0.34, 0.05)], [1, up(0.32)]),
  /** One hand at a waist, the other out: for two who go round each other. */
  dance: loop(2, [0, hold], [0.5, { ...hold, chest: [-0.05, 0.07, 0.05], head: [-0.06, 0.05, 0.04] }], [1, hold]),
  /** Something held before the chest in both arms. */
  carry: loop(2, [0, load], [0.5, { ...load, head: [0.02, 0.1, 0] }], [1, load]),
  /** One arm up round what lies on the shoulder. */
  shoulder: loop(2, [0, { armR: [-1.7, 0, -0.5], foreR: [-1.75, 0, 0.5], armL: [-0.05, 0, 0.12], chest: [0, 0, 0.07], head: [0, 0, 0.12] }], [1, { armR: [-1.7, 0, -0.5], foreR: [-1.75, 0, 0.5], armL: [-0.05, 0, 0.12], chest: [0, 0, 0.07], head: [0, 0, 0.12] }]),
  /** A fiddle under the chin: the left arm out along it, the right going to and fro across. */
  fiddle: loop(0.72, [0, bowing(0)], [0.5, bowing(1)], [1, bowing(0)]),
  clap: loop(0.55, [0, claps(0.12)], [0.45, claps(0.6)], [1, claps(0.12)]),
  /** Arms shut across the chest and eyes on the ground. */
  bowed: loop(6, [0, folded(0.5, 0.05)], [0.45, folded(0.44, -0.16)], [0.6, folded(0.56, -0.06)], [1, folded(0.5, 0.05)]),
  /** The head only: somebody in a hurry who would rather not be spoken to. */
  hurry: loop(3, [0, { head: [0.42, 0, 0], spine: [0.12, 0, 0] }], [0.5, { head: [0.36, 0.12, 0], spine: [0.12, 0, 0] }], [1, { head: [0.42, 0, 0], spine: [0.12, 0, 0] }]),
  /** Hand over hand on a rope that comes down from over their heads. */
  haul: loop(1.8, [0, { armL: [-2.2, 0, 0.1], foreL: [-0.5, 0, 0], armR: [-1.2, 0, -0.1], foreR: [-1.1, 0, 0], chest: [-0.12, 0.12, 0], head: [-0.35, 0, 0] }], [0.5, { armL: [-1.2, 0, 0.1], foreL: [-1.1, 0, 0], armR: [-2.2, 0, -0.1], foreR: [-0.5, 0, 0], chest: [-0.12, -0.12, 0], head: [-0.35, 0, 0] }], [1, { armL: [-2.2, 0, 0.1], foreL: [-0.5, 0, 0], armR: [-1.2, 0, -0.1], foreR: [-1.1, 0, 0], chest: [-0.12, 0.12, 0], head: [-0.35, 0, 0] }]),
  /** Down on their hams with their arms over their heads (the knees come of the hips). */
  cower: {
    dur: 1.6, loop: true, upper: true, fadeIn: 0.18, fadeOut: 0.6,
    keys: [0, 0.5, 1].map((t) => ({ t, hips: [0, -0.4, -0.06], r: { spine: [0.42, 0, 0], chest: [0.3, t === 0.5 ? 0.05 : 0, 0], head: [0.35, t === 0.5 ? -0.08 : 0.04, 0], armL: [-2.1, 0, -0.15], foreL: [-1.9, 0, -0.35], armR: [-2.1, 0, 0.15], foreR: [-1.9, 0, 0.35] } })),
  },
  /** A brush up and down a wall. */
  paint: loop(1.7, [0, { armR: [-2.3, 0, -0.1], foreR: [-0.35, 0, 0], armL: [-0.2, 0, 0.15], foreL: [-0.7, 0, 0], head: [-0.32, 0, 0] }], [0.5, { armR: [-1.1, 0, -0.1], foreR: [-0.75, 0, 0], armL: [-0.2, 0, 0.15], foreL: [-0.7, 0, 0], head: [-0.05, 0, 0] }], [1, { armR: [-2.3, 0, -0.1], foreR: [-0.35, 0, 0], armL: [-0.2, 0, 0.15], foreL: [-0.7, 0, 0], head: [-0.32, 0, 0] }]),
};
