// A scene as data: what must be in frame and when, which lines are said, and
// what it leaves behind. The lens works out its own distance (frame.ts), so one
// scene fits a wide screen and a phone held upright.

/** An actor or a mark by name, with an optional height over their feet: 'amos+1.5'. */
export type Mark = string;
export type P3 = readonly [x: number, y: number, z: number];

/**
 * A shot laid out by hand in one of the scene's own places (a cab, a porch, a
 * page): metres in that place, which may itself be moving. For a picture the
 * board draws, where what is near the lens matters as much as what it is of.
 */
export interface Laid {
  /** The place (sets/*.ts `spaces`). */
  in: string;
  from: P3;
  look: P3;
  /** Where the lens is by the end of the shot, and what it looks at. */
  to?: P3;
  lookTo?: P3;
  /** Not straight there: drawn round by this point (it does not touch it). */
  by?: P3;
  fovTo?: number;
  /** Fraction of the shot held still before the move begins. */
  hold?: number;
  /** How it goes there: eased at both ends (the default), at one speed, arriving, or setting off. */
  ease?: 'both' | 'even' | 'out' | 'in';
  /** The lens breathes in somebody's hands: metres (0.004 is a held camera). */
  sway?: number;
}

export interface Shot {
  /** Seconds into the scene it comes on (always a cut). */
  t: number;
  frame: readonly Mark[];
  /** Until the next one the lens is play's own (a free scene). */
  own?: boolean;
  /** The lens stands at this mark and looks at what is in frame (az, el and push are not used). */
  from?: Mark;
  /** Laid out by hand: `frame` then only says who is in it. */
  laid?: Laid;
  /** Metres of room round each thing in frame. */
  room?: number;
  /** Which way the lens looks, degrees round from the scene's own facing; and how far over them it stands. */
  az?: number;
  el?: number;
  fov: number;
  /** Ends at this share of the distance (0.8 creeps in). */
  push?: number;
  /** What is sharp: metres from the lens, or a mark. Nothing: all of it. */
  focus?: number | Mark;
  /** How shallow: 1 is a long lens wide open. */
  open?: number;
  /** What changes on a tall screen. */
  tall?: Partial<Pick<Shot, 'frame' | 'room' | 'az' | 'el' | 'fov' | 'focus' | 'open'>> & { laid?: Partial<Laid> };
}

export interface SceneDef {
  id: string;
  length: number;
  /** The quest step waiting for it. Its outcome is the script `scene:<id>`, sent once. */
  shots: readonly Shot[];
  /** Script lines (script.ts) by number, and when each begins. */
  lines?: readonly { t: number; id: string }[];
  /** Things that happen: each happens once, watched or skipped. */
  events?: readonly { t: number; do: string }[];
  /** The player keeps the reins: lines and sounds, and any shots only until they move or look. */
  free?: boolean;
  /** A blow struck ends it at once and gives the game back. */
  yields?: boolean;
  /** It waits here for one tap. Only a scene with autoAfter answers for
   * the player, after that many unpaused seconds at the prompt. */
  tap?: { t: number; label: string; autoAfter?: number };
}
