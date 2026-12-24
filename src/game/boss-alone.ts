// Two people in a picture and nobody else: while a boss's own shot is on, whoever else is about is not drawn (they stand
// still for it anyway: boss-stage.ts), so that no guard stands between the lens and the blow. Asked for each frame of the
// shot, and once with `false` when it is over.
import type { Game } from './game';
import type { Mob } from './mobs/mob';

const NEAR = 45;

export function alone(g: Game, m: Mob | null, on: boolean): void {
  const p = g.player.pos;
  for (const o of g.mobs.list) if (o !== m && !o.dead && o.wpos.distanceToSquared(p) < NEAR * NEAR) o.body.root.visible = !on;
}
