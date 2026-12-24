// What the drifter has tried of the moves on the bar, kept in the save's flags: `move:<id>`, one for each move or
// skill that was ever used. While somebody new is in the first quest and has something on the bar still to try,
// the bar stays, so that it can be found (moves.ts).

export type Flags = Record<string, number | string>;

const KEY = 'move:';

export const tried = (f: Flags, id: string): boolean => !!f[KEY + id];

export function markUse(f: Flags, id: string): void {
  if (!tried(f, id)) f[KEY + id] = 1;
}

/** Still learning: in the first quest, with something here that has never been tried. */
export function learning(f: Flags, firstQuestDone: boolean, on: readonly string[]): boolean {
  return !firstQuestDone && on.some((id) => !tried(f, id));
}
