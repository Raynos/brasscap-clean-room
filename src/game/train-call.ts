// What of the train is heard, and from where. The canyon is 230 m under the
// town, and a whistle carries 250: from the street she was never there at all.
// So she is heard faint from the rim, once a lap, from a new place each time.
// And when Sam has the engine for good, what comes up to the Halt with her is
// Sam's own four notes, the ones the whole story began with.

/** Further off than this a whistle is laid this far off, in the direction it comes from (m). */
export const EARSHOT = 165;
/** Beyond this she is far: one call a lap, and not each. */
const FAR = 230;
/** From far off the four notes come once in so many laps (a lap is a minute and a half). */
const FOUR_EVERY = 3;

export type Call = 'plain' | 'four' | null;

/**
 * The cord at the `spot`-th of `spots` places on the line (0: before the Halt), in lap `lap`: what is heard `d` metres
 * off. `home`: the Queen is dead and the engine Sam's.
 */
export function callAt(spot: number, spots: number, lap: number, d: number, home: boolean): Call {
  if (d <= FAR) return home && spot === 0 ? 'four' : 'plain';
  if (home && lap % FOUR_EVERY === 0) return spot === 0 ? 'four' : null;
  return spot === lap % spots ? 'plain' : null;
}

type V = { x: number; y: number; z: number };
/** Where a sound from `at` is put for an ear at `ear`. */
export function heardFrom<T extends V>(out: T, at: V, ear: V): T {
  const [x, y, z] = [at.x - ear.x, at.y - ear.y, at.z - ear.z];
  const d = Math.hypot(x, y, z);
  const k = d > EARSHOT ? EARSHOT / d : 1;
  out.x = ear.x + x * k;
  out.y = ear.y + y * k;
  out.z = ear.z + z * k;
  return out;
}
