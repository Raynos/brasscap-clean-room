// A scene as data: what must be in frame and when, which lines are said, and
// what it leaves behind. The lens works out its own distance (frame.ts), so one
// scene fits a wide screen and a phone held upright.

/** An actor or a mark by name, with an optional height over their feet: 'amos+1.5'. */
export type Mark = string;

export interface Shot {
  /** Seconds into the scene it comes on (always a cut). */
  t: number;
  frame: readonly Mark[];
  /** The lens stands at this mark and looks at what is in frame (az, el and push are not used). */
  from?: Mark;
  /** Metres of room round each thing in frame. */
  room?: number;
  /** Which way the lens looks, degrees round from the scene's own facing; and how far over them it stands. */
  az: number;
  el: number;
  fov: number;
  /** Ends at this share of the distance (0.8 creeps in). */
  push?: number;
  /** What changes on a tall screen. */
  tall?: Partial<Pick<Shot, 'frame' | 'room' | 'az' | 'el' | 'fov'>>;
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
  /** The player keeps the reins: lines and sounds only, no lens. */
  free?: boolean;
  /** A blow struck ends it at once and gives the game back. */
  yields?: boolean;
  /** It waits here for one tap. */
  tap?: { t: number; label: string };
}
