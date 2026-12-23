// Is it quiet enough for a scene? Not "is anybody anywhere after you": a
// coyote that followed you to the edge of town and cannot get at you would
// hold the next scene back for as long as it cared to sulk (three minutes, at
// the porch, in the bot's run).
export interface Foe {
  dead: boolean;
  gone?: boolean;
  aggro: boolean;
  wpos: { x: number; y: number; z: number };
}

/** Near enough to be the fight you are in, across and up or down (m). */
export const CLOSE = { flat: 24, high: 7 } as const;

/** What the card says while a scene is due and somebody, or the saddle, will not let it begin. */
export const AT_YOUR_BACK = 'Not with them at your back.';
export const IN_THE_SADDLE = 'Get down first.';

/** Somebody after this body, and near enough to spoil a scene. */
export function pressed(foes: readonly Foe[], p: { x: number; y: number; z: number }): boolean {
  return foes.some((m) => m.aggro && !m.dead && !m.gone && Math.hypot(m.wpos.x - p.x, m.wpos.z - p.z) < CLOSE.flat && Math.abs(m.wpos.y - p.y) < CLOSE.high);
}
