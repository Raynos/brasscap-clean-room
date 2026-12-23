// Ground the story has other people standing on, for as long as they stand
// there: whoever lives on it does not come back, and whoever strays on to it is
// sent off. Told from the quests alone, so a reload changes nothing. Pure.

/** From this step of a quest, until that step of another is reached (as `QuestLog.past` counts them, from 0). */
interface Kept {
  id: string;
  from: readonly [quest: string, step: number];
  until: readonly [quest: string, step: number];
  /** The room, corner to corner, metres. */
  lo: readonly [x: number, y: number, z: number];
  hi: readonly [x: number, y: number, z: number];
}

export const KEPT: readonly Kept[] = [
  // The forty-nine, on the platform at Underhalt: from "Get everyone up to the platform" until all are aboard.
  // (The whole cavern and both ends of the strip; the winzes over it begin at 40.)
  { id: 'underhalt', from: ['mq12', 10], until: ['mq13', 3], lo: [284, 14, 434], hi: [362, 36, 486] },
];

export type Past = (quest: string, step: number) => boolean;

/** The grounds that are kept now. */
export function keptNow(past: Past): readonly Kept[] {
  return KEPT.filter((k) => past(...k.from) && !past(...k.until));
}

export function onKept(kept: readonly Kept[], x: number, y: number, z: number): boolean {
  return kept.some(({ lo, hi }) => x > lo[0] && x < hi[0] && y > lo[1] && y < hi[1] && z > lo[2] && z < hi[2]);
}
